import { ArrowRight, X } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { Gift, GiftLetter } from '../lib/gift'
import { formatDotDate, letterLabel, nextUnreadLetter } from '../lib/gift'
import { EASE_OUT } from '../lib/motion'
import LetterBlocks from './LetterBlocks'
import WaxSeal from './WaxSeal'

type LetterDialogProps = {
  gift: Gift
  letter: GiftLetter
  opened: ReadonlySet<number>
  now: Date
  onClose: () => void
  onOpenLetter: (id: number) => void
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function LetterDialog({ gift, letter, opened, now, onClose, onOpenLetter }: LetterDialogProps) {
  const reduce = useReducedMotion()
  const layerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const label = letterLabel(letter)
  const titleId = `letter-title-${letter.id}`
  const next = nextUnreadLetter(gift.letters, letter.id, opened, now)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    layerRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [letter.id])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const layer = layerRef.current
      if (!layer) return
      const focusables = Array.from(layer.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (focusables.length === 0) {
        event.preventDefault()
        layer.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === layer)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <motion.div
      ref={layerRef}
      className="letter-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.01 : 0.3 }}
    >
      <div
        className="letter-layer__scrim"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={scrollRef}
        className="letter-scroll"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <div className="letter-topbar">
          <button type="button" className="letter-close" onClick={onClose}>
            <X size={17} weight="bold" aria-hidden="true" />
            <span>放回匣中</span>
          </button>
        </div>
        <motion.article
          key={letter.id}
          className="letter"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 52, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reduce ? 0.15 : 0.55, ease: EASE_OUT }}
        >
          <header className="letter__head">
            <span className="letter__stamp">
              <WaxSeal char={letter.seal} size="sm" />
              <span className="letter__label">{label}</span>
            </span>
            <span className="letter__date">{formatDotDate(gift.sealedAt)}</span>
          </header>
          <h2 id={titleId} className="letter__title">
            {letter.title}
          </h2>
          <div className="letter__body">
            <LetterBlocks blocks={letter.blocks} />
          </div>
          <footer className="letter__sign">
            <span className="letter__signoff">{letter.signoff || gift.sender}</span>
          </footer>
        </motion.article>

        <div className="letter-actions">
          {next ? (
            <button type="button" className="btn btn--primary" onClick={() => onOpenLetter(next.id)}>
              拆下一封
              <ArrowRight size={17} weight="bold" aria-hidden="true" />
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {next ? '先放回匣中' : '回到匣子'}
          </button>
        </div>
      </div>
    </motion.div>
  )
}
