import { LockSimple } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import type { GiftLetter } from '../lib/gift'
import { daysUntil, formatDotDate, isUnlocked, letterLabel } from '../lib/gift'
import WaxSeal from './WaxSeal'

type EnvelopeProps = {
  letter: GiftLetter
  opened: boolean
  now: Date
  nudged: boolean
  onOpen: (id: number) => void
  onLocked: (letter: GiftLetter) => void
  onNudgeEnd: () => void
}

export default function Envelope({ letter, opened, now, nudged, onOpen, onLocked, onNudgeEnd }: EnvelopeProps) {
  const reduce = useReducedMotion()
  const unlocked = isUnlocked(letter, now)
  const state: 'sealed' | 'opened' | 'locked' = !unlocked ? 'locked' : opened ? 'opened' : 'sealed'
  const label = letterLabel(letter)
  const unlockAt = letter.unlockAt
  const days = unlockAt ? daysUntil(unlockAt, now) : 0
  const unlockDate = unlockAt ? formatDotDate(unlockAt) : ''

  const ariaLabel =
    state === 'locked'
      ? `${label}，${letter.title}，${unlockDate} 启封，还有 ${days} 天`
      : state === 'opened'
        ? `${label}，${letter.title}，已拆，再读一遍`
        : `${label}，${letter.title}，未拆封，拆开这封信`

  return (
    <motion.div
      className="envelope-tilt"
      animate={nudged && !reduce ? { x: [0, -7, 7, -5, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.42, ease: 'easeInOut' }}
      onAnimationComplete={onNudgeEnd}
    >
      <button
        type="button"
        className={`envelope envelope--${state}`}
        onClick={() => (state === 'locked' ? onLocked(letter) : onOpen(letter.id))}
        aria-label={ariaLabel}
      >
        <span className="envelope__paper" aria-hidden="true">
          <span className="envelope__flap" />
          <span className="envelope__lining" />
          <span className="envelope__grain" />
        </span>
        {state === 'sealed' ? <WaxSeal char={letter.seal} size="md" className="envelope__seal" /> : null}
        {state === 'locked' ? <WaxSeal char={letter.seal} size="md" tone="ink" className="envelope__seal" /> : null}
        {state === 'opened' ? <span className="envelope__residue" aria-hidden="true" /> : null}
        {state === 'opened' ? <span className="envelope__stamp" aria-hidden="true">已拆</span> : null}
        <span className="envelope__copy" aria-hidden="true">
          <span className="envelope__label">{label}</span>
          <span className="envelope__title">{letter.title}</span>
          <span className="envelope__status">
            {state === 'locked' ? (
              <>
                <LockSimple size={13} weight="bold" aria-hidden="true" />
                <span>
                  {unlockDate} 启封，还有 {days} 天
                </span>
              </>
            ) : state === 'opened' ? (
              '已拆 · 再读一遍'
            ) : (
              '未拆封'
            )}
          </span>
        </span>
      </button>
    </motion.div>
  )
}
