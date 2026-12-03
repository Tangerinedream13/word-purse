// Package auth handles the site owner's admin session.
//
// The admin key (ADMIN_TOKEN) is checked once at login. After that the browser
// holds a signed, expiring session cookie instead of the key:
//   - HttpOnly: page scripts can't read it, so an XSS bug couldn't steal it.
//   - Secure: only sent over HTTPS (and to localhost during development).
//   - SameSite=Strict: other websites can't make the browser send it.
//
// Sessions are signed with the admin key, so changing ADMIN_TOKEN signs every
// session out.
package auth

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	CookieName = "wp_admin"
	SessionTTL = 14 * 24 * time.Hour
	cookiePath = "/api"
)

type Admin struct {
	key []byte
	now func() time.Time
}

func NewAdmin(key string) *Admin {
	return &Admin{key: []byte(key), now: time.Now}
}

// Enabled reports whether an admin key is configured.
func (a *Admin) Enabled() bool { return len(a.key) > 0 }

// DeriveKey returns a secret for another purpose (e.g. hashing reporter IPs),
// derived from the admin key so it survives restarts. Without an admin key it
// is random, which only means it resets when the server restarts.
func (a *Admin) DeriveKey(purpose string) []byte {
	if !a.Enabled() {
		b := make([]byte, 32)
		if _, err := rand.Read(b); err != nil {
			panic("crypto/rand failed: " + err.Error())
		}
		return b
	}
	mac := hmac.New(sha256.New, a.key)
	mac.Write([]byte("wordpurse-derived:" + purpose))
	return mac.Sum(nil)
}

// CheckKey compares a submitted key with the admin key in constant time.
func (a *Admin) CheckKey(candidate string) bool {
	return a.Enabled() && subtle.ConstantTimeCompare([]byte(candidate), a.key) == 1
}

func (a *Admin) sign(expires int64) []byte {
	mac := hmac.New(sha256.New, a.key)
	mac.Write([]byte("wordpurse-admin-session:" + strconv.FormatInt(expires, 10)))
	return mac.Sum(nil)
}

// NewSession returns a cookie value of the form "<unix expiry>.<hex HMAC>".
func (a *Admin) NewSession() string {
	exp := a.now().Add(SessionTTL).Unix()
	return strconv.FormatInt(exp, 10) + "." + hex.EncodeToString(a.sign(exp))
}

// Valid reports whether a session cookie value is authentic and unexpired.
func (a *Admin) Valid(value string) bool {
	if !a.Enabled() {
		return false
	}
	expStr, sigHex, ok := strings.Cut(value, ".")
	if !ok {
		return false
	}
	exp, err := strconv.ParseInt(expStr, 10, 64)
	if err != nil || a.now().Unix() >= exp {
		return false
	}
	sig, err := hex.DecodeString(sigHex)
	if err != nil {
		return false
	}
	return hmac.Equal(sig, a.sign(exp))
}

// IsAdmin reports whether the request carries a valid admin session.
func (a *Admin) IsAdmin(c *gin.Context) bool {
	v, err := c.Cookie(CookieName)
	return err == nil && a.Valid(v)
}

func (a *Admin) SetSessionCookie(c *gin.Context) {
	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie(CookieName, a.NewSession(), int(SessionTTL.Seconds()), cookiePath, "", true, true)
}

func ClearSessionCookie(c *gin.Context) {
	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie(CookieName, "", -1, cookiePath, "", true, true)
}

// RequireAdmin rejects requests without a valid admin session.
func (a *Admin) RequireAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		if !a.IsAdmin(c) {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Please sign in as the admin first."})
			return
		}
		c.Next()
	}
}
