import type { AdminBox, AdminBoxInput, AdminLetter } from '../lib/api'
import type { GiftBlock, GiftPhotoBlock, GiftSongBlock } from '../lib/gift'

const SEALS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾']
const NUMERALS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

export function chineseNumeral(n: number): string {
  return n >= 0 && n < NUMERALS.length ? NUMERALS[n] : String(n)
}

export function sealNumeral(n: number): string {
  return n > 0 && n < SEALS.length ? SEALS[n] : String(n)
}

export function todayISO(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function formatDateTime(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatDate(iso: string): string {
  return iso ? iso.replaceAll('-', '.') : '未定'
}

export function shareUrlFor(token: string): string {
  return `${window.location.origin}/#${token}`
}

export function readError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return '操作没有成功，请稍后再试'
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 非 HTTPS 或权限被拒绝时，退回老式复制方式。
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '0'
    textarea.style.left = '0'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  } catch {
    return false
  }
}

export function createBlock(type: GiftBlock['type']): GiftBlock {
  switch (type) {
    case 'text':
      return { type: 'text', text: '' }
    case 'quote':
      return { type: 'quote', text: '' }
    case 'photo':
      return { type: 'photo', src: '', alt: '', aspect: '4 / 3' }
    case 'song':
      return { type: 'song', title: '', artist: '' }
  }
}

export function createLetter(index: number, tempId: number): AdminLetter {
  const n = index + 1
  return {
    id: tempId,
    seal: sealNumeral(n),
    label: `第${chineseNumeral(n)}封`,
    title: '',
    unlockAt: '',
    signoff: '',
    blocks: [createBlock('text')],
    readAt: null,
  }
}

export function createDraftBox(): AdminBox {
  return {
    id: 0,
    shareToken: '',
    recipient: '',
    sender: '',
    sealedAt: todayISO(),
    cover: {
      kicker: '',
      title: '见字如面',
      lead: '',
      cta: '按下信封上的火漆',
      sealMark: '启',
    },
    box: {
      title: '匣中信',
      note: '',
    },
    closing: {
      title: '信都拆完了',
      text: '',
    },
    letters: [createLetter(0, -1)],
    visitedAt: null,
    firstViewedAt: null,
    lastViewedAt: null,
    createdAt: '',
    updatedAt: '',
  }
}

function cleanBlock(block: GiftBlock): GiftBlock {
  switch (block.type) {
    case 'text':
      return { type: 'text', text: block.text }
    case 'quote':
      return block.cite?.trim() ? { type: 'quote', text: block.text, cite: block.cite } : { type: 'quote', text: block.text }
    case 'photo': {
      const clean: GiftPhotoBlock = { type: 'photo', src: block.src, alt: block.alt }
      if (block.caption?.trim()) clean.caption = block.caption
      if (typeof block.tilt === 'number' && Number.isFinite(block.tilt)) clean.tilt = block.tilt
      if (block.aspect?.trim()) clean.aspect = block.aspect
      return clean
    }
    case 'song': {
      const clean: GiftSongBlock = { type: 'song', title: block.title, artist: block.artist }
      if (block.note?.trim()) clean.note = block.note
      if (block.url?.trim()) clean.url = block.url
      return clean
    }
  }
}

export function toBoxInput(box: AdminBox): AdminBoxInput {
  return {
    recipient: box.recipient,
    sender: box.sender,
    sealedAt: box.sealedAt,
    cover: { ...box.cover },
    box: { ...box.box },
    closing: { ...box.closing },
    letters: box.letters.map((letter) => ({
      id: letter.id > 0 ? letter.id : 0,
      seal: letter.seal,
      label: letter.label,
      title: letter.title,
      unlockAt: letter.unlockAt,
      signoff: letter.signoff,
      blocks: letter.blocks.map(cleanBlock),
    })),
  }
}
