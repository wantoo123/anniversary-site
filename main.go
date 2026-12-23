package main

import (
	"context"
	"embed"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"sealbox/server"
)

//go:embed all:dist
var webAssets embed.FS

//go:embed content/photos/*.jpg
var seedPhotos embed.FS

func main() {
	cfg := server.ConfigFromEnv()

	webFS, err := fs.Sub(webAssets, "dist")
	if err != nil {
		log.Fatalf("load embedded frontend: %v", err)
	}
	app, err := server.New(cfg, webFS, seedPhotos)
	if err != nil {
		log.Fatalf("start server: %v", err)
	}
	defer app.Close()

	if cfg.AdminPassword == "sealbox-admin" {
		log.Printf("警告：正在使用默认管理密码，请设置环境变量 ADMIN_PASSWORD")
	}

	httpServer := &http.Server{
		Addr:              cfg.Addr,
		Handler:           app.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	displayAddr := cfg.Addr
	if len(displayAddr) > 0 && displayAddr[0] == ':' {
		displayAddr = "http://localhost" + displayAddr
	}
	log.Printf("封信匣已启动：%s（管理台 %s/admin，数据目录 %s）", displayAddr, displayAddr, cfg.DataDir)

	go func() {
		signals := make(chan os.Signal, 1)
		signal.Notify(signals, os.Interrupt, syscall.SIGTERM)
		<-signals
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := httpServer.Shutdown(ctx); err != nil {
			log.Printf("shutdown: %v", err)
		}
	}()

	if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("listen: %v", err)
	}
}
