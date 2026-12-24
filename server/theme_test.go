package server

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestThemeSettings(t *testing.T) {
	_, ts, client := newTestServer(t, false, nil)
	base := ts.URL

	var setting ThemeSetting
	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/theme", nil, &setting); resp.StatusCode != http.StatusOK || setting.Theme != ThemeDiffuse {
		t.Fatalf("default public theme = %q (status %d), want %q", setting.Theme, resp.StatusCode, ThemeDiffuse)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/settings", nil, nil); resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauthenticated settings status = %d, want 401", resp.StatusCode)
	}
	if resp := login(t, client, base, testPassword); resp.StatusCode != http.StatusOK {
		t.Fatalf("login status = %d, want 200", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/admin/settings", nil, &setting); resp.StatusCode != http.StatusOK || setting.Theme != ThemeDiffuse {
		t.Fatalf("default admin settings = %q (status %d), want %q", setting.Theme, resp.StatusCode, ThemeDiffuse)
	}

	if resp := doJSON(t, client, http.MethodPut, base+"/api/admin/settings", map[string]string{"theme": "neon"}, nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("invalid theme status = %d, want 400", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPut, base+"/api/admin/settings", map[string]string{"theme": ThemeLacquer}, &setting); resp.StatusCode != http.StatusOK || setting.Theme != ThemeLacquer {
		t.Fatalf("update theme = %q (status %d), want %q", setting.Theme, resp.StatusCode, ThemeLacquer)
	}
	if resp := doJSON(t, client, http.MethodGet, base+"/api/public/theme", nil, &setting); resp.StatusCode != http.StatusOK || setting.Theme != ThemeLacquer {
		t.Fatalf("public theme after update = %q (status %d), want %q", setting.Theme, resp.StatusCode, ThemeLacquer)
	}

	resp, err := http.Get(base + "/")
	if err != nil {
		t.Fatalf("get index: %v", err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK || !strings.Contains(string(body), `data-theme="lacquer"`) {
		t.Fatalf("index should embed theme attribute, status=%d body=%s", resp.StatusCode, string(body))
	}

	if resp := login(t, client, base, testPassword); resp.StatusCode != http.StatusOK {
		t.Fatalf("re-login status = %d, want 200", resp.StatusCode)
	}
	if resp := doJSON(t, client, http.MethodPut, base+"/api/admin/settings", map[string]string{"theme": ThemeDiffuse}, &setting); resp.StatusCode != http.StatusOK || setting.Theme != ThemeDiffuse {
		t.Fatalf("reset theme = %q (status %d), want %q", setting.Theme, resp.StatusCode, ThemeDiffuse)
	}
}
