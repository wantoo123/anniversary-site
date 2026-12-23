import {
  ArrowDown,
  ArrowUp,
  CircleNotch,
  Image,
  MusicNotes,
  Quotes,
  TextAa,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react'
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { adminApi } from '../lib/api'
import type { GiftBlock, GiftPhotoBlock } from '../lib/gift'
import { readError } from './admin-utils'

type BlockEditorProps = {
  block: GiftBlock
  index: number
  total: number
  onChange: (next: GiftBlock) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

const ASPECT_OPTIONS = ['4 / 3', '1 / 1', '3 / 2', '16 / 9', '4 / 5']

function blockMeta(type: GiftBlock['type']): { label: string; icon: ReactNode } {
  switch (type) {
    case 'text':
      return { label: '正文段落', icon: <TextAa size={15} weight="bold" aria-hidden="true" /> }
    case 'quote':
      return { label: '引语', icon: <Quotes size={15} weight="bold" aria-hidden="true" /> }
    case 'photo':
      return { label: '照片', icon: <Image size={15} weight="bold" aria-hidden="true" /> }
    case 'song':
      return { label: '点歌', icon: <MusicNotes size={15} weight="bold" aria-hidden="true" /> }
  }
}

function PhotoFields({
  block,
  onChange,
}: {
  block: Extract<GiftBlock, { type: 'photo' }>
  onChange: (next: GiftBlock) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const currentAspect = block.aspect || '4 / 3'

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    setUploadError('')
    try {
      const url = await adminApi.uploadImage(file)
      onChange({ ...block, src: url })
    } catch (err) {
      setUploadError(readError(err))
    } finally {
      setUploading(false)
    }
  }

  const clearTilt = () => {
    const next: GiftPhotoBlock = { type: 'photo', src: block.src, alt: block.alt ?? '' }
    if (block.caption) next.caption = block.caption
    if (block.aspect) next.aspect = block.aspect
    onChange(next)
  }

  return (
    <>
      <div className="photo-editor">
        <div className="photo-editor__preview">
          {block.src ? (
            <img src={block.src} alt="" />
          ) : (
            <span className="photo-editor__placeholder">
              <Image size={26} weight="regular" aria-hidden="true" />
              <span>还没有选择照片</span>
            </span>
          )}
        </div>
        <div className="photo-editor__side">
          <div className="photo-editor__upload-row">
            <input
              ref={fileRef}
              className="visually-hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(event) => void handleFile(event)}
              disabled={uploading}
              tabIndex={-1}
              aria-hidden="true"
            />
            <button
              type="button"
              className="admin-btn admin-btn--paper-outline admin-btn--small"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <CircleNotch className="spin" size={15} weight="bold" aria-hidden="true" />
              ) : (
                <UploadSimple size={15} weight="bold" aria-hidden="true" />
              )}
              {uploading ? '正在上传…' : block.src ? '更换照片' : '上传照片'}
            </button>
            <span className="field__hint">JPG / PNG / WebP / GIF，最大 10 MB</span>
          </div>
          {uploadError ? (
            <p className="field__error" role="alert">
              {uploadError}
            </p>
          ) : null}
          <label className="field">
            <span className="field__label">
              或填写图片地址
            </span>
            <input
              className="input"
              value={block.src}
              onChange={(event) => onChange({ ...block, src: event.target.value })}
              placeholder="https://… 或上传后的地址"
              spellCheck={false}
            />
          </label>
          <label className="field">
            <span className="field__label">
              图片描述 <em>给读屏软件用</em>
            </span>
            <input
              className="input"
              value={block.alt ?? ''}
              onChange={(event) => onChange({ ...block, alt: event.target.value })}
              placeholder="描述照片里有什么"
            />
          </label>
        </div>
      </div>

      <div className="form-grid form-grid--compact form-grid--photo-meta">
        <label className="field">
          <span className="field__label">
            照片下的小字 <em>可选</em>
          </span>
          <input
            className="input"
            value={block.caption ?? ''}
            onChange={(event) => onChange({ ...block, caption: event.target.value })}
            placeholder="照片下面的一句说明"
          />
        </label>
        <label className="field">
          <span className="field__label">裁切比例</span>
          <select
            className="input select"
            value={currentAspect}
            onChange={(event) => onChange({ ...block, aspect: event.target.value })}
          >
            {!ASPECT_OPTIONS.includes(currentAspect) ? <option value={currentAspect}>{currentAspect}</option> : null}
            <option value="4 / 3">4 : 3 横图</option>
            <option value="1 / 1">1 : 1 方形</option>
            <option value="3 / 2">3 : 2 横图</option>
            <option value="16 / 9">16 : 9 宽图</option>
            <option value="4 / 5">4 : 5 竖图</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">
            倾斜角度 <em>可选</em>
          </span>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="-30"
            max="30"
            value={typeof block.tilt === 'number' ? block.tilt : ''}
            onChange={(event) => {
              const raw = event.target.value
              if (raw === '') {
                clearTilt()
                return
              }
              const value = Number(raw)
              if (Number.isFinite(value)) onChange({ ...block, tilt: value })
            }}
            placeholder="默认 -1.2"
          />
          <span className="field__hint">单位是度，留空用 -1.2°。</span>
        </label>
      </div>
    </>
  )
}

export default function BlockEditor({ block, index, total, onChange, onMove, onRemove }: BlockEditorProps) {
  const meta = blockMeta(block.type)

  return (
    <div className="block-card">
      <div className="block-card__top">
        <span className="block-card__type">
          {meta.icon}
          {meta.label}
          <span className="block-card__index">#{index + 1}</span>
        </span>
        <div className="block-card__tools">
          <button
            type="button"
            className="icon-btn icon-btn--small"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label="上移这个内容块"
            title="上移"
          >
            <ArrowUp size={15} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--small"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="下移这个内容块"
            title="下移"
          >
            <ArrowDown size={15} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--small icon-btn--danger"
            onClick={onRemove}
            aria-label="删除这个内容块"
            title="删除内容块"
          >
            <Trash size={15} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      {block.type === 'text' ? (
        <label className="field">
          <span className="field__label">正文段落</span>
          <textarea
            className="input"
            rows={4}
            value={block.text}
            onChange={(event) => onChange({ ...block, text: event.target.value })}
            placeholder="写下一段想说的话……"
          />
        </label>
      ) : null}

      {block.type === 'quote' ? (
        <div className="form-grid form-grid--compact">
          <label className="field field--full">
            <span className="field__label">引语内容</span>
            <textarea
              className="input"
              rows={3}
              value={block.text}
              onChange={(event) => onChange({ ...block, text: event.target.value })}
              placeholder="一句想单独留出来的话……"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">
              出处 <em>可选</em>
            </span>
            <input
              className="input"
              value={block.cite ?? ''}
              onChange={(event) => onChange({ ...block, cite: event.target.value })}
              placeholder="谁说的，或来自哪里"
            />
          </label>
        </div>
      ) : null}

      {block.type === 'photo' ? <PhotoFields block={block} onChange={onChange} /> : null}

      {block.type === 'song' ? (
        <div className="form-grid form-grid--compact">
          <label className="field">
            <span className="field__label">歌曲名</span>
            <input
              className="input"
              value={block.title}
              onChange={(event) => onChange({ ...block, title: event.target.value })}
              placeholder="例如：美好事物"
            />
          </label>
          <label className="field">
            <span className="field__label">
              歌手 <em>可选</em>
            </span>
            <input
              className="input"
              value={block.artist ?? ''}
              onChange={(event) => onChange({ ...block, artist: event.target.value })}
              placeholder="例如：房东的猫"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">
              点歌说明 <em>可选</em>
            </span>
            <textarea
              className="input"
              rows={2}
              value={block.note ?? ''}
              onChange={(event) => onChange({ ...block, note: event.target.value })}
              placeholder="为什么选这首歌"
            />
          </label>
          <label className="field field--full">
            <span className="field__label">
              歌曲链接 <em>可选</em>
            </span>
            <input
              className="input"
              value={block.url ?? ''}
              onChange={(event) => onChange({ ...block, url: event.target.value })}
              placeholder="https://…"
              spellCheck={false}
            />
            <span className="field__hint">填写后会显示「去听这首」链接，只接受 http(s) 地址。</span>
          </label>
        </div>
      ) : null}
    </div>
  )
}
