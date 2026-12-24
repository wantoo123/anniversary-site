package server

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
)

const (
	ThemeDiffuse = "diffuse"
	ThemeLacquer = "lacquer"

	themeMetaKey = "theme"
)

// ThemeSetting 是公开接口与管理接口共用的风格设置结构。
type ThemeSetting struct {
	Theme string `json:"theme"`
}

func validTheme(value string) bool {
	return value == ThemeDiffuse || value == ThemeLacquer
}

func getTheme(db *sql.DB) (string, error) {
	var value string
	err := db.QueryRow(`SELECT value FROM meta WHERE key = ?`, themeMetaKey).Scan(&value)
	if errors.Is(err, sql.ErrNoRows) {
		return ThemeDiffuse, nil
	}
	if err != nil {
		return "", err
	}
	if !validTheme(value) {
		return ThemeDiffuse, nil
	}
	return value, nil
}

func setTheme(db *sql.DB, theme string) error {
	_, err := db.Exec(
		`INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
		themeMetaKey, theme,
	)
	return err
}

func (s *Server) handlePublicTheme(w http.ResponseWriter, r *http.Request) {
	theme, err := getTheme(s.db)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, ThemeSetting{Theme: theme})
}

func (s *Server) handleAdminGetSettings(w http.ResponseWriter, r *http.Request) {
	s.handlePublicTheme(w, r)
}

func (s *Server) handleAdminUpdateSettings(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Theme string `json:"theme"`
	}
	if err := decodeJSON(w, r, &input); err != nil {
		s.fail(w, r, err)
		return
	}
	theme := strings.ToLower(strings.TrimSpace(input.Theme))
	if !validTheme(theme) {
		writeError(w, http.StatusBadRequest, "不支持的页面风格")
		return
	}
	if err := setTheme(s.db, theme); err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, ThemeSetting{Theme: theme})
}
