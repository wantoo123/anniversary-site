package server

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"
)

func openDB(dataDir string) (*sql.DB, error) {
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return nil, fmt.Errorf("create data dir: %w", err)
	}

	dbPath := filepath.Join(dataDir, "sealbox.db")
	dsn := "file:" + filepath.ToSlash(dbPath) + "?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=foreign_keys(1)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	// 单管理员 + 个人站点场景，单连接可以彻底避免 SQLite 的并发写冲突。
	db.SetMaxOpenConns(1)

	if err := db.Ping(); err != nil {
		db.Close()
		return nil, fmt.Errorf("ping sqlite: %w", err)
	}
	if err := migrate(db); err != nil {
		db.Close()
		return nil, fmt.Errorf("migrate sqlite: %w", err)
	}
	return db, nil
}

func migrate(db *sql.DB) error {
	statements := []string{
		`CREATE TABLE IF NOT EXISTS meta (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS boxes (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			share_token TEXT NOT NULL UNIQUE,
			recipient TEXT NOT NULL,
			sender TEXT NOT NULL,
			sealed_at TEXT NOT NULL,
			cover_kicker TEXT NOT NULL,
			cover_title TEXT NOT NULL,
			cover_lead TEXT NOT NULL,
			cover_cta TEXT NOT NULL,
			cover_seal_mark TEXT NOT NULL,
			box_title TEXT NOT NULL,
			box_note TEXT NOT NULL,
			closing_title TEXT NOT NULL,
			closing_text TEXT NOT NULL,
			visited_at TEXT,
			first_viewed_at TEXT,
			last_viewed_at TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS letters (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			box_id INTEGER NOT NULL REFERENCES boxes(id) ON DELETE CASCADE,
			position INTEGER NOT NULL,
			seal TEXT NOT NULL,
			label TEXT NOT NULL,
			title TEXT NOT NULL,
			unlock_at TEXT NOT NULL,
			signoff TEXT NOT NULL,
			blocks TEXT NOT NULL,
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		)`,
		`CREATE INDEX IF NOT EXISTS idx_letters_box ON letters(box_id, position, id)`,
		`CREATE TABLE IF NOT EXISTS letter_reads (
			box_id INTEGER NOT NULL REFERENCES boxes(id) ON DELETE CASCADE,
			letter_id INTEGER NOT NULL REFERENCES letters(id) ON DELETE CASCADE,
			read_at TEXT NOT NULL,
			PRIMARY KEY (box_id, letter_id)
		)`,
		`CREATE TABLE IF NOT EXISTS sessions (
			token_hash TEXT PRIMARY KEY,
			password_hash TEXT NOT NULL,
			expires_at TEXT NOT NULL
		)`,
	}
	for _, statement := range statements {
		if _, err := db.Exec(statement); err != nil {
			return err
		}
	}
	return nil
}
