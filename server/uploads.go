package server

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const maxUploadBytes = 10 << 20

var allowedImageExt = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
	"image/gif":  ".gif",
}

func saveUploadBytes(uploadsDir string, data []byte, ext string) (string, error) {
	sum := sha256.Sum256(data)
	name := hex.EncodeToString(sum[:]) + ext
	fullPath := filepath.Join(uploadsDir, name)
	if _, err := os.Stat(fullPath); err != nil {
		if !errors.Is(err, os.ErrNotExist) {
			return "", err
		}
		if err := os.WriteFile(fullPath, data, 0o644); err != nil {
			return "", err
		}
	}
	return "/uploads/" + name, nil
}

func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxUploadBytes+(1<<20))
	if err := r.ParseMultipartForm(maxUploadBytes); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "图片不能超过 10 MB")
			return
		}
		writeError(w, http.StatusBadRequest, "上传内容格式不正确")
		return
	}
	if r.MultipartForm != nil {
		defer r.MultipartForm.RemoveAll()
	}

	file, _, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "请选择要上传的图片")
		return
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxUploadBytes+1))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	if len(data) == 0 {
		writeError(w, http.StatusBadRequest, "图片文件是空的")
		return
	}
	if len(data) > maxUploadBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "图片不能超过 10 MB")
		return
	}

	mimeType := http.DetectContentType(data)
	if mimeType == "application/octet-stream" && len(data) >= 12 &&
		string(data[0:4]) == "RIFF" && string(data[8:12]) == "WEBP" {
		mimeType = "image/webp"
	}
	ext, ok := allowedImageExt[mimeType]
	if !ok {
		writeError(w, http.StatusBadRequest, "只支持 JPG、PNG、WebP 或 GIF 图片")
		return
	}
	if ext != ".webp" {
		config, _, err := image.DecodeConfig(bytes.NewReader(data))
		if err != nil || config.Width <= 0 || config.Height <= 0 {
			writeError(w, http.StatusBadRequest, "图片文件已损坏，无法读取")
			return
		}
		if config.Width > 12000 || config.Height > 12000 {
			writeError(w, http.StatusBadRequest, "图片尺寸太大了（最大 12000 × 12000）")
			return
		}
	}

	url, err := saveUploadBytes(s.uploadsDir, data, ext)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"url": url})
}

func (s *Server) handleUploadFile(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if strings.ContainsAny(name, `/\`) || !uploadPattern.MatchString("/uploads/"+name) {
		http.NotFound(w, r)
		return
	}
	fullPath := filepath.Join(s.uploadsDir, name)
	info, err := os.Stat(fullPath)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	file, err := os.Open(fullPath)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer file.Close()

	w.Header().Set("Content-Type", staticContentType(name))
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, name, info.ModTime(), file)
}
