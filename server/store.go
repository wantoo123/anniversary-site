package server

import (
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

const tokenAlphabet = "23456789abcdefghjkmnpqrstuvwxyz"

func generateToken(length int) (string, error) {
	out := make([]byte, 0, length)
	buf := make([]byte, length*2)
	limit := 256 - (256 % len(tokenAlphabet))
	for len(out) < length {
		if _, err := rand.Read(buf); err != nil {
			return "", err
		}
		for _, b := range buf {
			if int(b) >= limit {
				continue
			}
			out = append(out, tokenAlphabet[int(b)%len(tokenAlphabet)])
			if len(out) == length {
				break
			}
		}
	}
	return string(out), nil
}

func generateUniqueToken(tx *sql.Tx) (string, error) {
	for attempt := 0; attempt < 12; attempt++ {
		token, err := generateToken(12)
		if err != nil {
			return "", err
		}
		var exists int
		if err := tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM boxes WHERE share_token = ?)`, token).Scan(&exists); err != nil {
			return "", err
		}
		if exists == 0 {
			return token, nil
		}
	}
	return "", errors.New("无法生成唯一的分享口令")
}

func marshalBlocks(blocks []Block) (string, error) {
	if blocks == nil {
		blocks = []Block{}
	}
	data, err := json.Marshal(blocks)
	if err != nil {
		return "", err
	}
	return string(data), nil
}

func unmarshalBlocks(raw string) ([]Block, error) {
	blocks := []Block{}
	if strings.TrimSpace(raw) == "" {
		return blocks, nil
	}
	if err := json.Unmarshal([]byte(raw), &blocks); err != nil {
		return nil, err
	}
	if blocks == nil {
		blocks = []Block{}
	}
	return blocks, nil
}

type rowScanner interface {
	Scan(dest ...any) error
}

const boxColumns = `id, share_token, recipient, sender, sealed_at,
	cover_kicker, cover_title, cover_lead, cover_cta, cover_seal_mark,
	box_title, box_note, closing_title, closing_text,
	visited_at, first_viewed_at, last_viewed_at, created_at, updated_at`

func scanBox(scanner rowScanner) (AdminBox, error) {
	var box AdminBox
	var visitedAt, firstViewedAt, lastViewedAt sql.NullString
	err := scanner.Scan(
		&box.ID, &box.ShareToken, &box.Recipient, &box.Sender, &box.SealedAt,
		&box.Cover.Kicker, &box.Cover.Title, &box.Cover.Lead, &box.Cover.CTA, &box.Cover.SealMark,
		&box.Box.Title, &box.Box.Note, &box.Closing.Title, &box.Closing.Text,
		&visitedAt, &firstViewedAt, &lastViewedAt, &box.CreatedAt, &box.UpdatedAt,
	)
	if err != nil {
		return box, err
	}
	box.VisitedAt = nullableString(visitedAt)
	box.FirstViewedAt = nullableString(firstViewedAt)
	box.LastViewedAt = nullableString(lastViewedAt)
	box.Letters = []AdminLetter{}
	return box, nil
}

func nullableString(value sql.NullString) *string {
	if !value.Valid {
		return nil
	}
	text := value.String
	return &text
}

func loadLetters(db *sql.DB, boxID int64) ([]AdminLetter, error) {
	rows, err := db.Query(`
		SELECT l.id, l.seal, l.label, l.title, l.unlock_at, l.signoff, l.blocks, r.read_at
		FROM letters l
		LEFT JOIN letter_reads r ON r.box_id = l.box_id AND r.letter_id = l.id
		WHERE l.box_id = ?
		ORDER BY l.position ASC, l.id ASC
	`, boxID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	letters := []AdminLetter{}
	for rows.Next() {
		var letter AdminLetter
		var blocksJSON string
		var readAt sql.NullString
		if err := rows.Scan(&letter.ID, &letter.Seal, &letter.Label, &letter.Title, &letter.UnlockAt, &letter.Signoff, &blocksJSON, &readAt); err != nil {
			return nil, err
		}
		blocks, err := unmarshalBlocks(blocksJSON)
		if err != nil {
			return nil, fmt.Errorf("decode blocks for letter %d: %w", letter.ID, err)
		}
		letter.Blocks = blocks
		letter.ReadAt = nullableString(readAt)
		letters = append(letters, letter)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return letters, nil
}

func loadBoxByColumn(db *sql.DB, column string, value any) (AdminBox, error) {
	row := db.QueryRow(`SELECT `+boxColumns+` FROM boxes WHERE `+column+` = ?`, value)
	box, err := scanBox(row)
	if err != nil {
		return AdminBox{}, err
	}
	letters, err := loadLetters(db, box.ID)
	if err != nil {
		return AdminBox{}, err
	}
	box.Letters = letters
	return box, nil
}

func getBoxByID(db *sql.DB, id int64) (AdminBox, error) {
	return loadBoxByColumn(db, "id", id)
}

func getBoxByToken(db *sql.DB, token string) (AdminBox, error) {
	return loadBoxByColumn(db, "share_token", token)
}

func listBoxes(db *sql.DB) ([]BoxSummary, error) {
	rows, err := db.Query(`
		SELECT b.id, b.share_token, b.recipient, b.sender, b.cover_title, b.cover_kicker,
			b.cover_seal_mark, b.sealed_at,
			(SELECT COUNT(*) FROM letters l WHERE l.box_id = b.id) AS letter_count,
			(SELECT COUNT(*) FROM letter_reads r WHERE r.box_id = b.id) AS read_count,
			b.visited_at, b.first_viewed_at, b.last_viewed_at, b.created_at, b.updated_at
		FROM boxes b
		ORDER BY b.updated_at DESC, b.id DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	boxes := []BoxSummary{}
	for rows.Next() {
		var item BoxSummary
		var visitedAt, firstViewedAt, lastViewedAt sql.NullString
		if err := rows.Scan(
			&item.ID, &item.ShareToken, &item.Recipient, &item.Sender, &item.Title, &item.Kicker,
			&item.SealMark, &item.SealedAt, &item.LetterCount, &item.ReadCount,
			&visitedAt, &firstViewedAt, &lastViewedAt, &item.CreatedAt, &item.UpdatedAt,
		); err != nil {
			return nil, err
		}
		item.VisitedAt = nullableString(visitedAt)
		item.FirstViewedAt = nullableString(firstViewedAt)
		item.LastViewedAt = nullableString(lastViewedAt)
		boxes = append(boxes, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return boxes, nil
}

func insertBox(db *sql.DB, input BoxInput, now string) (int64, string, error) {
	tx, err := db.Begin()
	if err != nil {
		return 0, "", err
	}
	defer tx.Rollback()

	token, err := generateUniqueToken(tx)
	if err != nil {
		return 0, "", err
	}

	result, err := tx.Exec(`
		INSERT INTO boxes (
			share_token, recipient, sender, sealed_at,
			cover_kicker, cover_title, cover_lead, cover_cta, cover_seal_mark,
			box_title, box_note, closing_title, closing_text,
			created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		token, input.Recipient, input.Sender, input.SealedAt,
		input.Cover.Kicker, input.Cover.Title, input.Cover.Lead, input.Cover.CTA, input.Cover.SealMark,
		input.Box.Title, input.Box.Note, input.Closing.Title, input.Closing.Text,
		now, now,
	)
	if err != nil {
		return 0, "", err
	}
	boxID, err := result.LastInsertId()
	if err != nil {
		return 0, "", err
	}

	for position, letter := range input.Letters {
		blocks, err := marshalBlocks(letter.Blocks)
		if err != nil {
			return 0, "", err
		}
		if _, err := tx.Exec(`
			INSERT INTO letters (box_id, position, seal, label, title, unlock_at, signoff, blocks, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`, boxID, position, letter.Seal, letter.Label, letter.Title, letter.UnlockAt, letter.Signoff, blocks, now, now); err != nil {
			return 0, "", err
		}
	}

	if err := tx.Commit(); err != nil {
		return 0, "", err
	}
	return boxID, token, nil
}

func updateBox(db *sql.DB, id int64, input BoxInput, now string) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var exists int
	if err := tx.QueryRow(`SELECT 1 FROM boxes WHERE id = ?`, id).Scan(&exists); err != nil {
		return err
	}

	if _, err := tx.Exec(`
		UPDATE boxes SET
			recipient = ?, sender = ?, sealed_at = ?,
			cover_kicker = ?, cover_title = ?, cover_lead = ?, cover_cta = ?, cover_seal_mark = ?,
			box_title = ?, box_note = ?, closing_title = ?, closing_text = ?,
			updated_at = ?
		WHERE id = ?
	`,
		input.Recipient, input.Sender, input.SealedAt,
		input.Cover.Kicker, input.Cover.Title, input.Cover.Lead, input.Cover.CTA, input.Cover.SealMark,
		input.Box.Title, input.Box.Note, input.Closing.Title, input.Closing.Text,
		now, id,
	); err != nil {
		return err
	}

	rows, err := tx.Query(`SELECT id FROM letters WHERE box_id = ?`, id)
	if err != nil {
		return err
	}
	existing := map[int64]bool{}
	for rows.Next() {
		var letterID int64
		if err := rows.Scan(&letterID); err != nil {
			rows.Close()
			return err
		}
		existing[letterID] = true
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return err
	}
	rows.Close()

	seen := map[int64]bool{}
	for position, letter := range input.Letters {
		blocks, err := marshalBlocks(letter.Blocks)
		if err != nil {
			return err
		}
		if letter.ID == 0 {
			if _, err := tx.Exec(`
				INSERT INTO letters (box_id, position, seal, label, title, unlock_at, signoff, blocks, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			`, id, position, letter.Seal, letter.Label, letter.Title, letter.UnlockAt, letter.Signoff, blocks, now, now); err != nil {
				return err
			}
			continue
		}
		if !existing[letter.ID] || seen[letter.ID] {
			return apiError(400, "信件列表已发生变化，请刷新页面后重试")
		}
		seen[letter.ID] = true
		if _, err := tx.Exec(`
			UPDATE letters SET position = ?, seal = ?, label = ?, title = ?, unlock_at = ?, signoff = ?, blocks = ?, updated_at = ?
			WHERE id = ? AND box_id = ?
		`, position, letter.Seal, letter.Label, letter.Title, letter.UnlockAt, letter.Signoff, blocks, now, letter.ID, id); err != nil {
			return err
		}
	}

	for letterID := range existing {
		if seen[letterID] {
			continue
		}
		if _, err := tx.Exec(`DELETE FROM letters WHERE id = ? AND box_id = ?`, letterID, id); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func deleteBox(db *sql.DB, id int64) error {
	result, err := db.Exec(`DELETE FROM boxes WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return sql.ErrNoRows
	}
	return nil
}

func rotateShareToken(db *sql.DB, boxID int64, now string) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var exists int
	if err := tx.QueryRow(`SELECT 1 FROM boxes WHERE id = ?`, boxID).Scan(&exists); err != nil {
		return err
	}
	token, err := generateUniqueToken(tx)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`UPDATE boxes SET share_token = ?, updated_at = ? WHERE id = ?`, token, now, boxID); err != nil {
		return err
	}
	return tx.Commit()
}

func resetReads(db *sql.DB, boxID int64, now string) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	result, err := tx.Exec(`
		UPDATE boxes
		SET visited_at = NULL, first_viewed_at = NULL, last_viewed_at = NULL, updated_at = ?
		WHERE id = ?
	`, now, boxID)
	if err != nil {
		return err
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return sql.ErrNoRows
	}
	if _, err := tx.Exec(`DELETE FROM letter_reads WHERE box_id = ?`, boxID); err != nil {
		return err
	}
	return tx.Commit()
}

func touchBoxViewed(db *sql.DB, boxID int64, now string) error {
	_, err := db.Exec(`
		UPDATE boxes
		SET first_viewed_at = COALESCE(first_viewed_at, ?), last_viewed_at = ?
		WHERE id = ?
	`, now, now, boxID)
	return err
}

func markBoxVisited(db *sql.DB, token, now string) error {
	result, err := db.Exec(`
		UPDATE boxes
		SET visited_at = COALESCE(visited_at, ?), last_viewed_at = ?
		WHERE share_token = ?
	`, now, now, token)
	if err != nil {
		return err
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return sql.ErrNoRows
	}
	return nil
}

func markLetterRead(db *sql.DB, token string, letterID int64, today, now string) error {
	var boxID int64
	var unlockAt string
	err := db.QueryRow(`
		SELECT l.box_id, l.unlock_at
		FROM letters l
		JOIN boxes b ON b.id = l.box_id
		WHERE b.share_token = ? AND l.id = ?
	`, token, letterID).Scan(&boxID, &unlockAt)
	if err != nil {
		return err
	}
	if unlockAt != "" && unlockAt > today {
		return apiError(409, "这封信还没到启封日期")
	}
	_, err = db.Exec(`
		INSERT OR IGNORE INTO letter_reads (box_id, letter_id, read_at)
		VALUES (?, ?, ?)
	`, boxID, letterID, now)
	return err
}
