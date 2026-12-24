export type SiteTheme = 'diffuse' | 'lacquer'

export const DEFAULT_THEME: SiteTheme = 'diffuse'

const STORAGE_KEY = 'sealbox-theme'

const THEME_COLORS: Record<SiteTheme, string> = {
  diffuse: '#f3eef6',
  lacquer: '#1a0c0f',
}

export function normalizeTheme(value: unknown): SiteTheme {
  return value === 'lacquer' ? 'lacquer' : 'diffuse'
}

export function applyTheme(theme: SiteTheme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme === 'lacquer' ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLORS[theme])
}

export function cacheTheme(theme: SiteTheme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // 隐身模式或存储受限时忽略，仅影响下次打开的首屏预设。
  }
}

export function readCachedTheme(): SiteTheme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'diffuse' || value === 'lacquer' ? value : null
  } catch {
    return null
  }
}

export function initialTheme(): SiteTheme {
  const attributed = document.documentElement.dataset.theme
  if (attributed === 'diffuse' || attributed === 'lacquer') return attributed
  return readCachedTheme() ?? DEFAULT_THEME
}
