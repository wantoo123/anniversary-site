import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import BoxStage from './components/BoxStage'
import CoverStage from './components/CoverStage'
import LetterDialog from './components/LetterDialog'
import { ErrorStage, LandingStage, LoadingStage, MissingStage } from './components/PublicStates'
import { ApiError, publicApi } from './lib/api'
import type { PublicGift } from './lib/gift'
import { isUnlocked } from './lib/gift'
import { EASE_OUT } from './lib/motion'
import { readHashToken } from './lib/share'

type GateState =
  | { status: 'loading' }
  | { status: 'ready'; gift: PublicGift }
  | { status: 'missing' }
  | { status: 'error'; message: string }

const APP_TITLE = '封信匣 · 把想说的话封进匣子'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

async function syncRead(token: string, letterId: number): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await publicApi.markRead(token, letterId)
      return
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) return
      await sleep(1200 * (attempt + 1))
    }
  }
}

function GiftExperience({ token, initialGift }: { token: string; initialGift: PublicGift }) {
  const reduce = useReducedMotion()
  const [gift, setGift] = useState<PublicGift>(initialGift)
  const [stage, setStage] = useState<'cover' | 'box'>('cover')
  const [visited, setVisited] = useState<boolean>(initialGift.visited)
  const [openedIds, setOpenedIds] = useState<number[]>(initialGift.openedIds)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [now, setNow] = useState<Date>(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    document.title = `${gift.cover.title} · ${gift.cover.kicker}`
  }, [gift.cover.title, gift.cover.kicker])

  const opened = useMemo(() => new Set(openedIds), [openedIds])
  const activeLetter =
    activeId !== null ? (gift.letters.find((letter) => letter.id === activeId && isUnlocked(letter, now)) ?? null) : null
  const hasLockedLetters = gift.letters.some((letter) => !isUnlocked(letter, now))

  // 有信锁着时定时向服务器确认有没有到启封日；回到页面时也立即刷新一次。
  useEffect(() => {
    if (!hasLockedLetters) return
    let cancelled = false
    let inFlight = false

    const refresh = () => {
      if (inFlight || document.visibilityState === 'hidden') return
      inFlight = true
      publicApi
        .getBox(token)
        .then((next) => {
          if (cancelled) return
          const known = new Set(next.letters.map((letter) => letter.id))
          setGift(next)
          setVisited((current) => current || next.visited)
          setOpenedIds((current) =>
            Array.from(new Set([...next.openedIds, ...current])).filter((id) => known.has(id)),
          )
        })
        .catch(() => {
          // 后台刷新失败不打扰正在读信的人，下一轮再试。
        })
        .finally(() => {
          inFlight = false
        })
    }

    const timer = window.setInterval(refresh, 30_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', refresh)
    }
  }, [hasLockedLetters, token])

  const enterBox = () => {
    if (!visited) {
      setVisited(true)
      void publicApi.visit(token).catch(() => {})
    }
    setStage('box')
    window.scrollTo({ top: 0 })
  }

  const backToCover = () => {
    setStage('cover')
    window.scrollTo({ top: 0 })
  }

  const openLetter = (id: number) => {
    const letter = gift.letters.find((item) => item.id === id)
    if (!letter || !isUnlocked(letter, now)) return
    setActiveId(id)
    if (!openedIds.includes(id)) {
      setOpenedIds((current) => (current.includes(id) ? current : [...current, id]))
      void syncRead(token, id)
    }
  }

  const closeLetter = () => setActiveId(null)

  return (
    <>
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
    </>
  )
}

function TokenGate({
  token,
  onRetry,
  onReset,
}: {
  token: string
  onRetry: () => void
  onReset: () => void
}) {
  const [state, setState] = useState<GateState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    document.title = APP_TITLE
    publicApi
      .getBox(token)
      .then((gift) => {
        if (!cancelled) setState({ status: 'ready', gift })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: 'missing' })
          document.title = `找不到礼物盒 · ${APP_TITLE}`
          return
        }
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : '暂时打不开这只匣子，请稍后再试。',
        })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  if (state.status === 'loading') return <LoadingStage />
  if (state.status === 'missing') return <MissingStage onReset={onReset} />
  if (state.status === 'error') return <ErrorStage message={state.message} onRetry={onRetry} onReset={onReset} />
  return <GiftExperience token={token} initialGift={state.gift} />
}

export default function PublicApp() {
  const [token, setToken] = useState<string>(() => readHashToken())
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const handleHashChange = () => setToken(readHashToken())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    if (!token) document.title = APP_TITLE
  }, [token])

  const enterWithToken = (nextToken: string) => {
    window.location.hash = encodeURIComponent(nextToken)
  }

  const resetToLanding = () => {
    window.history.pushState(null, '', window.location.pathname + window.location.search)
    setToken('')
  }

  const retry = () => setReloadKey((key) => key + 1)

  return (
    <div className="app">
      <div className="app__pools" aria-hidden="true" />
      <div className="app__lamp" aria-hidden="true" />
      <div className="app__vignette" aria-hidden="true" />

      <main className="app__stage">
        {token ? (
          <TokenGate key={`${token}:${reloadKey}`} token={token} onRetry={retry} onReset={resetToLanding} />
        ) : (
          <LandingStage onEnter={enterWithToken} />
        )}
      </main>

      <div className="app__grain" aria-hidden="true" />
    </div>
  )
}
