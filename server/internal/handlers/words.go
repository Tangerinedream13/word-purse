package handlers

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/lib/pq"

	"word-purse/server/internal/auth"
	"word-purse/server/internal/middleware"
	"word-purse/server/internal/models"
	"word-purse/server/internal/moderation"
)

// A word is hidden for admin review once this many different visitors report it.
const HideAfterReports = 3

const wordColumns = `id, term, pronunciation, definition, example_sentence, origin_story, submitted_by, upvotes, created_at, hidden`

const crudeMessage = "Let's keep the purse classy: clever and cheeky is welcome, crude is not. Please reword and try again."

type WordHandler struct {
	db          *sql.DB
	admin       *auth.Admin
	carried     *middleware.RecentSet // "ip|wordID" for carries in the last day
	reporterKey []byte                // keys the hash that counts distinct reporters
}

func NewWordHandler(db *sql.DB, admin *auth.Admin) *WordHandler {
	return &WordHandler{
		db:          db,
		admin:       admin,
		carried:     middleware.NewRecentSet(24 * time.Hour),
		reporterKey: admin.DeriveKey("reporter-hash"),
	}
}

type scanner interface{ Scan(dest ...any) error }

func scanWord(s scanner) (models.Word, error) {
	var w models.Word
	err := s.Scan(&w.ID, &w.Term, &w.Pronunciation, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt, &w.Hidden)
	return w, err
}

func scanWords(rows *sql.Rows) ([]models.Word, error) {
	defer rows.Close()
	words := []models.Word{}
	for rows.Next() {
		w, err := scanWord(rows)
		if err != nil {
			return nil, err
		}
		words = append(words, w)
	}
	return words, rows.Err()
}

var uuidPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// wordID returns the :id param, or answers 404 if it isn't a UUID (rather
// than letting Postgres reject it with a 500).
func wordID(c *gin.Context) (string, bool) {
	id := c.Param("id")
	if !uuidPattern.MatchString(id) {
		notFound(c)
		return "", false
	}
	return id, true
}

func notFound(c *gin.Context) {
	c.JSON(http.StatusNotFound, gin.H{"error": "word not found"})
}

func serverError(c *gin.Context, msg string) {
	c.JSON(http.StatusInternalServerError, gin.H{"error": msg})
}

// bindJSON decodes the body, answering 413 for oversized bodies and 400 for
// anything unreadable.
func bindJSON(c *gin.Context, dst any) bool {
	if err := c.ShouldBindJSON(dst); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "That's more text than the purse can hold."})
		} else {
			c.JSON(http.StatusBadRequest, gin.H{"error": "We couldn't read that request."})
		}
		return false
	}
	return true
}

// checkWordInput trims and validates a create/update request, and runs the
// content filter unless skipFilter (the admin can override false positives).
func checkWordInput(c *gin.Context, req *models.CreateWordRequest, skipFilter bool) bool {
	if err := req.Normalize(); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return false
	}
	if !skipFilter && moderation.IsInappropriate(req.Texts()...) {
		c.JSON(http.StatusUnprocessableEntity, gin.H{"error": crudeMessage})
		return false
	}
	return true
}

func pqCode(err error) string {
	var pqErr *pq.Error
	if errors.As(err, &pqErr) {
		return string(pqErr.Code)
	}
	return ""
}

// writeError maps database errors from create/update to friendly responses.
func writeError(c *gin.Context, err error, fallback string) {
	switch pqCode(err) {
	case "23505": // unique_violation
		c.JSON(http.StatusConflict, gin.H{"error": "That word already exists in the purse."})
	case "23514": // check_violation (length limits)
		c.JSON(http.StatusBadRequest, gin.H{"error": "One of the fields is too long."})
	default:
		serverError(c, fallback)
	}
}

func newEditToken() (token, hash string, err error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", "", err
	}
	token = hex.EncodeToString(b)
	return token, hashToken(token), nil
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// ownsWord reports whether token is the word's own edit token.
func ownsWord(token, storedHash string) bool {
	if token == "" || storedHash == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(hashToken(token)), []byte(storedHash)) == 1
}

func (h *WordHandler) ListWords(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 || page > 10000 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	rows, err := h.db.Query(`
		SELECT `+wordColumns+`
		FROM words
		WHERE NOT hidden
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		serverError(c, "failed to fetch words")
		return
	}
	words, err := scanWords(rows)
	if err != nil {
		serverError(c, "failed to fetch words")
		return
	}

	var total int
	if err := h.db.QueryRow(`SELECT COUNT(*) FROM words WHERE NOT hidden`).Scan(&total); err != nil {
		serverError(c, "failed to fetch words")
		return
	}
	c.JSON(http.StatusOK, gin.H{"words": words, "total": total, "page": page, "limit": limit})
}

// GetWord returns one word. Hidden words are visible only to the admin.
func (h *WordHandler) GetWord(c *gin.Context) {
	id, ok := wordID(c)
	if !ok {
		return
	}
	w, err := scanWord(h.db.QueryRow(`SELECT `+wordColumns+` FROM words WHERE id = $1`, id))
	if err == sql.ErrNoRows || (err == nil && w.Hidden && !h.admin.IsAdmin(c)) {
		notFound(c)
		return
	}
	if err != nil {
		serverError(c, "failed to fetch word")
		return
	}
	c.JSON(http.StatusOK, w)
}

func (h *WordHandler) CreateWord(c *gin.Context) {
	var req models.CreateWordRequest
	if !bindJSON(c, &req) || !checkWordInput(c, &req, false) {
		return
	}

	token, tokenHash, err := newEditToken()
	if err != nil {
		serverError(c, "failed to create word")
		return
	}

	w, err := scanWord(h.db.QueryRow(`
		INSERT INTO words (term, definition, example_sentence, origin_story, submitted_by, edit_token_hash, pronunciation)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING `+wordColumns,
		req.Term, req.Definition, req.ExampleSentence, req.OriginStory, req.SubmittedBy, tokenHash, req.Pronunciation))
	if err != nil {
		writeError(c, err, "failed to create word")
		return
	}
	c.JSON(http.StatusCreated, models.CreateWordResponse{Word: w, EditToken: token})
}

// UpdateWord replaces a word's text. Allowed for the admin (session cookie) or
// for the submitter, whose browser sends the word's edit token in X-Edit-Token.
func (h *WordHandler) UpdateWord(c *gin.Context) {
	id, ok := wordID(c)
	if !ok {
		return
	}

	var storedHash string
	var hidden bool
	err := h.db.QueryRow(`SELECT edit_token_hash, hidden FROM words WHERE id = $1`, id).Scan(&storedHash, &hidden)
	isAdmin := h.admin.IsAdmin(c)
	if err == sql.ErrNoRows || (err == nil && hidden && !isAdmin) {
		notFound(c)
		return
	}
	if err != nil {
		serverError(c, "failed to fetch word")
		return
	}
	if !isAdmin && !ownsWord(c.GetHeader("X-Edit-Token"), storedHash) {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only edit words you added."})
		return
	}

	var req models.UpdateWordRequest
	if !bindJSON(c, &req) || !checkWordInput(c, &req, isAdmin) {
		return
	}

	w, err := scanWord(h.db.QueryRow(`
		UPDATE words
		SET term = $2, definition = $3, example_sentence = $4, origin_story = $5, submitted_by = $6, pronunciation = $7
		WHERE id = $1
		RETURNING `+wordColumns,
		id, req.Term, req.Definition, req.ExampleSentence, req.OriginStory, req.SubmittedBy, req.Pronunciation))
	if err == sql.ErrNoRows {
		notFound(c)
		return
	}
	if err != nil {
		writeError(c, err, "failed to update word")
		return
	}
	c.JSON(http.StatusOK, w)
}

// UpvoteWord "carries" a word. Each visitor counts once per word per day, so a
// script can't pile up carries to rig the Word of the Moment; a repeat carry
// returns the word unchanged.
func (h *WordHandler) UpvoteWord(c *gin.Context) {
	id, ok := wordID(c)
	if !ok {
		return
	}
	if !h.carried.FirstTime(middleware.ClientIP(c) + "|" + id) {
		h.GetWord(c)
		return
	}
	w, err := scanWord(h.db.QueryRow(`
		UPDATE words SET upvotes = upvotes + 1
		WHERE id = $1 AND NOT hidden
		RETURNING `+wordColumns, id))
	if err == sql.ErrNoRows {
		notFound(c)
		return
	}
	if err != nil {
		serverError(c, "failed to upvote")
		return
	}
	c.JSON(http.StatusOK, w)
}

// likeEscaper makes %, _ and \ in a search match themselves instead of acting
// as LIKE wildcards.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func (h *WordHandler) SearchWords(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": models.ErrNoQuery.Error()})
		return
	}
	if err := models.CheckText("Your search", q, models.MaxSearchQuery, true); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	rows, err := h.db.Query(`
		SELECT `+wordColumns+`
		FROM words
		WHERE NOT hidden
		  AND (LOWER(term) LIKE LOWER($1) ESCAPE '\' OR LOWER(definition) LIKE LOWER($1) ESCAPE '\')
		ORDER BY
			CASE WHEN LOWER(term) = LOWER($2) THEN 0
			     WHEN LOWER(term) LIKE LOWER($1) ESCAPE '\' THEN 1
			     ELSE 2
			END,
			upvotes DESC
		LIMIT 50
	`, "%"+likeEscaper.Replace(q)+"%", q)
	if err != nil {
		serverError(c, "search failed")
		return
	}
	words, err := scanWords(rows)
	if err != nil {
		serverError(c, "search failed")
		return
	}
	c.JSON(http.StatusOK, gin.H{"words": words})
}

// ReportWord records a visitor's report. Once HideAfterReports different
// visitors have reported a word, it's hidden until the admin reviews it.
// The response is the same either way, so it reveals nothing about counts.
func (h *WordHandler) ReportWord(c *gin.Context) {
	id, ok := wordID(c)
	if !ok {
		return
	}
	var req struct {
		Reason string `json:"reason"`
	}
	if !bindJSON(c, &req) {
		return
	}
	req.Reason = strings.TrimSpace(req.Reason)
	if err := models.CheckText("The reason", req.Reason, models.MaxReportReason, false); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	mac := hmac.New(sha256.New, h.reporterKey)
	mac.Write([]byte(middleware.ClientIP(c)))
	reporter := hex.EncodeToString(mac.Sum(nil))

	res, err := h.db.Exec(`
		INSERT INTO reports (word_id, reason, reporter_hash)
		SELECT id, $2, $3 FROM words WHERE id = $1
		ON CONFLICT (word_id, reporter_hash) WHERE resolved_at IS NULL DO NOTHING
	`, id, req.Reason, reporter)
	if err != nil {
		serverError(c, "failed to send report")
		return
	}
	if n, _ := res.RowsAffected(); n > 0 {
		if _, err := h.db.Exec(`
			UPDATE words SET hidden = true
			WHERE id = $1 AND NOT hidden
			  AND (SELECT COUNT(*) FROM reports WHERE word_id = $1 AND resolved_at IS NULL) >= $2
		`, id, HideAfterReports); err != nil {
			serverError(c, "failed to send report")
			return
		}
	}
	c.JSON(http.StatusAccepted, gin.H{"message": "Thank you. We'll take a look."})
}
