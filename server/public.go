package server

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
)

func toPublicBox(box AdminBox, today string) PublicBox {
	public := PublicBox{
		Recipient: box.Recipient,
		Sender:    box.Sender,
		SealedAt:  box.SealedAt,
		Cover:     box.Cover,
		Box:       box.Box,
		Closing:   box.Closing,
		Letters:   make([]PublicLetter, 0, len(box.Letters)),
		OpenedIDs: []int64{},
		Visited:   box.VisitedAt != nil,
	}
	for _, letter := range box.Letters {
		locked := letter.UnlockAt != "" && letter.UnlockAt > today
		blocks := letter.Blocks
		if locked {
			// 未到启封日的正文不离开服务器，前端也拿不到信纸内容。
			blocks = []Block{}
		}
		public.Letters = append(public.Letters, PublicLetter{
			ID:       letter.ID,
			Seal:     letter.Seal,
			Label:    letter.Label,
			Title:    letter.Title,
			UnlockAt: letter.UnlockAt,
			Signoff:  letter.Signoff,
			Locked:   locked,
			Blocks:   blocks,
		})
		if letter.ReadAt != nil {
			public.OpenedIDs = append(public.OpenedIDs, letter.ID)
		}
	}
	return public
}

func (s *Server) handlePublicBox(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(r.PathValue("token"))
	if token == "" {
		writeError(w, http.StatusNotFound, "礼物盒不存在或分享链接已失效")
		return
	}
	box, err := getBoxByToken(s.db, token)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或分享链接已失效")
			return
		}
		s.fail(w, r, err)
		return
	}

	now := nowRFC3339()
	if err := touchBoxViewed(s.db, box.ID, now); err != nil {
		s.logger.Printf("touch box %d viewed: %v", box.ID, err)
	}
	writeJSON(w, http.StatusOK, toPublicBox(box, s.today()))
}

func (s *Server) handleMarkVisited(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(r.PathValue("token"))
	if token == "" {
		writeError(w, http.StatusNotFound, "礼物盒不存在或分享链接已失效")
		return
	}
	if err := markBoxVisited(s.db, token, nowRFC3339()); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或分享链接已失效")
			return
		}
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (s *Server) handleMarkLetterRead(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(r.PathValue("token"))
	letterID, err := pathID(r, "letterID")
	if token == "" || err != nil {
		writeError(w, http.StatusNotFound, "没有找到这封信")
		return
	}
	if err := markLetterRead(s.db, token, letterID, s.today(), nowRFC3339()); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "没有找到这封信")
			return
		}
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}
