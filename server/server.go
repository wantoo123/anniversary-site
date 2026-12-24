package server

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata"
)

// Config 是服务运行配置，全部可以通过环境变量覆盖。
type Config struct {
	Addr          string
	DataDir       string
	AdminPassword string
	Timezone      string
	SeedDemo      bool
	SessionTTL    time.Duration
}

const defaultAdminPassword = "sealbox-admin"

// DefaultConfig 返回本地开发默认配置。
func DefaultConfig() Config {
	return Config{
		Addr:          ":8080",
		DataDir:       "data",
		AdminPassword: defaultAdminPassword,
		Timezone:      "Asia/Shanghai",
		SeedDemo:      true,
		SessionTTL:    7 * 24 * time.Hour,
	}
}

// ConfigFromEnv 读取 ADDR / PORT / DATA_DIR / ADMIN_PASSWORD / APP_TIMEZONE / SEED_DEMO。
func ConfigFromEnv() Config {
	cfg := DefaultConfig()
	if value := strings.TrimSpace(os.Getenv("ADDR")); value != "" {
		cfg.Addr = value
	} else if value := strings.TrimSpace(os.Getenv("PORT")); value != "" {
		if strings.HasPrefix(value, ":") {
			cfg.Addr = value
		} else {
			cfg.Addr = ":" + value
		}
	}
	if value := strings.TrimSpace(os.Getenv("DATA_DIR")); value != "" {
		cfg.DataDir = value
	}
	if value, ok := os.LookupEnv("ADMIN_PASSWORD"); ok && value != "" {
		cfg.AdminPassword = value
	}
	if value := strings.TrimSpace(os.Getenv("APP_TIMEZONE")); value != "" {
		cfg.Timezone = value
	}
	if value := strings.TrimSpace(os.Getenv("SEED_DEMO")); value != "" {
		switch strings.ToLower(value) {
		case "0", "false", "no", "off":
			cfg.SeedDemo = false
		case "1", "true", "yes", "on":
			cfg.SeedDemo = true
		}
	}
	return cfg
}

// Server 是整个 HTTP 服务：JSON API、上传图片与内嵌前端静态文件。
type Server struct {
	cfg        Config
	db         *sql.DB
	loc        *time.Location
	web        fs.FS
	seedPhotos fs.FS
	uploadsDir string
	mux        *http.ServeMux
	logger     *log.Logger
	limiter    *loginLimiter
}

// New 打开 SQLite、执行迁移并返回可用的 HTTP Handler。
// webFS 是已经定位到 dist 根目录的静态资源，seedPhotos 的路径形如 content/photos/xxx.jpg。
func New(cfg Config, webFS fs.FS, seedPhotos fs.FS) (*Server, error) {
	defaults := DefaultConfig()
	if cfg.Addr == "" {
		cfg.Addr = defaults.Addr
	}
	if cfg.DataDir == "" {
		cfg.DataDir = defaults.DataDir
	}
	if cfg.AdminPassword == "" {
		cfg.AdminPassword = defaults.AdminPassword
	}
	if cfg.Timezone == "" {
		cfg.Timezone = defaults.Timezone
	}
	if cfg.SessionTTL <= 0 {
		cfg.SessionTTL = defaults.SessionTTL
	}

	loc, err := time.LoadLocation(cfg.Timezone)
	if err != nil {
		return nil, fmt.Errorf("load timezone %q: %w", cfg.Timezone, err)
	}
	uploadsDir := filepath.Join(cfg.DataDir, "uploads")
	if err := os.MkdirAll(uploadsDir, 0o755); err != nil {
		return nil, fmt.Errorf("create uploads dir: %w", err)
	}
	db, err := openDB(cfg.DataDir)
	if err != nil {
		return nil, err
	}

	s := &Server{
		cfg:        cfg,
		db:         db,
		loc:        loc,
		web:        webFS,
		seedPhotos: seedPhotos,
		uploadsDir: uploadsDir,
		mux:        http.NewServeMux(),
		logger:     log.New(os.Stderr, "[sealbox] ", log.LstdFlags),
		limiter:    newLoginLimiter(),
	}
	s.registerRoutes()
	if err := s.seedIfNeeded(); err != nil {
		db.Close()
		return nil, fmt.Errorf("seed demo box: %w", err)
	}
	return s, nil
}

// Close 释放数据库连接。
func (s *Server) Close() error {
	return s.db.Close()
}

// Handler 返回带安全响应头的 HTTP Handler。
func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(s.serveHTTP)
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.serveHTTP(w, r)
}

func (s *Server) serveHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
	w.Header().Set("X-Frame-Options", "DENY")
	s.mux.ServeHTTP(w, r)
}

func (s *Server) registerRoutes() {
	s.mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	})

	s.mux.HandleFunc("GET /api/public/theme", s.handlePublicTheme)

	s.mux.HandleFunc("POST /api/admin/login", s.handleLogin)
	s.mux.HandleFunc("POST /api/admin/logout", s.handleLogout)
	s.mux.HandleFunc("GET /api/admin/me", s.handleMe)

	s.mux.HandleFunc("GET /api/admin/boxes", s.requireAuth(s.handleListBoxes))
	s.mux.HandleFunc("POST /api/admin/boxes", s.requireAuth(s.handleCreateBox))
	s.mux.HandleFunc("GET /api/admin/boxes/{id}", s.requireAuth(s.handleGetBox))
	s.mux.HandleFunc("PUT /api/admin/boxes/{id}", s.requireAuth(s.handleUpdateBox))
	s.mux.HandleFunc("DELETE /api/admin/boxes/{id}", s.requireAuth(s.handleDeleteBox))
	s.mux.HandleFunc("POST /api/admin/boxes/{id}/rotate-share", s.requireAuth(s.handleRotateShare))
	s.mux.HandleFunc("POST /api/admin/boxes/{id}/reset-reads", s.requireAuth(s.handleResetReads))
	s.mux.HandleFunc("POST /api/admin/uploads", s.requireAuth(s.handleUpload))
	s.mux.HandleFunc("GET /api/admin/settings", s.requireAuth(s.handleAdminGetSettings))
	s.mux.HandleFunc("PUT /api/admin/settings", s.requireAuth(s.handleAdminUpdateSettings))

	s.mux.HandleFunc("GET /api/public/boxes/{token}", s.handlePublicBox)
	s.mux.HandleFunc("POST /api/public/boxes/{token}/visit", s.handleMarkVisited)
	s.mux.HandleFunc("POST /api/public/boxes/{token}/letters/{letterID}/read", s.handleMarkLetterRead)

	s.mux.HandleFunc("GET /uploads/{name}", s.handleUploadFile)
	s.mux.HandleFunc("/", s.handleStatic)
}

func (s *Server) today() string {
	return time.Now().In(s.loc).Format("2006-01-02")
}

func (s *Server) fail(w http.ResponseWriter, r *http.Request, err error) {
	var apiErr *APIError
	if errors.As(err, &apiErr) {
		writeError(w, apiErr.Status, apiErr.Message)
		return
	}
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "没有找到对应的内容")
		return
	}
	s.logger.Printf("%s %s: %v", r.Method, r.URL.Path, err)
	writeError(w, http.StatusInternalServerError, "服务器开小差了，请稍后再试")
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if value == nil {
		return
	}
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("[sealbox] write json: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(dst); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return apiError(http.StatusRequestEntityTooLarge, "请求内容太大了")
		}
		return apiError(http.StatusBadRequest, "请求内容格式不正确")
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return apiError(http.StatusBadRequest, "请求内容格式不正确")
	}
	return nil
}

func pathID(r *http.Request, name string) (int64, error) {
	value, err := strconv.ParseInt(r.PathValue(name), 10, 64)
	if err != nil || value <= 0 {
		return 0, apiError(http.StatusBadRequest, "编号不正确")
	}
	return value, nil
}

func (s *Server) handleStatic(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		writeError(w, http.StatusMethodNotAllowed, "不支持的请求方法")
		return
	}
	requestPath := r.URL.Path
	if strings.HasPrefix(requestPath, "/api/") {
		writeError(w, http.StatusNotFound, "接口不存在")
		return
	}
	if strings.HasPrefix(requestPath, "/uploads/") {
		http.NotFound(w, r)
		return
	}
	if requestPath == "/admin/" {
		http.Redirect(w, r, "/admin", http.StatusMovedPermanently)
		return
	}
	if requestPath == "/" || requestPath == "/index.html" || requestPath == "/admin" {
		s.serveIndex(w, r)
		return
	}
	if s.web == nil {
		http.NotFound(w, r)
		return
	}
	name := strings.TrimPrefix(path.Clean(requestPath), "/")
	if name == "" || name == "." || strings.HasPrefix(name, "..") {
		http.NotFound(w, r)
		return
	}
	info, err := fs.Stat(s.web, name)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	data, err := fs.ReadFile(s.web, name)
	if err != nil {
		s.logger.Printf("read embedded %s: %v", name, err)
		http.NotFound(w, r)
		return
	}
	cacheControl := "no-cache"
	if strings.HasPrefix(name, "assets/") {
		cacheControl = "public, max-age=31536000, immutable"
	}
	writeStatic(w, r, name, data, cacheControl)
}

var (
	htmlTagPattern       = regexp.MustCompile(`(?i)<html\b([^>]*)>`)
	themeColorTagPattern = regexp.MustCompile(`(<meta\s+name="theme-color"\s+content=")[^"]*(")`)
)

// serveIndex 在返回 index.html 前写入当前站点风格，避免首屏闪烁。
func (s *Server) serveIndex(w http.ResponseWriter, r *http.Request) {
	if s.web == nil {
		http.NotFound(w, r)
		return
	}
	data, err := fs.ReadFile(s.web, "index.html")
	if err != nil {
		http.Error(w, "frontend is not built", http.StatusServiceUnavailable)
		return
	}
	theme, err := getTheme(s.db)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	html := string(data)
	html = htmlTagPattern.ReplaceAllStringFunc(html, func(tag string) string {
		if strings.Contains(strings.ToLower(tag), "data-theme=") {
			return tag
		}
		return strings.TrimSuffix(tag, ">") + ` data-theme="` + theme + `">`
	})
	themeColor := "#f3eef6"
	if theme == ThemeLacquer {
		themeColor = "#1a0c0f"
	}
	html = themeColorTagPattern.ReplaceAllString(html, `${1}`+themeColor+`${2}`)
	writeStatic(w, r, "index.html", []byte(html), "no-cache")
}

func writeStatic(w http.ResponseWriter, r *http.Request, name string, data []byte, cacheControl string) {
	w.Header().Set("Content-Type", staticContentType(name))
	w.Header().Set("Cache-Control", cacheControl)
	http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(data))
}

func staticContentType(name string) string {
	switch strings.ToLower(filepath.Ext(name)) {
	case ".html":
		return "text/html; charset=utf-8"
	case ".js", ".mjs":
		return "text/javascript; charset=utf-8"
	case ".css":
		return "text/css; charset=utf-8"
	case ".json", ".map":
		return "application/json; charset=utf-8"
	case ".svg":
		return "image/svg+xml"
	case ".png":
		return "image/png"
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".webp":
		return "image/webp"
	case ".gif":
		return "image/gif"
	case ".ico":
		return "image/x-icon"
	case ".woff2":
		return "font/woff2"
	case ".woff":
		return "font/woff"
	case ".ttf":
		return "font/ttf"
	case ".txt":
		return "text/plain; charset=utf-8"
	}
	if value := mime.TypeByExtension(filepath.Ext(name)); value != "" {
		return value
	}
	return "application/octet-stream"
}
