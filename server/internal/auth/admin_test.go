package auth

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func at(a *Admin, t time.Time) *Admin { a.now = func() time.Time { return t }; return a }

func TestCheckKey(t *testing.T) {
	a := NewAdmin("secret-key")
	if !a.CheckKey("secret-key") {
		t.Fatal("correct key rejected")
	}
	for _, k := range []string{"", "secret", "secret-key ", "SECRET-KEY"} {
		if a.CheckKey(k) {
			t.Fatalf("wrong key %q accepted", k)
		}
	}
	if NewAdmin("").CheckKey("") {
		t.Fatal("empty key accepted when no admin key is configured")
	}
}

func TestSessionRoundTrip(t *testing.T) {
	start := time.Unix(1_800_000_000, 0)
	a := at(NewAdmin("secret-key"), start)
	s := a.NewSession()
	if !a.Valid(s) {
		t.Fatal("fresh session rejected")
	}
	at(a, start.Add(SessionTTL-time.Minute))
	if !a.Valid(s) {
		t.Fatal("session rejected before it expired")
	}
	at(a, start.Add(SessionTTL))
	if a.Valid(s) {
		t.Fatal("expired session accepted")
	}
}

func TestSessionRejectsForgeries(t *testing.T) {
	start := time.Unix(1_800_000_000, 0)
	a := at(NewAdmin("secret-key"), start)
	s := a.NewSession()
	exp, sig, _ := strings.Cut(s, ".")

	forged := []string{
		"",
		"garbage",
		exp,                   // no signature
		exp + ".",             // empty signature
		exp + "." + sig[:10],  // truncated signature
		"9999999999." + sig,   // expiry pushed out, old signature
		exp + ".zz" + sig[2:], // not hex
		at(NewAdmin("other-key"), start).NewSession(), // signed with another key
	}
	for _, f := range forged {
		if a.Valid(f) {
			t.Errorf("forged session accepted: %q", f)
		}
	}
	if at(NewAdmin("rotated-key"), start).Valid(s) {
		t.Fatal("session survived an admin key change")
	}
}

func TestCookieAttributesAndMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)
	a := NewAdmin("secret-key")
	r := gin.New()
	r.POST("/login", func(c *gin.Context) { a.SetSessionCookie(c) })
	r.GET("/admin", a.RequireAdmin(), func(c *gin.Context) { c.Status(http.StatusOK) })

	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/login", nil))
	cookie := w.Header().Get("Set-Cookie")
	for _, want := range []string{CookieName + "=", "HttpOnly", "Secure", "SameSite=Strict", "Path=/api"} {
		if !strings.Contains(cookie, want) {
			t.Errorf("Set-Cookie %q missing %q", cookie, want)
		}
	}

	w = httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/admin", nil))
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("no cookie: status %d, want 401", w.Code)
	}

	req := httptest.NewRequest(http.MethodGet, "/admin", nil)
	req.AddCookie(&http.Cookie{Name: CookieName, Value: a.NewSession()})
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("valid cookie: status %d, want 200", w.Code)
	}
}
