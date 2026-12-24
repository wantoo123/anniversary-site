import type { GiftBlock, GiftBoxInfo, GiftClosing, GiftCover, GiftLetter, PublicGift } from './gift'
import { normalizeTheme, type SiteTheme } from './theme'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { credentials: 'same-origin', ...init })
  } catch {
    throw new ApiError('网络连接失败，请检查网络后再试', 0)
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  if (!response.ok) {
    if (response.status === 401 && !path.endsWith('/api/admin/login')) {
      window.dispatchEvent(new Event('sealbox:unauthorized'))
    }
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : response.status >= 500
          ? '服务器开小差了，请稍后再试'
          : '请求没有成功，请稍后再试'
    throw new ApiError(message, response.status)
  }
  return data as T
}

function sendJson<T>(path: string, method: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const init: RequestInit = { method, headers }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  return request<T>(path, init)
}

export type AdminLetter = GiftLetter & {
  readAt: string | null
}

export type AdminBox = {
  id: number
  shareToken: string
  recipient: string
  sender: string
  sealedAt: string
  cover: GiftCover
  box: GiftBoxInfo
  closing: GiftClosing
  letters: AdminLetter[]
  visitedAt: string | null
  firstViewedAt: string | null
  lastViewedAt: string | null
  createdAt: string
  updatedAt: string
}

export type BoxSummary = {
  id: number
  shareToken: string
  recipient: string
  sender: string
  title: string
  kicker: string
  sealMark: string
  sealedAt: string
  letterCount: number
  readCount: number
  visitedAt: string | null
  firstViewedAt: string | null
  lastViewedAt: string | null
  createdAt: string
  updatedAt: string
}

export type AdminLetterInput = {
  id: number
  seal: string
  label: string
  title: string
  unlockAt: string
  signoff: string
  blocks: GiftBlock[]
}

export type AdminBoxInput = {
  recipient: string
  sender: string
  sealedAt: string
  cover: GiftCover
  box: GiftBoxInfo
  closing: GiftClosing
  letters: AdminLetterInput[]
}

export const publicApi = {
  async getTheme(): Promise<SiteTheme> {
    const data = await request<{ theme?: unknown }>(`/api/public/theme`)
    return normalizeTheme(data.theme)
  },
  getBox(token: string): Promise<PublicGift> {
    return request<PublicGift>(`/api/public/boxes/${encodeURIComponent(token)}`)
  },
  visit(token: string): Promise<void> {
    return sendJson<void>(`/api/public/boxes/${encodeURIComponent(token)}/visit`, 'POST')
  },
  markRead(token: string, letterId: number): Promise<void> {
    return sendJson<void>(`/api/public/boxes/${encodeURIComponent(token)}/letters/${letterId}/read`, 'POST')
  },
}

export const adminApi = {
  async login(password: string): Promise<void> {
    await sendJson('/api/admin/login', 'POST', { password })
  },
  async logout(): Promise<void> {
    await sendJson('/api/admin/logout', 'POST')
  },
  async me(): Promise<boolean> {
    try {
      await request('/api/admin/me')
      return true
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return false
      throw error
    }
  },
  async listBoxes(): Promise<BoxSummary[]> {
    const data = await request<{ boxes: BoxSummary[] }>('/api/admin/boxes')
    return data.boxes
  },
  getBox(id: number): Promise<AdminBox> {
    return request<AdminBox>(`/api/admin/boxes/${id}`)
  },
  createBox(input: AdminBoxInput): Promise<AdminBox> {
    return sendJson<AdminBox>('/api/admin/boxes', 'POST', input)
  },
  updateBox(id: number, input: AdminBoxInput): Promise<AdminBox> {
    return sendJson<AdminBox>(`/api/admin/boxes/${id}`, 'PUT', input)
  },
  deleteBox(id: number): Promise<void> {
    return sendJson<void>(`/api/admin/boxes/${id}`, 'DELETE')
  },
  rotateShare(id: number): Promise<AdminBox> {
    return sendJson<AdminBox>(`/api/admin/boxes/${id}/rotate-share`, 'POST')
  },
  resetReads(id: number): Promise<AdminBox> {
    return sendJson<AdminBox>(`/api/admin/boxes/${id}/reset-reads`, 'POST')
  },
  async getTheme(): Promise<SiteTheme> {
    const data = await request<{ theme?: unknown }>('/api/admin/settings')
    return normalizeTheme(data.theme)
  },
  async updateTheme(theme: SiteTheme): Promise<SiteTheme> {
    const data = await sendJson<{ theme?: unknown }>('/api/admin/settings', 'PUT', { theme })
    return normalizeTheme(data.theme)
  },
  async uploadImage(file: File): Promise<string> {
    const form = new FormData()
    form.append('file', file)
    const data = await request<{ url: string }>('/api/admin/uploads', { method: 'POST', body: form })
    return data.url
  },
}
