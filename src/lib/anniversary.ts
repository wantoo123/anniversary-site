const MS_PER_DAY = 1000 * 60 * 60 * 24

export const STORAGE_KEY = 'warm-soft-anniversary-birthday'
export const DEMO_BIRTHDAY = '1998-06-15'

const FEATURED_DAY_MILESTONES = [
  100, 365, 520, 1000, 1314, 2000, 3000, 5000, 7777, 8888, 9999, 10000, 11111, 12345,
  15000, 18000, 20000, 22222, 25000, 30000,
]

export type AnniversaryTone = 'peach' | 'rose' | 'gold' | 'plum'

export type Anniversary = {
  id: string
  title: string
  subtitle: string
  dateLabel: string
  countdown: number
  tag: string
  note: string
  progress: number
  tone: AnniversaryTone
}

export type Summary = {
  totalDays: number
  ageYears: number
  nextThousandMilestone: number
}

export function startOfDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate())
}

export function parseInputDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) {
    return new Date(Number.NaN)
  }
  return new Date(year, month - 1, day)
}

function addDays(value: Date, days: number) {
  const clone = new Date(value)
  clone.setDate(clone.getDate() + days)
  return startOfDay(clone)
}

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function getBirthdayInYear(birthday: Date, year: number) {
  if (birthday.getMonth() === 1 && birthday.getDate() === 29 && !isLeapYear(year)) {
    return new Date(year, 1, 28)
  }
  return new Date(year, birthday.getMonth(), birthday.getDate())
}

function daysBetween(from: Date, to: Date) {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY)
}

function getAgeYears(birthday: Date, today: Date) {
  const thisYearBirthday = getBirthdayInYear(birthday, today.getFullYear())
  let age = today.getFullYear() - birthday.getFullYear()
  if (startOfDay(today).getTime() < startOfDay(thisYearBirthday).getTime()) {
    age -= 1
  }
  return Math.max(age, 0)
}

export function formatNumber(value: number) {
  return value.toLocaleString('zh-CN')
}

export function formatDate(value: Date) {
  return `${value.getFullYear()} 年 ${value.getMonth() + 1} 月 ${value.getDate()} 日`
}

export function describeCountdown(days: number) {
  if (days === 0) {
    return '就是今天'
  }
  if (days === 1) {
    return '还有 1 天'
  }
  return `还有 ${formatNumber(days)} 天`
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function getBirthdayProgress(birthday: Date, today: Date, nextBirthday: Date) {
  const thisYearBirthday = getBirthdayInYear(birthday, today.getFullYear())
  const lastBirthday =
    startOfDay(thisYearBirthday).getTime() <= startOfDay(today).getTime()
      ? thisYearBirthday
      : getBirthdayInYear(birthday, today.getFullYear() - 1)
  const cycle = Math.max(daysBetween(lastBirthday, nextBirthday), 1)
  const passed = clamp(daysBetween(lastBirthday, today), 0, cycle)
  return passed / cycle
}

function getMilestoneTone(days: number): AnniversaryTone {
  if (days >= 20000) {
    return 'plum'
  }
  if (days >= 10000) {
    return 'gold'
  }
  if (days >= 5000) {
    return 'rose'
  }
  return 'peach'
}

export function buildAnniversaries(birthdayValue: string) {
  const birthday = startOfDay(parseInputDate(birthdayValue))
  const today = startOfDay(new Date())

  if (Number.isNaN(birthday.getTime()) || birthday.getTime() > today.getTime()) {
    return {
      anniversaries: [] as Anniversary[],
      summary: null as Summary | null,
    }
  }

  const totalDays = daysBetween(birthday, today)
  const ageYears = getAgeYears(birthday, today)
  const nextThousandMilestone = Math.floor(totalDays / 1000) * 1000 + 1000
  const candidates: Anniversary[] = []
  const nextBirthday = (() => {
    const thisYearBirthday = getBirthdayInYear(birthday, today.getFullYear())
    return startOfDay(thisYearBirthday).getTime() >= today.getTime()
      ? thisYearBirthday
      : getBirthdayInYear(birthday, today.getFullYear() + 1)
  })()

  const upcomingAge = getAgeYears(birthday, nextBirthday)
  const birthdayCountdown = daysBetween(today, nextBirthday)

  candidates.push({
    id: `birthday-${nextBirthday.toISOString()}`,
    title:
      upcomingAge % 10 === 0 || [1, 18, 20, 21, 25].includes(upcomingAge)
        ? `迎来 ${upcomingAge} 岁生日`
        : '下一场生日',
    subtitle: `${formatDate(nextBirthday)}，会是新一岁的第一束光`,
    dateLabel: formatDate(nextBirthday),
    countdown: birthdayCountdown,
    tag: 'Birthday',
    note:
      birthdayCountdown === 0
        ? '今天值得被认真庆祝，给自己留一张新的时间切片。'
        : '一年一度的节点最柔软，也最适合把生活重新命名一次。',
    progress: getBirthdayProgress(birthday, today, nextBirthday),
    tone: 'rose',
  })

  const upcomingSpecialAges = Array.from({ length: 12 }, (_, index) => ageYears + index + 1)
    .filter((age) => age % 5 === 0 || [18, 20, 21].includes(age))
    .slice(0, 3)

  upcomingSpecialAges.forEach((age) => {
    const date = getBirthdayInYear(birthday, birthday.getFullYear() + age)
    const countdown = daysBetween(today, date)
    if (countdown <= birthdayCountdown) {
      return
    }

    candidates.push({
      id: `special-age-${age}`,
      title: `${age} 岁整生日`,
      subtitle: `${formatDate(date)}，是带着仪式感的年龄关口`,
      dateLabel: formatDate(date),
      countdown,
      tag: 'Age',
      note: '不是每个生日都要盛大，但整岁的到来总值得被安静地记住。',
      progress: clamp(ageYears / age, 0, 1),
      tone: 'gold',
    })
  })

  const rollingMilestones = Array.from({ length: 36 }, (_, index) => {
    const nextHundred = Math.floor(totalDays / 100) * 100 + 100
    return nextHundred + index * 100
  })

  const milestoneDays = Array.from(new Set([...FEATURED_DAY_MILESTONES, ...rollingMilestones]))
    .filter((days) => days > totalDays)
    .sort((left, right) => left - right)
    .slice(0, 20)

  milestoneDays.forEach((days) => {
    const date = addDays(birthday, days)
    const countdown = daysBetween(today, date)

    candidates.push({
      id: `days-${days}`,
      title: `出生第 ${formatNumber(days)} 天`,
      subtitle:
        days === 10000
          ? '第一万天是很多人会特别庆祝的经典节点'
          : `${formatDate(date)}，时间会把普通的一天酿成纪念日`,
      dateLabel: formatDate(date),
      countdown,
      tag: days >= 10000 ? 'Big Day' : 'Day Count',
      note:
        days === 1314
          ? '1314 天像一个温柔彩蛋，适合做成一句只对自己说的话。'
          : days === 10000
            ? '第一万天值得留下一份纪念，像给过去的自己写一封短信。'
            : `从出生到那一天，你会走过 ${formatNumber(Math.floor(days / 7))} 周的生活。`,
      progress: clamp(totalDays / days, 0, 1),
      tone: getMilestoneTone(days),
    })
  })

  const anniversaries = candidates
    .filter((item) => item.countdown >= 0)
    .sort((left, right) => left.countdown - right.countdown)
    .filter(
      (item, index, array) =>
        array.findIndex((candidate) => candidate.dateLabel === item.dateLabel) === index,
    )
    .slice(0, 5)

  return {
    anniversaries,
    summary: {
      totalDays,
      ageYears,
      nextThousandMilestone,
    },
  }
}

export function formatBirthdayDraft(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)

  if (digits.length <= 4) {
    return digits
  }

  if (digits.length <= 6) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`
  }

  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`
}
