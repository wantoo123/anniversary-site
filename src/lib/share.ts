export function isAdminPath(pathname = window.location.pathname): boolean {
  return pathname.replace(/\/+$/, '') === '/admin'
}

/** 读取当前地址栏 # 后面的分享口令 */
export function readHashToken(): string {
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw) return ''
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw.trim()
  }
}

/** 从用户输入的完整链接或纯口令里提取分享口令 */
export function tokenFromInput(input: string): string {
  let value = input.trim()
  if (!value) return ''
  if (value.includes('#')) {
    value = value.slice(value.lastIndexOf('#') + 1)
  }
  try {
    value = decodeURIComponent(value).trim()
  } catch {
    return ''
  }
  return /^[A-Za-z0-9_-]{4,64}$/.test(value) ? value : ''
}
