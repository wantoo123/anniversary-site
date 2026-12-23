export type GiftTextBlock = {
  type: 'text'
  text: string
}

export type GiftQuoteBlock = {
  type: 'quote'
  text: string
  cite?: string
}

export type GiftPhotoBlock = {
  type: 'photo'
  src: string
  alt: string
  caption?: string
  /** 照片倾斜角度（deg），默认 -1.2 */
  tilt?: number
  /** 照片裁切比例，默认 4 / 3 */
  aspect?: string
}

export type GiftSongBlock = {
  type: 'song'
  title: string
  artist: string
  note?: string
  /** 可选，填写后出现「去听这首」链接 */
  url?: string
}

export type GiftBlock = GiftTextBlock | GiftQuoteBlock | GiftPhotoBlock | GiftSongBlock

export type GiftLetter = {
  id: number
  /** 火漆印上的字，建议 1 个字，如 壹 */
  seal: string
  /** 信封和信纸上的编号，不填时显示「第 seal 封」 */
  label: string
  title: string
  /** 启封日期 YYYY-MM-DD（含当天，本地时间）。空字符串表示现在就能拆 */
  unlockAt: string
  /** 落款，空字符串时用 gift.sender */
  signoff: string
  /** 公开接口按服务器日期计算出的锁定状态；管理端数据没有这个字段 */
  locked?: boolean
  blocks: GiftBlock[]
}

export type GiftCover = {
  kicker: string
  title: string
  lead: string
  cta: string
  /** 封面火漆印上的字 */
  sealMark: string
}

export type GiftBoxInfo = {
  title: string
  note: string
}

export type GiftClosing = {
  title: string
  text: string
}

export type Gift = {
  recipient: string
  sender: string
  /** 封匣日期 YYYY-MM-DD */
  sealedAt: string
  cover: GiftCover
  box: GiftBoxInfo
  letters: GiftLetter[]
  closing: GiftClosing
}

/** 公开接口返回的内容 + 当前拆信进度 */
export type PublicGift = Gift & {
  openedIds: number[]
  visited: boolean
}

export function letterLabel(letter: Pick<GiftLetter, 'label' | 'seal'>): string {
  return letter.label || `第${letter.seal}封`
}

function utcDay(time: Date): number {
  return Date.UTC(time.getFullYear(), time.getMonth(), time.getDate())
}

/** 把 YYYY-MM-DD 当作本地时间当天零点解析，避免时区偏移 */
export function parseLocalDate(iso: string): Date {
  const [year = 1970, month = 1, day = 1] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/**
 * 是否已到启封日。
 * 公开接口会返回服务器计算的 locked，以它为准；没有该字段时退回本地日期比较。
 */
export function isUnlocked(letter: Pick<GiftLetter, 'unlockAt' | 'locked'>, now: Date): boolean {
  if (typeof letter.locked === 'boolean') return !letter.locked
  if (!letter.unlockAt) return true
  return utcDay(now) >= utcDay(parseLocalDate(letter.unlockAt))
}

export function daysUntil(unlockAt: string, now: Date): number {
  return Math.max(0, Math.round((utcDay(parseLocalDate(unlockAt)) - utcDay(now)) / 86_400_000))
}

export function formatDotDate(iso: string): string {
  return iso.replaceAll('-', '.')
}

/** 从当前信件往后（必要时绕回开头）找第一封已解锁且未拆的信 */
export function nextUnreadLetter(
  letters: GiftLetter[],
  currentId: number,
  opened: ReadonlySet<number>,
  now: Date,
): GiftLetter | null {
  const start = letters.findIndex((letter) => letter.id === currentId)
  if (start < 0) return null
  for (let step = 1; step < letters.length; step += 1) {
    const candidate = letters[(start + step) % letters.length]
    if (!opened.has(candidate.id) && isUnlocked(candidate, now)) return candidate
  }
  return null
}
