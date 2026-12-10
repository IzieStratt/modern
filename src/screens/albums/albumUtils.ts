import { COVER_GRADIENTS } from '../../data/api'
import type { CoverFont, JournalDoc, JournalMemberDoc, JournalNoteDoc, MediaDoc } from '../../data/types'
import { toDate } from '../../lib/weeks'

// ───────────── Cover look ─────────────

export type CoverLook = Pick<JournalDoc, 'name' | 'coverFont' | 'coverGradientVariant' | 'profilePhotoURL' | 'hideCoverName'>

export type FontSpec = { id: CoverFont; label: string; family: string; weight: number; scale: number; tracking?: string }

/** Cover fonts. `scale` is the title size in cqw (percent of cover width) for a short name. */
export const FONTS: FontSpec[] = [
  { id: 'roslindale', label: 'Roslindale', family: 'var(--font-display)', weight: 400, scale: 14, tracking: '-0.02em' },
  { id: 'chango', label: 'Chango', family: "'Chango', sans-serif", weight: 400, scale: 10.5 },
  { id: 'cedarville', label: 'Cedarville', family: "'Cedarville Cursive', cursive", weight: 400, scale: 14 },
  { id: 'mondwest', label: 'Mondwest', family: "'Silkscreen', monospace", weight: 400, scale: 10 },
  { id: 'rader', label: 'Rader', family: "'Bricolage Grotesque Variable', sans-serif", weight: 800, scale: 12.5, tracking: '-0.03em' },
]

export const fontOf = (f?: string | null): FontSpec => FONTS.find((x) => x.id === f) ?? FONTS[0]

export function titleSize(font: FontSpec, name: string): number {
  const n = name.trim().length
  const k = n <= 8 ? 1 : n <= 14 ? 0.86 : n <= 22 ? 0.72 : n <= 34 ? 0.6 : 0.5
  return +(font.scale * k).toFixed(2)
}

export function normHex(hex?: string | null): string {
  const h = (hex ?? '').replace(/^#/, '').slice(0, 6)
  return /^[0-9a-f]{6}$/i.test(h) ? h.toUpperCase() : COVER_GRADIENTS[0]
}

/** Mix a hex colour toward black (amt < 0) or white (amt > 0). */
export function shade(hex: string, amt: number): string {
  const h = normHex(hex)
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  const out = ch.map((c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt))
  return `#${out.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`
}

export const gradientOf = (hex?: string | null) =>
  `linear-gradient(160deg, ${shade(normHex(hex), 0.08)} 0%, #${normHex(hex)} 45%, ${shade(normHex(hex), -0.5)} 100%)`

// ───────────── Permissions ─────────────

export type Perms = {
  isCreator: boolean
  isAdmin: boolean
  isMember: boolean
  canEdit: boolean
  canShare: boolean
  canManage: boolean
}

export function permsOf(j: JournalDoc | null | undefined, me: JournalMemberDoc | undefined, uid: string | null): Perms {
  const isCreator = !!uid && (j?.creatorId === uid || !!me?.isCreator)
  const isAdmin = isCreator || !!me?.isAdmin
  const open = (p?: string) => p !== 'creator_only'
  return {
    isCreator,
    isAdmin,
    isMember: !!me || isCreator,
    canEdit: isAdmin || !!me?.canEdit || (!!me && open(j?.editPermission)),
    canShare: isAdmin || !!me?.canShare || (!!me && open(j?.sharingPermission)),
    canManage: isAdmin || !!me?.canManageMembership || (!!me && open(j?.manageMembershipPermission)),
  }
}

// ───────────── Time ─────────────

export const secOf = (v: unknown): number => {
  const d = toDate(v)
  const t = d ? d.getTime() / 1000 : 0
  return Number.isFinite(t) ? t : 0
}

export const mediaTime = (m: MediaDoc) => secOf(m.createdAt) || secOf(m.uploadedAt)

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function todayInput(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function parseInputDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d) : new Date()
}

// ───────────── Sections ─────────────

export type Granularity = 'day' | 'month' | 'year'

export type Section = {
  key: string
  start: number
  label: string
  notes: JournalNoteDoc[]
  media: MediaDoc[]
}

const DAY = 86400
const dayFmt = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
const monthFmt = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long' })

function bucketOf(t: number, g: Granularity): { key: string; start: number; label: string } {
  const d = new Date(t * 1000)
  const y = d.getFullYear()
  if (g === 'year') return { key: `${y}`, start: new Date(y, 0, 1).getTime(), label: `${y}` }
  if (g === 'month') {
    const s = new Date(y, d.getMonth(), 1)
    return { key: `${y}-${d.getMonth()}`, start: s.getTime(), label: monthFmt.format(s) }
  }
  const s = new Date(y, d.getMonth(), d.getDate())
  return { key: `${y}-${d.getMonth()}-${d.getDate()}`, start: s.getTime(), label: dayFmt.format(s) }
}

export function granularityFor(times: number[]): Granularity {
  if (!times.length) return 'day'
  const min = Math.min(...times)
  const max = Math.max(...times)
  const spanDays = (max - min) / DAY
  if (spanDays < 30) return 'day'
  if (spanDays > 730) {
    const months = new Set(times.map((t) => bucketOf(t, 'month').key))
    const spanMonths = Math.max(1, spanDays / 30.44)
    // Sparse: fewer than a third of the months spanned have anything in them.
    if (months.size / spanMonths < 0.34) return 'year'
  }
  return 'month'
}

/** Bucket media + (unpinned) notes into time sections, in the album's sort order. */
export function buildSections(
  media: MediaDoc[],
  notes: JournalNoteDoc[],
  order: 'newest_first' | 'oldest_first' = 'newest_first',
): Section[] {
  const dir = order === 'oldest_first' ? 1 : -1
  const times = [...media.map(mediaTime), ...notes.map((n) => secOf(n.date))].filter((t) => t > 0)
  const g = granularityFor(times)
  const map = new Map<string, Section>()
  const get = (t: number) => {
    const b = bucketOf(t || Date.now() / 1000, g)
    let s = map.get(b.key)
    if (!s) map.set(b.key, (s = { ...b, notes: [], media: [] }))
    return s
  }
  for (const m of media) get(mediaTime(m)).media.push(m)
  for (const n of notes) get(secOf(n.date)).notes.push(n)
  const sections = [...map.values()].sort((a, b) => (a.start - b.start) * dir)
  for (const s of sections) {
    s.media.sort((a, b) => (mediaTime(a) - mediaTime(b)) * dir)
    s.notes.sort((a, b) => (secOf(a.date) - secOf(b.date)) * dir)
  }
  return sections
}

// ───────────── Justified rows ─────────────

export type JRow = { h: number; tiles: { m: MediaDoc; w: number }[]; full: boolean }

const aspectOf = (m: MediaDoc) => {
  const a = m.imageWidth && m.imageHeight ? m.imageWidth / m.imageHeight : 1
  return Math.max(0.45, Math.min(2.6, Number.isFinite(a) && a > 0 ? a : 1))
}

export function layoutRows(items: MediaDoc[], width: number, target: number, gap: number): JRow[] {
  if (width <= 0) return []
  const rows: JRow[] = []
  let cur: { m: MediaDoc; a: number }[] = []
  let sum = 0
  const flush = (full: boolean) => {
    if (!cur.length) return
    const avail = width - gap * (cur.length - 1)
    const h = full ? avail / sum : Math.min(target, avail / sum)
    const tiles = cur.map(({ m, a }) => ({ m, w: Math.floor(a * h) }))
    if (full) tiles[tiles.length - 1].w += avail - tiles.reduce((s, t) => s + t.w, 0)
    rows.push({ h: Math.round(h), tiles, full })
    cur = []
    sum = 0
  }
  for (const m of items) {
    const a = aspectOf(m)
    cur.push({ m, a })
    sum += a
    if (sum * target + gap * (cur.length - 1) >= width) flush(true)
  }
  flush(false)
  return rows
}
