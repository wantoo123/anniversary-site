import { Warning, X } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { EASE_OUT } from '../lib/motion'

type ConfirmDialogProps = {
  open: boolean
  title: string
  body: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'normal'
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = '确定',
  cancelLabel = '先不',
  tone = 'normal',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const reduce = useReducedMotion()
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusTimer = window.setTimeout(() => confirmRef.current?.focus(), 40)
    return () => {
      window.clearTimeout(focusTimer)
      previous?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, busy, onCancel])

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="confirm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.01 : 0.18 }}
        >
          <div className="confirm__scrim" aria-hidden="true" onClick={() => !busy && onCancel()} />
          <motion.div
            className="confirm__card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-body"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: reduce ? 0.01 : 0.22, ease: EASE_OUT }}
          >
            <span className={`confirm__icon${tone === 'danger' ? ' confirm__icon--danger' : ''}`} aria-hidden="true">
              <Warning size={22} weight="bold" />
            </span>
            <button type="button" className="confirm__close" onClick={onCancel} disabled={busy} aria-label="关闭">
              <X size={16} weight="bold" aria-hidden="true" />
            </button>
            <h2 id="confirm-title" className="confirm__title">
              {title}
            </h2>
            <p id="confirm-body" className="confirm__body">
              {body}
            </p>
            <div className="confirm__actions">
              <button type="button" className="admin-btn admin-btn--quiet" onClick={onCancel} disabled={busy}>
                {cancelLabel}
              </button>
              <button
                ref={confirmRef}
                type="button"
                className={`admin-btn ${tone === 'danger' ? 'admin-btn--danger' : 'admin-btn--primary'}`}
                onClick={onConfirm}
                disabled={busy}
              >
                {busy ? '处理中…' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
