import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, CalendarDays } from 'lucide-react'
import { type PointerEvent, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Aurora from '../components/reactbits/Aurora'
import DecryptedText from '../components/reactbits/DecryptedText'
import {
  DEMO_BIRTHDAY,
  STORAGE_KEY,
  buildAnniversaries,
  describeCountdown,
  formatDate,
  formatNumber,
  parseInputDate,
} from '../lib/anniversary'

function handleTilt(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  const offsetX = (event.clientX - bounds.left) / bounds.width - 0.5
  const offsetY = (event.clientY - bounds.top) / bounds.height - 0.5
  event.currentTarget.style.setProperty('--rotate-x', `${(-offsetY * 8).toFixed(2)}deg`)
  event.currentTarget.style.setProperty('--rotate-y', `${(offsetX * 10).toFixed(2)}deg`)
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty('--rotate-x', '0deg')
  event.currentTarget.style.setProperty('--rotate-y', '0deg')
}

export default function ResultPage() {
  const [searchParams] = useSearchParams()
  const queryBirthday = searchParams.get('birthday')
  const storedBirthday = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
  const birthday = queryBirthday ?? storedBirthday ?? DEMO_BIRTHDAY

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, birthday)
  }, [birthday])

  const { anniversaries, summary } = useMemo(() => buildAnniversaries(birthday), [birthday])
  const spotlight = anniversaries[0]
  const totalWeeks = summary ? Math.floor(summary.totalDays / 7) : 0
  const progressPercent = spotlight ? Math.round(spotlight.progress * 100) : 0
  const parsedBirthday = parseInputDate(birthday)

  return (
    <main className="app-shell">
      <div className="aurora-layer" aria-hidden="true">
        <Aurora
          colorStops={['#f4b183', '#f1c7da', '#d9c4ff']}
          amplitude={0.8}
          blend={0.45}
          speed={0.7}
        />
      </div>
      <div className="mesh-layer" aria-hidden="true"></div>
      <div className="noise-layer" aria-hidden="true"></div>

      <div className="content-wrap">
        <motion.section
          className="result-header"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link className="ghost-button ghost-button--link" to="/">
            <ArrowLeft size={18} />
            返回首页
          </Link>

          <div className="result-header__meta">
            <span className="eyebrow eyebrow--soft">
              <CalendarDays size={14} />
              当前生日
            </span>
            <strong>{Number.isNaN(parsedBirthday.getTime()) ? birthday : formatDate(parsedBirthday)}</strong>
          </div>
        </motion.section>

        <motion.section
          className="hero-stage hero-stage--result"
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="hero-copy">
            <motion.span
              className="eyebrow"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08, duration: 0.5 }}
            >
              Result Scene
            </motion.span>

            <motion.h1
              className="hero-title hero-title--result"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.6 }}
            >
              最近的纪念日
              <span className="hero-title__sub">已经替你排好了顺序</span>
            </motion.h1>

            <motion.p
              className="hero-copy__lead"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
            >
              结果页只负责展示。最靠近的那个时刻会被单独放大，其余节点顺着时间流向下展开。
            </motion.p>

            <motion.dl
              className="stats-strip"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.6 }}
            >
              <div>
                <dt>已经走过</dt>
                <dd>{summary ? `${formatNumber(summary.totalDays)} 天` : '--'}</dd>
              </div>
              <div>
                <dt>现在年龄</dt>
                <dd>{summary ? `${summary.ageYears} 岁` : '--'}</dd>
              </div>
              <div>
                <dt>下个千日点</dt>
                <dd>{summary ? `第 ${formatNumber(summary.nextThousandMilestone)} 天` : '--'}</dd>
              </div>
            </motion.dl>
          </div>

          <div className="hero-spotlight">
            <div className="hero-spotlight__rings" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
            </div>

            <AnimatePresence mode="wait">
              {spotlight ? (
                <motion.div
                  key={spotlight.id}
                  className="hero-spotlight__body"
                  initial={{ opacity: 0, scale: 0.96, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -18 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className={`tone-pill tone-pill--${spotlight.tone}`}>{spotlight.tag}</span>
                  <div className="hero-spotlight__count">
                    <strong>{formatNumber(spotlight.countdown)}</strong>
                    <span>天</span>
                  </div>
                  <div className="hero-spotlight__text">
                    <DecryptedText
                      text={spotlight.title}
                      animateOn="view"
                      sequential={true}
                      speed={32}
                      parentClassName="hero-spotlight__signal"
                      className="hero-spotlight__signal--plain"
                      encryptedClassName="hero-spotlight__signal--encrypted"
                    />
                    <p>{spotlight.subtitle}</p>
                  </div>
                  <div className="hero-spotlight__meta">
                    <span className="status-pill status-pill--countdown">
                      {describeCountdown(spotlight.countdown)}
                    </span>
                    <span className="status-pill status-pill--date">{spotlight.dateLabel}</span>
                    <span className="status-pill status-pill--progress">进度 {progressPercent}%</span>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <div className="hero-spotlight__footer">
              <span>生活周数 {formatNumber(totalWeeks)}</span>
              <span>{spotlight ? spotlight.note : '--'}</span>
            </div>
          </div>
        </motion.section>

        <motion.section
          className="stream-section"
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="section-heading">
            <span className="eyebrow eyebrow--soft">Memory Stream</span>
            <h2>最近的五个纪念日，不再像模块堆叠，而像被依次点亮的时间流。</h2>
          </div>

          <ol className="memory-stream">
            {anniversaries.map((item, index) => (
              <motion.li
                key={item.id}
                className={`memory-stream__item memory-stream__item--${item.tone}`}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.12 + index * 0.08 }}
                onPointerMove={handleTilt}
                onPointerLeave={resetTilt}
              >
                <div className="memory-stream__rail" aria-hidden="true">
                  <span className="memory-stream__dot"></span>
                </div>
                <div className="memory-stream__aside">
                  <span className="memory-stream__index">{`纪念日 ${`${index + 1}`.padStart(2, '0')}`}</span>
                  <div className="memory-stream__date">{item.dateLabel}</div>
                  <span className="memory-stream__countdown">{describeCountdown(item.countdown)}</span>
                </div>
                <div className="memory-stream__content">
                  <div className="memory-stream__topline">
                    <span className={`tone-pill tone-pill--${item.tone}`}>{item.tag}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.subtitle}</p>
                  <span className="memory-stream__note">{item.note}</span>
                  <div className="memory-stream__progress">
                    <motion.span
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.7, delay: 0.2 + index * 0.08 }}
                      style={{ width: `${Math.max(item.progress * 100, 8)}%` }}
                    ></motion.span>
                  </div>
                </div>
              </motion.li>
            ))}
          </ol>
        </motion.section>
      </div>
    </main>
  )
}
