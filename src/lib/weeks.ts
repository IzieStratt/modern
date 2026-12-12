// The backend buckets posts into Monday–Sunday weeks in local time, with ids
// like "2026_50". Week 1 is the week that contains 1 January (Locale.US week
// rules with Monday as first day) — *not* ISO-8601.

export type WeekId = string

const DAY = 86400000

function mondayOf(date: Date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** Monday of week 1 of `year` (the week containing Jan 1). */
function week1Monday(year: number) {
  return mondayOf(new Date(year, 0, 1))
}

export function weekIdOf(date: Date | number): WeekId {
  const d = typeof date === 'number' ? new Date(date) : date
  const mon = mondayOf(d)
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6)
  let year: number
  let week: number
  if (sun.getFullYear() !== mon.getFullYear() || (mon.getMonth() === 0 && mon.getDate() === 1)) {
    year = sun.getFullYear()
    week = 1
  } else {
    year = mon.getFullYear()
    week = Math.round((mon.getTime() - week1Monday(year).getTime()) / (7 * DAY)) + 1
  }
  return `${year}_${String(week).padStart(2, '0')}`
}

export function currentWeekId(): WeekId {
  return weekIdOf(new Date())
}

export function parseWeekId(id: WeekId): { year: number; week: number } {
  const [y, w] = id.split('_').map(Number)
  return { year: y, week: w }
}

/** Monday 00:00 local time of the given week. */
export function weekStart(id: WeekId): Date {
  const { year, week } = parseWeekId(id)
  const m = week1Monday(year)
  return new Date(m.getFullYear(), m.getMonth(), m.getDate() + (week - 1) * 7)
}

export function weekEnd(id: WeekId): Date {
  const s = weekStart(id)
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6, 23, 59, 59, 999)
}

/** The number shown to people ("Week 27") — the app displays the ISO week number. */
export function weekNumber(id: WeekId) {
  const s = weekStart(id)
  const thu = new Date(Date.UTC(s.getFullYear(), s.getMonth(), s.getDate() + 3))
  const jan1 = new Date(Date.UTC(thu.getUTCFullYear(), 0, 1))
  return Math.floor((thu.getTime() - jan1.getTime()) / DAY / 7) + 1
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

/** A friend's profile index may omit even weeks that are visible in the feed.
 * Include the four recent weeks, relying on the same per-week permissions. */
export function profileWeekIds(index: WeekId[] = [], current: WeekId, isMe: boolean) {
  const ids = new Set(index)
  ids.add(current)
  if (!isMe) {
    for (let i = 1; i < 4; i++) ids.add(shiftWeek(current, -i))
  }
  return [...ids].sort().reverse()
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
