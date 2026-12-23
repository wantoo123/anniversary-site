package server

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"io/fs"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

const testPassword = "test-password"

func newTestServer(t *testing.T, seed bool, seedPhotos fs.FS) (*Server, *httptest.Server, *http.Client) {
	t.Helper()
	cfg := DefaultConfig()
	cfg.DataDir = t.TempDir()
	cfg.AdminPassword = testPassword
	cfg.SeedDemo = seed
	cfg.Addr = ":0"

	web := fstest.MapFS{
		"index.html":    &fstest.MapFile{Data: []byte("<!doctype html><html><body><div id=\"root\"></div></body></html>")},
		"assets/app.js": &fstest.MapFile{Data: []byte("console.log('sealbox')")},
	}
	app, err := New(cfg, web, seedPhotos)
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	ts := httptest.NewServer(app.Handler())
	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatalf("cookiejar: %v", err)
	}
	client := &http.Client{Jar: jar}
	t.Cleanup(func() {
		ts.Close()
		app.Close()
	})
	return app, ts, client
}

func doJSON(t *testing.T, client *http.Client, method, url string, payload any, out any) *http.Response {
	t.Helper()
	var body io.Reader
	if payload != nil {
		data, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal request: %v", err)
		}
		body = bytes.NewReader(data)
	}
	req, err := http.NewRequest(method, url, body)
	if err != nil {
		t.Fatalf("new request: %v", err)
	}
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := client.Do(req)
	if err != nil {
		t.Fatalf("%s %s: %v", method, url, err)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatalf("read response: %v", err)
	}
	if out != nil && len(raw) > 0 {
		if err := json.Unmarshal(raw, out); err != nil {
			t.Fatalf("decode response %s %s (%d): %v\n%s", method, url, resp.StatusCode, err, string(raw))
		}
	}
	return resp
}

func testBoxInput() BoxInput {
	return BoxInput{
		Recipient: "小满",
		Sender:    "阿澈",
		SealedAt:  "2026-12-20",
		Cover: Cover{
			Kicker:   "给小满的礼物盒",
			Title:    "见字如面",
			Lead:     "几封写给你的信，慢慢拆。",
			CTA:      "按下信封上的火漆",
			SealMark: "启",
		},
		Box:     BoxInfo{Title: "匣中两封", Note: "一封现在拆，一封以后拆。"},
		Closing: Closing{Title: "拆完了", Text: "信纸会旧，字还在。"},
		Letters: []LetterInput{
			{
				Seal:  "壹",
				Label: "第一封",
				Title: "现在能拆",
				Blocks: []Block{
					{Type: "text", Text: "第一封信的正文。"},
					{Type: "quote", Text: "引语", Cite: "出处"},
					{Type: "song", Title: "美好事物", Artist: "房东的猫", URL: "https://example.com/song"},
				},
			},
			{
				Seal:     "贰",
				Label:    "第二封",
				Title:    "以后拆",
				UnlockAt: "2999-01-01",
				Signoff:  "未来的阿澈",
				Blocks: []Block{
					{Type: "text", Text: "这封信还不能被看到。"},
				},
			},
		},
	}
}

func login(t *testing.T, client *http.Client, baseURL, password string) *http.Response {
	t.Helper()
	return doJSON(t, client, http.MethodPost, baseURL+"/api/admin/login", map[string]string{"password": password}, nil)
}

func TestAuthFlow(t *testing.T) {
	_, ts, client := newTestServer(t, false, nil)
	base := ts.URL

	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/boxes", nil, nil); resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauthenticated list status = %d, want 401", resp.StatusCode)
	}
	if resp := login(t, client, base, "wrong"); resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("wrong password status = %d, want 401", resp.StatusCode)
	}
	if resp := login(t, client, base, testPassword); resp.StatusCode != http.StatusOK {
		t.Fatalf("login status = %d, want 200", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/me", nil, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("me status = %d, want 200", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/boxes", nil, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("authenticated list status = %d, want 200", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPost, base+"/api/admin/logout", nil, nil); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("logout status = %d, want 204", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/me", nil, nil); resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("me after logout status = %d, want 401", resp.StatusCode)
	}
}

func TestBoxLifecycleAndReadState(t *testing.T) {
	_, ts, client := newTestServer(t, false, nil)
	base := ts.URL
	login(t, client, base, testPassword)

	var created AdminBox
	resp := doJSON(t, client, http.MethodPost, base+"/api/admin/boxes", testBoxInput(), &created)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("create status = %d, want 201", resp.StatusCode)
	}
	if created.ID <= 0 || len(created.ShareToken) != 12 || len(created.Letters) != 2 {
		t.Fatalf("unexpected created box: %+v", created)
	}
	firstID := created.Letters[0].ID
	secondID := created.Letters[1].ID

	var public PublicBox
	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/boxes/"+created.ShareToken, nil, &public); resp.StatusCode != http.StatusOK {
		t.Fatalf("public get status = %d", resp.StatusCode)
	}
	if len(public.Letters) != 2 || public.Visited || len(public.OpenedIDs) != 0 {
		t.Fatalf("unexpected initial public box: %+v", public)
	}
	if public.Letters[0].Locked || len(public.Letters[0].Blocks) != 3 {
		t.Fatalf("first letter should be unlocked with blocks: %+v", public.Letters[0])
	}
	if !public.Letters[1].Locked || len(public.Letters[1].Blocks) != 0 {
		t.Fatalf("second letter should be locked without blocks: %+v", public.Letters[1])
	}

	if resp := doJSON(t, client, http.MethodPost, base+"/api/public/boxes/"+created.ShareToken+"/visit", nil, nil); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("visit status = %d", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPost, base+"/api/public/boxes/"+created.ShareToken+"/letters/"+itoa64(firstID)+"/read", nil, nil); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("mark read status = %d", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPost, base+"/api/public/boxes/"+created.ShareToken+"/letters/"+itoa64(firstID)+"/read", nil, nil); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("repeat mark read status = %d", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPost, base+"/api/public/boxes/"+created.ShareToken+"/letters/"+itoa64(secondID)+"/read", nil, nil); resp.StatusCode != http.StatusConflict {
		t.Fatalf("locked mark read status = %d, want 409", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPost, base+"/api/public/boxes/not-a-real-token/letters/"+itoa64(firstID)+"/read", nil, nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("unknown token mark read status = %d, want 404", resp.StatusCode)
	}

	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/boxes/"+created.ShareToken, nil, &public); resp.StatusCode != http.StatusOK {
		t.Fatalf("public get after read status = %d", resp.StatusCode)
	}
	if !public.Visited || len(public.OpenedIDs) != 1 || public.OpenedIDs[0] != firstID {
		t.Fatalf("unexpected progress: visited=%v opened=%v", public.Visited, public.OpenedIDs)
	}

	var adminBox AdminBox
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/boxes/"+itoa64(created.ID), nil, &adminBox); resp.StatusCode != http.StatusOK {
		t.Fatalf("admin get status = %d", resp.StatusCode)
	}
	if adminBox.Letters[0].ReadAt == nil || adminBox.Letters[1].ReadAt != nil {
		t.Fatalf("unexpected readAts: %+v", adminBox.Letters)
	}
	if adminBox.FirstViewedAt == nil || adminBox.LastViewedAt == nil {
		t.Fatal("expected firstViewedAt and lastViewedAt to be set")
	}

	var list struct {
		Boxes []BoxSummary `json:"boxes"`
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/boxes", nil, &list); resp.StatusCode != http.StatusOK {
		t.Fatalf("list status = %d", resp.StatusCode)
	}
	if len(list.Boxes) != 1 || list.Boxes[0].LetterCount != 2 || list.Boxes[0].ReadCount != 1 {
		t.Fatalf("unexpected summaries: %+v", list.Boxes)
	}

	// 更新：保留第一封 id 并修改标题，删除第二封，新增第三封并放到最前面。
	update := testBoxInput()
	update.Recipient = "小满（改）"
	update.Letters = []LetterInput{
		{
			Seal:  "叁",
			Label: "新的一封",
			Title: "新写的",
			Blocks: []Block{
				{Type: "text", Text: "新正文"},
			},
		},
		{
			ID:    firstID,
			Seal:  "壹",
			Label: "第一封",
			Title: "现在能拆（改）",
			Blocks: []Block{
				{Type: "text", Text: "改过的正文"},
			},
		},
	}
	var updated AdminBox
	if resp := doJSON(t, client, http.MethodPut, base+"/api/admin/boxes/"+itoa64(created.ID), update, &updated); resp.StatusCode != http.StatusOK {
		t.Fatalf("update status = %d", resp.StatusCode)
	}
	if updated.Recipient != "小满（改）" || len(updated.Letters) != 2 {
		t.Fatalf("unexpected updated box: %+v", updated)
	}
	if updated.Letters[0].ID == secondID || updated.Letters[1].ID != firstID {
		t.Fatalf("unexpected letter ids after update: %d, %d", updated.Letters[0].ID, updated.Letters[1].ID)
	}
	if updated.Letters[1].ReadAt == nil {
		t.Fatal("existing read state should survive update")
	}
	if len(updated.Letters[1].Blocks) != 1 || updated.Letters[1].Blocks[0].Text != "改过的正文" {
		t.Fatalf("unexpected updated blocks: %+v", updated.Letters[1].Blocks)
	}

	var rotated AdminBox
	if resp := doJSON(t, client, http.MethodPost, base+"/api/admin/boxes/"+itoa64(created.ID)+"/rotate-share", nil, &rotated); resp.StatusCode != http.StatusOK {
		t.Fatalf("rotate status = %d", resp.StatusCode)
	}
	if rotated.ShareToken == created.ShareToken {
		t.Fatal("rotate should change share token")
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/boxes/"+created.ShareToken, nil, nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("old share token status = %d, want 404", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/boxes/"+rotated.ShareToken, nil, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("new share token status = %d, want 200", resp.StatusCode)
	}

	var reset AdminBox
	if resp := doJSON(t, client, http.MethodPost, base+"/api/admin/boxes/"+itoa64(created.ID)+"/reset-reads", nil, &reset); resp.StatusCode != http.StatusOK {
		t.Fatalf("reset reads status = %d", resp.StatusCode)
	}
	if reset.FirstViewedAt != nil || reset.VisitedAt != nil || reset.LastViewedAt != nil {
		t.Fatalf("expected cleared view state: %+v", reset)
	}
	for _, letter := range reset.Letters {
		if letter.ReadAt != nil {
			t.Fatalf("expected cleared read state: %+v", letter)
		}
	}

	if resp := doJSON(t, client, http.MethodDelete, base+"/api/admin/boxes/"+itoa64(created.ID), nil, nil); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("delete status = %d", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/boxes/"+rotated.ShareToken, nil, nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("deleted box public status = %d, want 404", resp.StatusCode)
	}
}

func itoa64(value int64) string {
	data, _ := json.Marshal(value)
	return string(data)
}

func TestValidationErrors(t *testing.T) {
	_, ts, client := newTestServer(t, false, nil)
	login(t, client, ts.URL, testPassword)

	bad := testBoxInput()
	bad.Recipient = " "
	resp := doJSON(t, client, http.MethodPost, ts.URL+"/api/admin/boxes", bad, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("empty recipient status = %d, want 400", resp.StatusCode)
	}

	bad = testBoxInput()
	bad.Letters[0].Blocks = []Block{{Type: "song", Title: "歌", URL: "javascript:alert(1)"}}
	resp = doJSON(t, client, http.MethodPost, ts.URL+"/api/admin/boxes", bad, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("javascript song url status = %d, want 400", resp.StatusCode)
	}

	bad = testBoxInput()
	bad.Letters[0].Blocks = []Block{{Type: "photo", Src: "javascript:alert(1)"}}
	resp = doJSON(t, client, http.MethodPost, ts.URL+"/api/admin/boxes", bad, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("javascript photo src status = %d, want 400", resp.StatusCode)
	}

	bad = testBoxInput()
	bad.Letters[0].Blocks = []Block{{Type: "text", Text: "ok"}}
	bad.Letters[0].UnlockAt = "2026-13-45"
	resp = doJSON(t, client, http.MethodPost, ts.URL+"/api/admin/boxes", bad, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("invalid unlockAt status = %d, want 400", resp.StatusCode)
	}
}

func TestUploadAndStaticServing(t *testing.T) {
	_, ts, client := newTestServer(t, false, nil)
	login(t, client, ts.URL, testPassword)

	img := image.NewRGBA(image.Rect(0, 0, 3, 2))
	img.Set(0, 0, color.RGBA{R: 180, G: 60, B: 40, A: 255})
	var pngData bytes.Buffer
	if err := png.Encode(&pngData, img); err != nil {
		t.Fatalf("encode png: %v", err)
	}

	upload := func(data []byte, filename string, withAuth bool) *http.Response {
		t.Helper()
		var body bytes.Buffer
		writer := multipart.NewWriter(&body)
		part, err := writer.CreateFormFile("file", filename)
		if err != nil {
			t.Fatalf("create form file: %v", err)
		}
		if _, err := part.Write(data); err != nil {
			t.Fatalf("write form file: %v", err)
		}
		writer.Close()
		req, err := http.NewRequest(http.MethodPost, ts.URL+"/api/admin/uploads", &body)
		if err != nil {
			t.Fatalf("new upload request: %v", err)
		}
		req.Header.Set("Content-Type", writer.FormDataContentType())
		if !withAuth {
			noAuthClient := &http.Client{}
			resp, err := noAuthClient.Do(req)
			if err != nil {
				t.Fatalf("upload: %v", err)
			}
			return resp
		}
		resp, err := client.Do(req)
		if err != nil {
			t.Fatalf("upload: %v", err)
		}
		return resp
	}

	if resp := upload(pngData.Bytes(), "tiny.png", false); resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauthenticated upload status = %d, want 401", resp.StatusCode)
		resp.Body.Close()
	}

	resp := upload(pngData.Bytes(), "tiny.png", true)
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusCreated {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("upload status = %d: %s", resp.StatusCode, string(body))
	}
	var uploaded struct {
		URL string `json:"url"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&uploaded); err != nil {
		t.Fatalf("decode upload response: %v", err)
	}
	if !uploadPattern.MatchString(uploaded.URL) || !strings.HasSuffix(uploaded.URL, ".png") {
		t.Fatalf("unexpected upload url: %q", uploaded.URL)
	}

	fileResp, err := http.Get(ts.URL + uploaded.URL)
	if err != nil {
		t.Fatalf("get uploaded file: %v", err)
	}
	fileBody, _ := io.ReadAll(fileResp.Body)
	fileResp.Body.Close()
	if fileResp.StatusCode != http.StatusOK || !bytes.Equal(fileBody, pngData.Bytes()) {
		t.Fatalf("uploaded file roundtrip failed: status=%d", fileResp.StatusCode)
	}
	if ct := fileResp.Header.Get("Content-Type"); ct != "image/png" {
		t.Fatalf("uploaded content type = %q", ct)
	}

	badResp := upload([]byte("not an image at all"), "note.txt", true)
	badResp.Body.Close()
	if badResp.StatusCode != http.StatusBadRequest {
		t.Fatalf("non-image upload status = %d, want 400", badResp.StatusCode)
	}

	indexResp, err := http.Get(ts.URL + "/admin")
	if err != nil {
		t.Fatalf("get /admin: %v", err)
	}
	indexBody, _ := io.ReadAll(indexResp.Body)
	indexResp.Body.Close()
	if indexResp.StatusCode != http.StatusOK || !strings.Contains(string(indexBody), "root") {
		t.Fatalf("/admin should serve index.html, status=%d", indexResp.StatusCode)
	}

	assetResp, err := http.Get(ts.URL + "/assets/app.js")
	if err != nil {
		t.Fatalf("get asset: %v", err)
	}
	assetResp.Body.Close()
	if assetResp.StatusCode != http.StatusOK || !strings.Contains(assetResp.Header.Get("Content-Type"), "javascript") {
		t.Fatalf("asset serving failed: status=%d type=%s", assetResp.StatusCode, assetResp.Header.Get("Content-Type"))
	}
	if cache := assetResp.Header.Get("Cache-Control"); !strings.Contains(cache, "immutable") {
		t.Fatalf("asset cache-control = %q", cache)
	}

	apiResp, err := http.Get(ts.URL + "/api/nope")
	if err != nil {
		t.Fatalf("get unknown api: %v", err)
	}
	apiResp.Body.Close()
	if apiResp.StatusCode != http.StatusNotFound {
		t.Fatalf("unknown api status = %d, want 404", apiResp.StatusCode)
	}
}

func TestSeedRunsOnlyOnce(t *testing.T) {
	photos := fstest.MapFS{}
	for _, name := range []string{
		"sparkler-hands.jpg",
		"bowl-hand.jpg",
		"tea-flowers.jpg",
		"sparkler-woman.jpg",
		"sunset-sea.jpg",
	} {
		photos["content/photos/"+name] = &fstest.MapFile{Data: []byte("fake-jpg-" + name)}
	}

	app, _, _ := newTestServer(t, true, photos)
	var count int
	if err := app.db.QueryRow(`SELECT COUNT(*) FROM boxes`).Scan(&count); err != nil {
		t.Fatalf("count boxes: %v", err)
	}
	if count != 1 {
		t.Fatalf("seeded box count = %d, want 1", count)
	}
	var letters int
	if err := app.db.QueryRow(`SELECT COUNT(*) FROM letters`).Scan(&letters); err != nil {
		t.Fatalf("count letters: %v", err)
	}
	if letters != 6 {
		t.Fatalf("seeded letters = %d, want 6", letters)
	}
	// 再次启动不应重复写入示例礼物盒。
	cfg := app.cfg
	cfg.SeedDemo = true
	second, err := New(cfg, fstest.MapFS{"index.html": &fstest.MapFile{Data: []byte("ok")}}, photos)
	if err != nil {
		t.Fatalf("second New: %v", err)
	}
	defer second.Close()
	if err := second.db.QueryRow(`SELECT COUNT(*) FROM boxes`).Scan(&count); err != nil {
		t.Fatalf("count boxes after restart: %v", err)
	}
	if count != 1 {
		t.Fatalf("box count after restart = %d, want 1", count)
	}
}
