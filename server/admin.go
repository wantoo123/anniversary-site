package server

import (
	"database/sql"
	"errors"
	"net/http"
)

func (s *Server) handleListBoxes(w http.ResponseWriter, r *http.Request) {
	boxes, err := listBoxes(s.db)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"boxes": boxes})
}

func (s *Server) handleCreateBox(w http.ResponseWriter, r *http.Request) {
	var input BoxInput
	if err := decodeJSON(w, r, &input); err != nil {
		s.fail(w, r, err)
		return
	}
	if err := normalizeBoxInput(&input); err != nil {
		s.fail(w, r, err)
		return
	}
	boxID, _, err := insertBox(s.db, input, nowRFC3339())
	if err != nil {
		s.fail(w, r, err)
		return
	}
	box, err := getBoxByID(s.db, boxID)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, box)
}

func (s *Server) handleGetBox(w http.ResponseWriter, r *http.Request) {
	boxID, err := pathID(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	box, err := getBoxByID(s.db, boxID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或已被删除")
			return
		}
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, box)
}

func (s *Server) handleUpdateBox(w http.ResponseWriter, r *http.Request) {
	boxID, err := pathID(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	var input BoxInput
	if err := decodeJSON(w, r, &input); err != nil {
		s.fail(w, r, err)
		return
	}
	if err := normalizeBoxInput(&input); err != nil {
		s.fail(w, r, err)
		return
	}
	if err := updateBox(s.db, boxID, input, nowRFC3339()); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或已被删除")
			return
		}
		s.fail(w, r, err)
		return
	}
	box, err := getBoxByID(s.db, boxID)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, box)
}

func (s *Server) handleDeleteBox(w http.ResponseWriter, r *http.Request) {
	boxID, err := pathID(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	if err := deleteBox(s.db, boxID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或已被删除")
			return
		}
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (s *Server) handleRotateShare(w http.ResponseWriter, r *http.Request) {
	boxID, err := pathID(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	if err := rotateShareToken(s.db, boxID, nowRFC3339()); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或已被删除")
			return
		}
		s.fail(w, r, err)
		return
	}
	box, err := getBoxByID(s.db, boxID)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, box)
}

func (s *Server) handleResetReads(w http.ResponseWriter, r *http.Request) {
	boxID, err := pathID(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	if err := resetReads(s.db, boxID, nowRFC3339()); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "礼物盒不存在或已被删除")
			return
		}
		s.fail(w, r, err)
		return
	}
	box, err := getBoxByID(s.db, boxID)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, box)
}
