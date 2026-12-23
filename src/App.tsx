import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import gift from '../content/gift'
import BoxStage from './components/BoxStage'
import CoverStage from './components/CoverStage'
import LetterDialog from './components/LetterDialog'
import { EASE_OUT } from './lib/motion'
import { loadOpened, loadVisited, markVisited, saveOpened } from './lib/storage'

function App() {
  const reduce = useReducedMotion()
  const [stage, setStage] = useState<'cover' | 'box'>('cover')
  const [visited, setVisited] = useState<boolean>(() => loadVisited(gift.id))
  const [openedIds, setOpenedIds] = useState<string[]>(() => {
    const known = new Set(gift.letters.map((letter) => letter.id))
    return loadOpened(gift.id).filter((id) => known.has(id))
  })
  const [activeId, setActiveId] = useState<string | null>(null)
  const [now, setNow] = useState<Date>(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    document.title = `${gift.cover.title} · ${gift.cover.kicker}`
  }, [])

  const opened = new Set(openedIds)
  const activeLetter = activeId ? (gift.letters.find((letter) => letter.id === activeId) ?? null) : null

  const enterBox = () => {
    if (!visited) {
      setVisited(true)
      markVisited(gift.id)
    }
    setStage('box')
    window.scrollTo({ top: 0 })
  }

  const backToCover = () => {
    setStage('cover')
    window.scrollTo({ top: 0 })
  }

  const openLetter = (id: string) => {
    if (!openedIds.includes(id)) {
      const nextIds = [...openedIds, id]
      setOpenedIds(nextIds)
      saveOpened(gift.id, nextIds)
    }
    setActiveId(id)
  }

  const closeLetter = () => setActiveId(null)

  return (
    <div className="app">
      <div className="app__lamp" aria-hidden="true" />
      <div className="app__vignette" aria-hidden="true" />

      <main className="app__stage">
        <AnimatePresence mode="wait">
          {stage === 'cover' ? (
            <motion.div
              key="cover"
              className="stage"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -22, filter: 'blur(6px)' }}
              transition={{ duration: reduce ? 0.15 : 0.5, ease: EASE_OUT }}
            >
              <CoverStage gift={gift} visited={visited} openedCount={openedIds.length} onEnter={enterBox} />
            </motion.div>
          ) : (
            <motion.div
              key="box"
              className="stage"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 14, filter: 'blur(4px)' }}
              transition={{ duration: reduce ? 0.15 : 0.55, ease: EASE_OUT }}
            >
              <BoxStage gift={gift} now={now} opened={opened} onOpenLetter={openLetter} onBack={backToCover} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {activeLetter ? (
          <LetterDialog
            key="letter-dialog"
            gift={gift}
            letter={activeLetter}
            opened={opened}
            now={now}
            onClose={closeLetter}
            onOpenLetter={openLetter}
          />
        ) : null}
      </AnimatePresence>

      <div className="app__grain" aria-hidden="true" />
    </div>
  )
}

export default App
