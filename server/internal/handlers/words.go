package handlers

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"word-purse/server/internal/middleware"
	"word-purse/server/internal/models"
)

type WordHandler struct {
	db         *sql.DB
	adminToken string
	carried    *middleware.RecentSet // "ip|wordID" for carries in the last day
}

func NewWordHandler(db *sql.DB, adminToken string) *WordHandler {
	return &WordHandler{db: db, adminToken: adminToken, carried: middleware.NewRecentSet(24 * time.Hour)}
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

func equal(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

// canEdit reports whether token is the admin token or the word's own edit token.
func (h *WordHandler) canEdit(token, storedHash string) bool {
	if token == "" {
		return false
	}
	if h.adminToken != "" && equal(token, h.adminToken) {
		return true
	}
	return storedHash != "" && equal(hashToken(token), storedHash)
}

func (h *WordHandler) ListWords(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	rows, err := h.db.Query(`
		SELECT id, term, definition, example_sentence, origin_story, submitted_by, upvotes, created_at
		FROM words
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch words"})
		return
	}
	defer rows.Close()

	words := []models.Word{}
	for rows.Next() {
		var w models.Word
		if err := rows.Scan(&w.ID, &w.Term, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "scan error"})
			return
		}
		words = append(words, w)
	}

	var total int
	h.db.QueryRow(`SELECT COUNT(*) FROM words`).Scan(&total)

	c.JSON(http.StatusOK, gin.H{"words": words, "total": total, "page": page, "limit": limit})
}

func (h *WordHandler) GetWord(c *gin.Context) {
	id := c.Param("id")
	var w models.Word
	err := h.db.QueryRow(`
		SELECT id, term, definition, example_sentence, origin_story, submitted_by, upvotes, created_at
		FROM words WHERE id = $1
	`, id).Scan(&w.ID, &w.Term, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "word not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch word"})
		return
	}
	c.JSON(http.StatusOK, w)
}

func (h *WordHandler) CreateWord(c *gin.Context) {
	var req models.CreateWordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	token, tokenHash, err := newEditToken()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create word"})
		return
	}

	var w models.Word
	err = h.db.QueryRow(`
		INSERT INTO words (term, definition, example_sentence, origin_story, submitted_by, edit_token_hash)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, term, definition, example_sentence, origin_story, submitted_by, upvotes, created_at
	`, req.Term, req.Definition, req.ExampleSentence, req.OriginStory, req.SubmittedBy, tokenHash).
		Scan(&w.ID, &w.Term, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			c.JSON(http.StatusConflict, gin.H{"error": "that word already exists in the purse"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create word"})
		return
	}
	c.JSON(http.StatusCreated, models.CreateWordResponse{Word: w, EditToken: token})
}

// UpdateWord replaces a word's text. Requires the X-Edit-Token header to hold
// either that word's edit token (given to the submitter on create) or the admin token.
func (h *WordHandler) UpdateWord(c *gin.Context) {
	id := c.Param("id")
	token := c.GetHeader("X-Edit-Token")

	var storedHash string
	err := h.db.QueryRow(`SELECT edit_token_hash FROM words WHERE id = $1`, id).Scan(&storedHash)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "word not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch word"})
		return
	}
	if !h.canEdit(token, storedHash) {
		c.JSON(http.StatusForbidden, gin.H{"error": "you can only edit words you added"})
		return
	}

	var req models.UpdateWordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var w models.Word
	err = h.db.QueryRow(`
		UPDATE words
		SET term = $2, definition = $3, example_sentence = $4, origin_story = $5, submitted_by = $6
		WHERE id = $1
		RETURNING id, term, definition, example_sentence, origin_story, submitted_by, upvotes, created_at
	`, id, req.Term, req.Definition, req.ExampleSentence, req.OriginStory, req.SubmittedBy).
		Scan(&w.ID, &w.Term, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "word not found"})
		return
	}
	if err != nil {
		if isUniqueViolation(err) {
			c.JSON(http.StatusConflict, gin.H{"error": "that word already exists in the purse"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update word"})
		return
	}
	c.JSON(http.StatusOK, w)
}

// UpvoteWord "carries" a word. Each visitor counts once per word per day, so a
// script can't pile up carries to rig the Word of the Moment; a repeat carry
// returns the word unchanged.
func (h *WordHandler) UpvoteWord(c *gin.Context) {
	id := c.Param("id")
	if !h.carried.FirstTime(middleware.ClientIP(c) + "|" + id) {
		h.GetWord(c)
		return
	}
	var w models.Word
	err := h.db.QueryRow(`
		UPDATE words SET upvotes = upvotes + 1
		WHERE id = $1
		RETURNING id, term, definition, example_sentence, origin_story, submitted_by, upvotes, created_at
	`, id).Scan(&w.ID, &w.Term, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "word not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to upvote"})
		return
	}
	c.JSON(http.StatusOK, w)
}

func (h *WordHandler) SearchWords(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query parameter q is required"})
		return
	}

	rows, err := h.db.Query(`
		SELECT id, term, definition, example_sentence, origin_story, submitted_by, upvotes, created_at
		FROM words
		WHERE LOWER(term) LIKE LOWER($1) OR LOWER(definition) LIKE LOWER($1)
		ORDER BY
			CASE WHEN LOWER(term) = LOWER($2) THEN 0
			     WHEN LOWER(term) LIKE LOWER($1) THEN 1
			     ELSE 2
			END,
			upvotes DESC
		LIMIT 50
	`, "%"+q+"%", q)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "search failed"})
		return
	}
	defer rows.Close()

	words := []models.Word{}
	for rows.Next() {
		var w models.Word
		if err := rows.Scan(&w.ID, &w.Term, &w.Definition, &w.ExampleSentence, &w.OriginStory, &w.SubmittedBy, &w.Upvotes, &w.CreatedAt); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "scan error"})
			return
		}
		words = append(words, w)
	}
	c.JSON(http.StatusOK, gin.H{"words": words})
}

func isUniqueViolation(err error) bool {
	return err != nil && len(err.Error()) > 0 &&
		(contains(err.Error(), "23505") || contains(err.Error(), "words_term_unique"))
}

func contains(s, substr string) bool {
	return len(s) >= len(substr) && (s == substr || len(s) > 0 && containsStr(s, substr))
}

func containsStr(s, substr string) bool {
	for i := 0; i <= len(s)-len(substr); i++ {
		if s[i:i+len(substr)] == substr {
			return true
		}
	}
	return false
}
