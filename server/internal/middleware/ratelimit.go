package middleware

import (
	"math"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/time/rate"
)

// Limits live in memory. That suits a single API instance: they reset when the
// server restarts, and they aren't shared if more instances are ever added.

const idleTTL = 10 * time.Minute

// ClientIP returns the visitor's IP address for rate limiting.
//
// Railway's edge sets X-Forwarded-For to the real client address and discards
// whatever the client sent (checked 2026-12-02 by sending a forged header).
// Taking the last entry stays safe even if a proxy appends instead, because
// the client can only add entries to the left of the ones proxies add.
// Without the header (local development) the connection address is used.
func ClientIP(c *gin.Context) string {
	if xff := c.GetHeader("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		if ip := strings.TrimSpace(parts[len(parts)-1]); ip != "" {
			return ip
		}
	}
	host, _, err := net.SplitHostPort(c.Request.RemoteAddr)
	if err != nil {
		return c.Request.RemoteAddr
	}
	return host
}

type visitor struct {
	limiter  *rate.Limiter
	lastSeen time.Time
}

// RateLimiter gives each visitor IP a token bucket: `burst` requests at once,
// refilled at `every` per request.
type RateLimiter struct {
	mu       sync.Mutex
	visitors map[string]*visitor
	every    time.Duration
	burst    int
	now      func() time.Time
}

func NewRateLimiter(every time.Duration, burst int) *RateLimiter {
	rl := &RateLimiter{visitors: map[string]*visitor{}, every: every, burst: burst, now: time.Now}
	go func() {
		for range time.Tick(time.Minute) {
			rl.forgetIdle()
		}
	}()
	return rl
}

// Allow reports whether this visitor may make a request now.
func (rl *RateLimiter) Allow(ip string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	now := rl.now()
	v, ok := rl.visitors[ip]
	if !ok {
		v = &visitor{limiter: rate.NewLimiter(rate.Every(rl.every), rl.burst)}
		rl.visitors[ip] = v
	}
	v.lastSeen = now
	return v.limiter.AllowN(now, 1)
}

func (rl *RateLimiter) forgetIdle() {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	cutoff := rl.now().Add(-idleTTL)
	for ip, v := range rl.visitors {
		if v.lastSeen.Before(cutoff) {
			delete(rl.visitors, ip)
		}
	}
}

// Middleware rejects requests over the limit with 429 and a Retry-After header.
func (rl *RateLimiter) Middleware() gin.HandlerFunc {
	retryAfter := strconv.Itoa(int(math.Ceil(rl.every.Seconds())))
	return func(c *gin.Context) {
		if !rl.Allow(ClientIP(c)) {
			c.Header("Retry-After", retryAfter)
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": "Easy there! That's a lot of requests at once. Please try again in a moment.",
			})
			return
		}
		c.Next()
	}
}

// RecentSet remembers keys for a while, e.g. "this visitor already carried
// this word today".
type RecentSet struct {
	mu   sync.Mutex
	seen map[string]time.Time
	ttl  time.Duration
	now  func() time.Time
}

func NewRecentSet(ttl time.Duration) *RecentSet {
	s := &RecentSet{seen: map[string]time.Time{}, ttl: ttl, now: time.Now}
	go func() {
		for range time.Tick(time.Hour) {
			s.forgetExpired()
		}
	}()
	return s
}

// FirstTime records key and reports whether it was new (or had expired).
func (s *RecentSet) FirstTime(key string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	if at, ok := s.seen[key]; ok && now.Sub(at) < s.ttl {
		return false
	}
	s.seen[key] = now
	return true
}

func (s *RecentSet) forgetExpired() {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	for k, at := range s.seen {
		if now.Sub(at) >= s.ttl {
			delete(s.seen, k)
		}
	}
}
