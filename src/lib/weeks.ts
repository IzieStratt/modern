// The backend groups posts by ISO week (Monday-start) using ids like "2026_50".

export type WeekId = string

export function isoWeek(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return { year: d.getUTCFullYear(), week }
}

export function weekIdOf(date: Date | number): WeekId {
  const { year, week } = isoWeek(typeof date === 'number' ? new Date(date) : date)
  return `${year}_${String(week).padStart(2, '0')}`
}

export function currentWeekId(): WeekId {
  return weekIdOf(new Date())
}

export function parseWeekId(id: WeekId): { year: number; week: number } {
  const [y, w] = id.split('_').map(Number)
  return { year: y, week: w }
}

/** Monday 00:00 local time of the given ISO week. */
export function weekStart(id: WeekId): Date {
  const { year, week } = parseWeekId(id)
  const jan4 = new Date(year, 0, 4)
  const jan4Day = jan4.getDay() || 7
  const monday = new Date(year, 0, 4 - jan4Day + 1 + (week - 1) * 7)
  monday.setHours(0, 0, 0, 0)
  return monday
}

export function weekEnd(id: WeekId): Date {
  const s = weekStart(id)
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6, 23, 59, 59, 999)
}

export function weekNumber(id: WeekId) {
  return parseWeekId(id).week
}

const md = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const d = new Intl.DateTimeFormat(undefined, { day: 'numeric' })

/** "Jul 3 - 9" or "Jun 26 - Jul 2" */
export function weekRangeLabel(id: WeekId) {
  const s = weekStart(id)
  const e = weekEnd(id)
  const sameMonth = s.getMonth() === e.getMonth()
  const yearSuffix = s.getFullYear() !== new Date().getFullYear() ? `, ${e.getFullYear()}` : ''
  return `${md.format(s)} - ${sameMonth ? d.format(e) : md.format(e)}${yearSuffix}`
}

export function shiftWeek(id: WeekId, delta: number): WeekId {
  const s = weekStart(id)
  return weekIdOf(new Date(s.getFullYear(), s.getMonth(), s.getDate() + delta * 7 + 3))
}

export function weeksBetween(a: WeekId, b: WeekId) {
  return Math.round((weekStart(b).getTime() - weekStart(a).getTime()) / (7 * 86400000))
}

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** 0 = Monday */
export function dayIndex(date: Date) {
  return (date.getDay() + 6) % 7
}

/** Accepts seconds, milliseconds, Firestore Timestamp-ish, or Date. */
export function toDate(v: unknown): Date | null {
  if (v == null) return null
  if (v instanceof Date) return v
  if (typeof v === 'number') return new Date(v < 1e12 ? v * 1000 : v)
  if (typeof v === 'object' && v && 'toDate' in v && typeof (v as { toDate: unknown }).toDate === 'function')
    return (v as { toDate: () => Date }).toDate()
  if (typeof v === 'object' && v && 'seconds' in v) return new Date((v as { seconds: number }).seconds * 1000)
  if (typeof v === 'string') {
    const t = Date.parse(v)
    return Number.isNaN(t) ? null : new Date(t)
  }
  return null
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'narrow' })

export function timeAgo(v: unknown) {
  const date = toDate(v)
  if (!date) return ''
  const s = (date.getTime() - Date.now()) / 1000
  const abs = Math.abs(s)
  if (abs < 60) return 'now'
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(s / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(s / 86400), 'day')
  if (abs < 86400 * 30) return rtf.format(Math.round(s / (86400 * 7)), 'week')
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)
}

export function shortAgo(v: unknown) {
  const date = toDate(v)
  if (!date) return ''
  const s = (Date.now() - date.getTime()) / 1000
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`
  return `${Math.floor(s / (86400 * 7))}w`
}
