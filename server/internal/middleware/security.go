package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// MaxBodyBytes caps request bodies. The largest legitimate request (a word
// with every field at its limit) is well under 16 KB.
const MaxBodyBytes = 16 << 10

// LimitBody stops oversized request bodies from being read into memory.
// Handlers see an *http.MaxBytesError when a body is too large.
func LimitBody() gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.Request.Body != nil {
			c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, MaxBodyBytes)
		}
		c.Next()
	}
}

// SecurityHeaders hardens API responses. The API only returns JSON, so the
// content policy forbids everything a browser might otherwise do with it.
func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.Writer.Header()
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		h.Set("Cross-Origin-Resource-Policy", "same-site")
		c.Next()
	}
}

// NoStore keeps responses out of caches (used for admin data).
func NoStore() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.Next()
	}
}

// RequireAppHeader is a CSRF guard for cookie-authenticated actions. Browsers
// only let a page send a custom header to another site after a CORS check,
// and CORS only approves Word Purse's own origins, so a forged form or link
// from elsewhere can't include it.
func RequireAppHeader() gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.GetHeader("X-Requested-With") != "WordPurse" {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Missing request header."})
			return
		}
		c.Next()
	}
}
