package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func ctxWith(remoteAddr, xff string) *gin.Context {
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = remoteAddr
	if xff != "" {
		req.Header.Set("X-Forwarded-For", xff)
	}
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Request = req
	return c
}

func TestClientIP(t *testing.T) {
	cases := []struct{ name, remote, xff, want string }{
		{"no proxy header uses connection address", "10.0.0.5:4321", "", "10.0.0.5"},
		{"single forwarded address", "10.0.0.1:80", "203.0.113.7", "203.0.113.7"},
		// A client can only add entries to the left, so a forged first entry is ignored.
		{"forged entry on the left is ignored", "10.0.0.1:80", "6.6.6.6, 203.0.113.7", "203.0.113.7"},
		{"whitespace trimmed", "10.0.0.1:80", "6.6.6.6 ,  203.0.113.7 ", "203.0.113.7"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := ClientIP(ctxWith(tc.remote, tc.xff)); got != tc.want {
				t.Fatalf("ClientIP = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestRateLimiterBurstThenRefill(t *testing.T) {
	now := time.Unix(1_000_000, 0)
	rl := &RateLimiter{visitors: map[string]*visitor{}, every: 10 * time.Second, burst: 3, now: func() time.Time { return now }}

	for i := 0; i < 3; i++ {
		if !rl.Allow("1.1.1.1") {
			t.Fatalf("request %d within burst was refused", i+1)
		}
	}
	if rl.Allow("1.1.1.1") {
		t.Fatal("request over the burst was allowed")
	}
	if !rl.Allow("2.2.2.2") {
		t.Fatal("a different visitor was limited by someone else's requests")
	}

	now = now.Add(10 * time.Second)
	if !rl.Allow("1.1.1.1") {
		t.Fatal("request after the refill interval was refused")
	}
	if rl.Allow("1.1.1.1") {
		t.Fatal("refill gave back more than one request")
	}
}

func TestRateLimiterForgetsIdleVisitors(t *testing.T) {
	now := time.Unix(1_000_000, 0)
	rl := &RateLimiter{visitors: map[string]*visitor{}, every: time.Second, burst: 1, now: func() time.Time { return now }}
	rl.Allow("1.1.1.1")
	now = now.Add(idleTTL + time.Second)
	rl.forgetIdle()
	if len(rl.visitors) != 0 {
		t.Fatalf("idle visitor not forgotten: %d left", len(rl.visitors))
	}
}

func TestMiddlewareReturns429WithRetryAfter(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/", NewRateLimiter(30*time.Second, 1).Middleware(), func(c *gin.Context) { c.Status(http.StatusOK) })

	codes := []int{}
	var last *httptest.ResponseRecorder
	for i := 0; i < 2; i++ {
		last = httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.Header.Set("X-Forwarded-For", "203.0.113.7")
		r.ServeHTTP(last, req)
		codes = append(codes, last.Code)
	}
	if codes[0] != http.StatusOK || codes[1] != http.StatusTooManyRequests {
		t.Fatalf("status codes = %v, want [200 429]", codes)
	}
	if got := last.Header().Get("Retry-After"); got != "30" {
		t.Fatalf("Retry-After = %q, want \"30\"", got)
	}
}

func TestRecentSet(t *testing.T) {
	now := time.Unix(1_000_000, 0)
	s := &RecentSet{seen: map[string]time.Time{}, ttl: time.Hour, now: func() time.Time { return now }}

	if !s.FirstTime("ip|word") {
		t.Fatal("first carry was treated as a repeat")
	}
	if s.FirstTime("ip|word") {
		t.Fatal("repeat carry within the window was allowed")
	}
	if !s.FirstTime("ip|other-word") {
		t.Fatal("carrying a different word was blocked")
	}
	now = now.Add(time.Hour)
	if !s.FirstTime("ip|word") {
		t.Fatal("carry after the window expired was blocked")
	}
	// "ip|other-word" is now an hour old and should be dropped; "ip|word" was just re-recorded.
	s.forgetExpired()
	if _, ok := s.seen["ip|other-word"]; ok || len(s.seen) != 1 {
		t.Fatalf("forgetExpired left %v, want only the fresh ip|word", s.seen)
	}
}
