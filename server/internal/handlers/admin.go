package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/lib/pq"

	"word-purse/server/internal/auth"
)

// AdminLogin trades the admin key for a session cookie.
func (h *WordHandler) AdminLogin(c *gin.Context) {
	if !h.admin.Enabled() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Admin sign-in isn't set up on this server."})
		return
	}
	var req struct {
		Key string `json:"key"`
	}
	if !bindJSON(c, &req) {
		return
	}
	if !h.admin.CheckKey(req.Key) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "That key didn't work."})
		return
	}
	h.admin.SetSessionCookie(c)
	c.JSON(http.StatusOK, gin.H{"admin": true})
}

func (h *WordHandler) AdminLogout(c *gin.Context) {
	auth.ClearSessionCookie(c)
	c.JSON(http.StatusOK, gin.H{"admin": false})
}

// AdminSession tells the page whether this browser is signed in as admin.
func (h *WordHandler) AdminSession(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"admin": h.admin.IsAdmin(c)})
}

type reportedWord struct {
	ID             string    `json:"id"`
	Term           string    `json:"term"`
	Definition     string    `json:"definition"`
	SubmittedBy    string    `json:"submitted_by"`
	Hidden         bool      `json:"hidden"`
	ReportCount    int       `json:"report_count"`
	Reasons        []string  `json:"reasons"`
	LastReportedAt time.Time `json:"last_reported_at"`
}

// ListReports returns words with open reports, most recently reported first.
func (h *WordHandler) ListReports(c *gin.Context) {
	rows, err := h.db.Query(`
		SELECT w.id, w.term, w.definition, w.submitted_by, w.hidden,
		       COUNT(r.id),
		       COALESCE(array_agg(r.reason ORDER BY r.created_at DESC) FILTER (WHERE r.reason <> ''), '{}'),
		       MAX(r.created_at)
		FROM words w
		JOIN reports r ON r.word_id = w.id AND r.resolved_at IS NULL
		GROUP BY w.id
		ORDER BY MAX(r.created_at) DESC
		LIMIT 200
	`)
	if err != nil {
		serverError(c, "failed to load reports")
		return
	}
	defer rows.Close()

	words := []reportedWord{}
	for rows.Next() {
		var w reportedWord
		if err := rows.Scan(&w.ID, &w.Term, &w.Definition, &w.SubmittedBy, &w.Hidden,
			&w.ReportCount, pq.Array(&w.Reasons), &w.LastReportedAt); err != nil {
			serverError(c, "failed to load reports")
			return
		}
		words = append(words, w)
	}
	if err := rows.Err(); err != nil {
		serverError(c, "failed to load reports")
		return
	}
	c.JSON(http.StatusOK, gin.H{"words": words})
}

// KeepWord clears a word's open reports and makes it visible again.
func (h *WordHandler) KeepWord(c *gin.Context) {
	id, ok := wordID(c)
	if !ok {
		return
	}
	tx, err := h.db.Begin()
	if err != nil {
		serverError(c, "failed to update word")
		return
	}
	defer tx.Rollback()

	res, err := tx.Exec(`UPDATE words SET hidden = false WHERE id = $1`, id)
	if err != nil {
		serverError(c, "failed to update word")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		notFound(c)
		return
	}
	if _, err := tx.Exec(`UPDATE reports SET resolved_at = NOW() WHERE word_id = $1 AND resolved_at IS NULL`, id); err != nil {
		serverError(c, "failed to update word")
		return
	}
	if err := tx.Commit(); err != nil {
		serverError(c, "failed to update word")
		return
	}
	c.JSON(http.StatusOK, gin.H{"kept": id})
}

// DeleteWord removes a word (and its reports) for good.
func (h *WordHandler) DeleteWord(c *gin.Context) {
	id, ok := wordID(c)
	if !ok {
		return
	}
	res, err := h.db.Exec(`DELETE FROM words WHERE id = $1`, id)
	if err != nil {
		serverError(c, "failed to delete word")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		notFound(c)
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": id})
}
