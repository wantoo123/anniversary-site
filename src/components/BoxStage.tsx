import { ArrowLeft } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Gift, GiftLetter } from '../lib/gift'
import { daysUntil, formatDotDate, isUnlocked, letterLabel } from '../lib/gift'
import { EASE_OUT } from '../lib/motion'
import Envelope from './Envelope'
import WaxSeal from './WaxSeal'

type BoxStageProps = {
  gift: Gift
  now: Date
  opened: ReadonlySet<string>
  onOpenLetter: (id: string) => void
  onBack: () => void
}

export default function BoxStage({ gift, now, opened, onOpenLetter, onBack }: BoxStageProps) {
  const reduce = useReducedMotion()
  const [notice, setNotice] = useState<string | null>(null)
  const [nudgedId, setNudgedId] = useState<string | null>(null)
  const noticeTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
    },
    [],
  )

  const unlockedLetters = gift.letters.filter((letter) => isUnlocked(letter, now))
  const openedCount = gift.letters.filter((letter) => opened.has(letter.id)).length
  const waitingLetters = gift.letters.filter((letter) => !isUnlocked(letter, now))
  const readableDone = unlockedLetters.length > 0 && unlockedLetters.every((letter) => opened.has(letter.id))
  const allOpened = gift.letters.every((letter) => opened.has(letter.id))
  const nextWaiting = waitingLetters[0]

  const showNotice = (text: string) => {
    setNotice(text)
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3800)
  }

  const handleLocked = (letter: GiftLetter) => {
    setNudgedId(letter.id)
    if (!letter.unlockAt) return
    showNotice(
      `${letterLabel(letter)}「${letter.title}」要等到 ${formatDotDate(letter.unlockAt)} 才启封，还有 ${daysUntil(letter.unlockAt, now)} 天。`,
    )
  }

  return (
    <section className="box" aria-labelledby="box-title">
      <header className="box__bar">
        <button type="button" className="text-link" onClick={onBack}>
          <ArrowLeft size={16} weight="bold" aria-hidden="true" />
          合上匣子
        </button>
        <span className="box__progress">
          已拆 <span className="num">{openedCount}</span> / <span className="num">{gift.letters.length}</span>
        </span>
      </header>

      <div className="box__intro">
        <h2 id="box-title" className="box__title">
          {gift.box.title}
        </h2>
        <p className="box__note">{gift.box.note}</p>
      </div>

      <ul className="box__grid">
        {gift.letters.map((letter) => (
          <li className="box__slot" key={letter.id}>
            <Envelope
              letter={letter}
              opened={opened.has(letter.id)}
              now={now}
              nudged={nudgedId === letter.id}
              onOpen={onOpenLetter}
              onLocked={handleLocked}
              onNudgeEnd={() => setNudgedId((current) => (current === letter.id ? null : current))}
            />
          </li>
        ))}
      </ul>

      {allOpened ? (
        <motion.section
          className="closing"
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
          aria-labelledby="closing-title"
        >
          <WaxSeal char={gift.cover.sealMark} size="md" />
          <h3 id="closing-title" className="closing__title">
            {gift.closing.title}
          </h3>
          <p className="closing__text">{gift.closing.text}</p>
        </motion.section>
      ) : readableDone && nextWaiting?.unlockAt ? (
        <p className="box__waiting">
          现在能拆的都拆完了。还有一封要等到 {formatDotDate(nextWaiting.unlockAt)}，那天记得回来。
        </p>
      ) : null}

      <p className="visually-hidden" role="status" aria-live="polite">
        {notice ?? ''}
      </p>

      <AnimatePresence>
        {notice ? (
          <motion.div
            key="box-toast"
            className="box-toast-wrap"
            aria-hidden="true"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: reduce ? 0.12 : 0.28, ease: EASE_OUT }}
          >
            <span className="box-toast">{notice}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  )
}
