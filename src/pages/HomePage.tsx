import { motion } from 'framer-motion'
import { ArrowRight, CalendarDays, Sparkles } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Aurora from '../components/reactbits/Aurora'
import GradientText from '../components/reactbits/GradientText'
import {
  DEMO_BIRTHDAY,
  STORAGE_KEY,
  formatBirthdayDraft,
  parseInputDate,
  startOfDay,
} from '../lib/anniversary'

export default function HomePage() {
  const navigate = useNavigate()
  const [draftBirthday, setDraftBirthday] = useState(DEMO_BIRTHDAY)
  const [error, setError] = useState('')

  useEffect(() => {
    const storedBirthday = window.localStorage.getItem(STORAGE_KEY)
    if (storedBirthday) {
      setDraftBirthday(storedBirthday)
    }
  }, [])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!draftBirthday) {
      setError('先输入一个生日，时间线才会慢慢亮起来。')
      return
    }

    const parsedBirthday = startOfDay(parseInputDate(draftBirthday))
    const today = startOfDay(new Date())

    if (Number.isNaN(parsedBirthday.getTime())) {
      setError('这个日期看起来不太对，请重新输入一次。')
      return
    }

    if (parsedBirthday.getTime() > today.getTime()) {
      setError('生日需要早于今天，纪念日才能被正确计算。')
      return
    }

    window.localStorage.setItem(STORAGE_KEY, draftBirthday)
    navigate(`/result?birthday=${encodeURIComponent(draftBirthday)}`)
  }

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
          className="hero-stage hero-stage--home"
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
              <Sparkles size={14} />
              Anniversary Entry
            </motion.span>

            <motion.h1
              className="hero-title"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.6 }}
            >
              <span>输入生日</span>
              <GradientText
                className="hero-title__gradient"
                colors={['#a75661', '#f4b183', '#ebadc7', '#a75661']}
                animationSpeed={9}
                direction="diagonal"
              >
                进入纪念日现场
              </GradientText>
            </motion.h1>

            <motion.p
              className="hero-copy__lead"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
            >
              首页只做一件事：收下你的生日。点击获取纪念日之后，页面会跳转到结果页，把最近的五个节点用完整的时间舞台展示出来。
            </motion.p>

            <motion.form
              className="control-rail"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.26, duration: 0.6 }}
            >
              <div className="control-rail__label">输入生日</div>
              <div className="control-rail__main">
                <label className="birthday-input-shell" htmlFor="birthday">
                  <span className="birthday-picker__icon">
                    <CalendarDays size={18} />
                  </span>
                  <span className="birthday-input-shell__body">
                    <span className="birthday-input-shell__label">手动输入生日</span>
                    <input
                      id="birthday"
                      className="birthday-input"
                      type="text"
                      inputMode="numeric"
                      placeholder="YYYY-MM-DD"
                      value={draftBirthday}
                      onChange={(event) => {
                        setDraftBirthday(formatBirthdayDraft(event.target.value))
                        setError('')
                      }}
                    />
                  </span>
                </label>

                <div className="control-rail__actions">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => {
                      setDraftBirthday(DEMO_BIRTHDAY)
                      setError('')
                    }}
                  >
                    用示例试试
                  </button>
                  <button className="primary-button" type="submit">
                    获取纪念日
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
              {error ? <p className="error-copy">{error}</p> : null}
            </motion.form>
          </div>

          <motion.aside
            className="landing-preview"
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="landing-preview__rings" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
            </div>
            <span className="tone-pill tone-pill--rose">Result Preview</span>
            <strong>05</strong>
            <h2>五个最近的纪念日，会在下一页依次亮起。</h2>
            <p>下一场生日、整岁节点、千日与万日纪念，都会按离今天的远近重新排序。</p>
          </motion.aside>
        </motion.section>
      </div>
    </main>
  )
}
