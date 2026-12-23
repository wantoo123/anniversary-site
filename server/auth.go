package server

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const sessionCookieName = "sealbox_session"

const (
	loginWindow      = 15 * time.Minute
	loginMaxFailures = 10
)

type loginLimiter struct {
	mu       sync.Mutex
	attempts map[string][]time.Time
}

func newLoginLimiter() *loginLimiter {
	return &loginLimiter{attempts: make(map[string][]time.Time)}
}

func (l *loginLimiter) allowed(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	kept := l.pruneLocked(key, now)
	return len(kept) < loginMaxFailures
}

func (l *loginLimiter) recordFailure(key string, now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	kept := l.pruneLocked(key, now)
	l.attempts[key] = append(kept, now)
}

func (l *loginLimiter) reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.attempts, key)
}

func (l *loginLimiter) pruneLocked(key string, now time.Time) []time.Time {
	attempts := l.attempts[key]
	cutoff := now.Add(-loginWindow)
	kept := attempts[:0]
	for _, attempt := range attempts {
		if attempt.After(cutoff) {
			kept = append(kept, attempt)
		}
	}
	if len(kept) == 0 {
		delete(l.attempts, key)
	} else {
		l.attempts[key] = kept
	}
	return kept
}

func hashSecret(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])
}

func randomToken(byteLength int) (string, error) {
	buf := make([]byte, byteLength)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(buf), nil
}

func clientKey(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	return r.RemoteAddr
}

func isHTTPS(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

func (s *Server) setSessionCookie(w http.ResponseWriter, r *http.Request, value string, maxAge int) {
	cookie := &http.Cookie{
		Name:     sessionCookieName,
		Value:    value,
		Path:     "/",
		HttpOnly: true,
		Secure:   isHTTPS(r),
		SameSite: http.SameSiteLaxMode,
		MaxAge:   maxAge,
	}
	if maxAge > 0 {
		cookie.Expires = time.Now().Add(time.Duration(maxAge) * time.Second)
	} else {
		cookie.Expires = time.Unix(0, 0)
	}
	http.SetCookie(w, cookie)
}

func (s *Server) sessionValid(r *http.Request) bool {
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil || cookie.Value == "" {
		return false
	}
	var marker int
	err = s.db.QueryRow(`
		SELECT 1 FROM sessions
		WHERE token_hash = ? AND password_hash = ? AND expires_at > ?
	`, hashSecret(cookie.Value), hashSecret(s.cfg.AdminPassword), nowRFC3339()).Scan(&marker)
	return err == nil
}

func (s *Server) requireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !s.sessionValid(r) {
			writeError(w, http.StatusUnauthorized, "请先登录管理台")
			return
		}
		next(w, r)
	}
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	key := clientKey(r)
	if !s.limiter.allowed(key, now) {
		writeError(w, http.StatusTooManyRequests, "尝试次数太多了，请十五分钟后再试")
		return
	}

	var request struct {
		Password string `json:"password"`
	}
	if err := decodeJSON(w, r, &request); err != nil {
		s.fail(w, r, err)
		return
	}

	expected := hashSecret(s.cfg.AdminPassword)
	actual := hashSecret(request.Password)
	if subtle.ConstantTimeCompare([]byte(actual), []byte(expected)) != 1 {
		s.limiter.recordFailure(key, now)
		writeError(w, http.StatusUnauthorized, "密码不正确")
		return
	}
	s.limiter.reset(key)

	token, err := randomToken(32)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	expiresAt := time.Now().UTC().Add(s.cfg.SessionTTL).Format(time.RFC3339)
	if _, err := s.db.Exec(`DELETE FROM sessions WHERE expires_at <= ?`, nowRFC3339()); err != nil {
		s.fail(w, r, err)
		return
	}
	if _, err := s.db.Exec(
		`INSERT INTO sessions (token_hash, password_hash, expires_at) VALUES (?, ?, ?)`,
		hashSecret(token), expected, expiresAt,
	); err != nil {
		s.fail(w, r, err)
		return
	}
	s.setSessionCookie(w, r, token, int(s.cfg.SessionTTL.Seconds()))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
		if _, err := s.db.Exec(`DELETE FROM sessions WHERE token_hash = ?`, hashSecret(cookie.Value)); err != nil {
			s.fail(w, r, err)
			return
		}
	}
	s.setSessionCookie(w, r, "", -1)
	writeJSON(w, http.StatusNoContent, nil)
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	if !s.sessionValid(r) {
		writeError(w, http.StatusUnauthorized, "尚未登录")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"authenticated": true})
}
