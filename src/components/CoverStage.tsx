import { motion, useReducedMotion } from 'motion/react'
import type { Gift } from '../lib/gift'
import { formatDotDate } from '../lib/gift'
import { EASE_OUT } from '../lib/motion'
import WaxSeal from './WaxSeal'

type CoverStageProps = {
  gift: Gift
  visited: boolean
  openedCount: number
  onEnter: () => void
}

export default function CoverStage({ gift, visited, openedCount, onEnter }: CoverStageProps) {
  const reduce = useReducedMotion()

  return (
    <section className="cover" aria-labelledby="cover-title">
      <header className="cover__bar">
        <span className="cover__kicker">{gift.cover.kicker}</span>
        <span className="cover__sealed">封于 {formatDotDate(gift.sealedAt)}</span>
      </header>

      <div className="cover__copy">
        <motion.h1
          id="cover-title"
          className="cover__title"
          initial={reduce ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.05, ease: EASE_OUT }}
        >
          {gift.cover.title}
        </motion.h1>
        <motion.p
          className="cover__lead"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.18, ease: EASE_OUT }}
        >
          {gift.cover.lead}
        </motion.p>
        <motion.p
          className="cover__hint"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.34 }}
        >
          {gift.cover.cta}
        </motion.p>
        {visited && openedCount > 0 ? (
          <motion.button
            type="button"
            className="text-link cover__resume"
            onClick={onEnter}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.42 }}
          >
            已拆 {openedCount} 封，直接进匣
          </motion.button>
        ) : null}
      </div>

      <motion.div
        className="cover__object"
        initial={reduce ? false : { opacity: 0, y: 48, rotate: -1.5 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 1.05, delay: 0.16, ease: EASE_OUT }}
      >
        <button
          type="button"
          className="cover-envelope"
          onClick={onEnter}
          aria-label={`${gift.cover.cta}，${gift.cover.kicker}`}
        >
          <span className="cover-envelope__paper" aria-hidden="true">
            <span className="cover-envelope__flap" />
            <span className="cover-envelope__string cover-envelope__string--v" />
            <span className="cover-envelope__string cover-envelope__string--h" />
            <span className="cover-envelope__grain" />
          </span>
          <span className="cover-envelope__address" aria-hidden="true">
            <span className="cover-envelope__to">致</span>
            <span className="cover-envelope__name">{gift.recipient}</span>
            <span className="cover-envelope__from">自 {gift.sender}</span>
          </span>
          <WaxSeal char={gift.cover.sealMark} size="lg" className="cover-envelope__seal" />
        </button>
      </motion.div>
    </section>
  )
}
