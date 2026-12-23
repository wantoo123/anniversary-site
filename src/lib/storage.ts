const PREFIX = 'giftbox.v1'

function scopedKey(giftId: string, name: string): string {
  return `${PREFIX}.${giftId}.${name}`
}

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 无痕模式或存储不可用时忽略：拆封记录丢了不影响看信
  }
}

export function loadOpened(giftId: string): string[] {
  const value = readJson(scopedKey(giftId, 'opened'))
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function saveOpened(giftId: string, ids: string[]): void {
  writeJson(scopedKey(giftId, 'opened'), ids)
}

export function loadVisited(giftId: string): boolean {
  return readJson(scopedKey(giftId, 'visited')) === true
}

export function markVisited(giftId: string): void {
  writeJson(scopedKey(giftId, 'visited'), true)
}
