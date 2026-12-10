import { collection, getDocs, orderBy, query } from 'firebase/firestore'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../components/Icon'
import { useProfileWeeks, useUid } from '../data/hooks'
import type { MediaDoc } from '../data/types'
import { db } from '../lib/firebase'
import { hasModifier, isTyping, onButton, overlayOpen } from '../lib/keys'
import { useUI } from '../lib/ui'
import { currentWeekId, parseWeekId, toDate, weekIdOf, weekNumber } from '../lib/weeks'
import { Spinner } from './Login'
import './rewind.css'

type Mode = 'onthisweek' | 'shuffle' | 'date'
const SLIDE_MS = 5200

async function loadWeeks(uid: string, weeks: string[]) {
  const all = await Promise.all(
    weeks.map(async (w) => {
      const snap = await getDocs(query(collection(db, `users/${uid}/media/${w}/items`), orderBy('createdAt', 'asc')))
      return snap.docs.map((d) => ({ id: d.id, weekId: w, ...d.data() }) as MediaDoc)
    }),
  )
  return all.flat().filter((m) => m.fullSizeURL)
}

function pickRandom<T>(arr: T[], n: number) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

/** Weeks with the same displayed week number in earlier years. */
function sameWeekInPastYears(weeks: string[], now: string) {
  const n = weekNumber(now)
  const y = parseWeekId(now).year
  return weeks.filter((w) => parseWeekId(w).year < y && Math.abs(weekNumber(w) - n) <= 0).sort().reverse()
}

function nearestWeek(weeks: string[], target: string) {
  if (!weeks.length) return null
  const sorted = [...weeks].sort()
  let best = sorted[0]
  for (const w of sorted) if (w <= target) best = w
  return best
}

export function Rewind() {
  const uid = useUid()
  const navigate = useNavigate()
  const weeksQ = useProfileWeeks(uid)
  const allWeeks = useMemo(() => (weeksQ.data?.weeks ?? []).filter((w) => w !== currentWeekId()), [weeksQ.data])
  const [mode, setMode] = useState<Mode>('onthisweek')
  const [items, setItems] = useState<MediaDoc[] | null>(null)
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  const [playing, setPlaying] = useState(true)
  const [progress, setProgress] = useState(0)
  const [label, setLabel] = useState('On this week')
  const dateInput = useRef<HTMLInputElement>(null)
  const openViewer = useUI((s) => s.openViewer)
  const viewerOpen = useUI((s) => s.viewer != null)

  const loadReq = useRef(0)
  const load = useCallback(
    async (m: Mode, date?: Date) => {
      if (!uid) return
      // Only the latest request may land; slower earlier loads are dropped.
      const req = ++loadReq.current
      setItems(null)
      setIndex(0)
      setProgress(0)
      setMode(m)
      let weeks: string[] = []
      if (m === 'onthisweek') {
        weeks = sameWeekInPastYears(allWeeks, currentWeekId())
        setLabel('On this week')
        if (!weeks.length) {
          // Nothing from this week in past years: fall back to a shuffle.
          weeks = pickRandom(allWeeks, 4)
          setMode('shuffle')
          setLabel('Shuffle')
        }
      } else if (m === 'shuffle') {
        weeks = pickRandom(allWeeks, 5)
        setLabel('Shuffle')
      } else if (date) {
        const w = nearestWeek(allWeeks, weekIdOf(date))
        weeks = w ? [w] : []
        setLabel('Picked a date')
      }
      const media = await loadWeeks(uid, weeks).catch(() => [] as MediaDoc[])
      if (req !== loadReq.current) return
      setItems(m === 'shuffle' || weeks.length > 1 ? (m === 'shuffle' ? pickRandom(media, 40) : media) : media)
    },
    [uid, allWeeks],
  )

  const initialised = useRef(false)
  useEffect(() => {
    if (initialised.current || !weeksQ.isSuccess) return
    initialised.current = true
    load('onthisweek')
  }, [weeksQ.isSuccess, load])

  const count = items?.length ?? 0
  const go = useCallback(
    (delta: number) => {
      if (!count) return
      setDir(delta)
      setProgress(0)
      setIndex((i) => (i + delta + count) % count)
    },
    [count],
  )

  // Auto-advance. Progress lives in a ref so advancing never happens inside a
  // state updater (StrictMode runs those twice).
  const progressRef = useRef(0)
  useEffect(() => {
    progressRef.current = 0
  }, [index, items])
  useEffect(() => {
    if (!playing || !count || viewerOpen) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      progressRef.current += (t - last) / SLIDE_MS
      last = t
      if (progressRef.current >= 1) {
        progressRef.current = 0
        go(1)
      }
      setProgress(progressRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, count, go, viewerOpen])

  // Keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || viewerOpen || isTyping(e) || hasModifier(e) || overlayOpen()) return
      if (e.key === ' ' && onButton(e)) return
      if (e.key === 'ArrowRight' || e.key === 'l') go(1)
      else if (e.key === 'ArrowLeft' || e.key === 'h') go(-1)
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key === 's') load('shuffle')
      else if (e.key === 'Escape') navigate('/')
      else return
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, load, navigate, viewerOpen])

  const cur = items?.[index]
  const when = cur ? toDate(cur.memoryCreatedAt ?? cur.createdAt) : null
  const yearsAgo = when ? new Date().getFullYear() - when.getFullYear() : 0

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -60 || info.velocity.x < -400) go(1)
    else if (info.offset.x > 60 || info.velocity.x > 400) go(-1)
  }

  return (
    <div className="rewind">
      <AnimatePresence>
        {cur && <motion.div key={cur.id} className="rw-bg" style={{ backgroundImage: `url(${cur.fullSizeURL})` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />}
      </AnimatePresence>
      <div className="rw-vignette" />

      <header className="rw-head">
        <button className="icon-btn glass" onClick={() => navigate('/')} aria-label="Close rewind">
          <Icon name="close" size={20} stroke={2} />
        </button>
        <AnimatePresence mode="wait">
          <motion.div key={cur?.id ?? 'x'} className="rw-title" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
            <h1 className="display">{when ? when.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : 'Rewind'}</h1>
            <span>
              {label}
              {yearsAgo > 0 && mode === 'onthisweek' ? ` · ${yearsAgo} year${yearsAgo > 1 ? 's' : ''} ago` : ''}
              {cur?.locationName ? ` · ${cur.locationName}` : ''}
            </span>
          </motion.div>
        </AnimatePresence>
        <span style={{ width: 44 }} />
      </header>

      <div className="rw-stage">
        {items == null ? (
          <Spinner />
        ) : !items.length ? (
          <div className="rw-empty">
            <Icon name="rewind" size={44} stroke={1.2} />
            <h2 className="display">Nothing to rewind yet</h2>
            <p>Once you've posted for a few weeks, your past photos will play here.</p>
            <button className="pill solid" onClick={() => useUI.getState().openComposer()}>
              Add photos
            </button>
          </div>
        ) : (
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.img
              key={cur!.id}
              src={cur!.fullSizeURL}
              alt=""
              className="rw-photo"
              custom={dir}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d * 80, scale: 0.96, rotate: d * 2 }),
                center: { opacity: 1, x: 0, scale: 1, rotate: 0 },
                exit: (d: number) => ({ opacity: 0, x: d * -80, scale: 0.96, rotate: d * -2 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: 'spring', stiffness: 260, damping: 30 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.35}
              onDragEnd={onDragEnd}
              onDoubleClick={() => openViewer({ items: items!, index })}
              draggable={false}
            />
          </AnimatePresence>
        )}
        {!!count && (
          <>
            <button className="rw-nav prev" onClick={() => go(-1)} aria-label="Previous">
              <Icon name="chevron-left" size={26} />
            </button>
            <button className="rw-nav next" onClick={() => go(1)} aria-label="Next">
              <Icon name="chevron-right" size={26} />
            </button>
          </>
        )}
      </div>

      <footer className="rw-foot">
        <button className="icon-btn glass" onClick={() => load('shuffle')} aria-label="Shuffle (S)" title="Shuffle (S)">
          <Icon name="dice" size={20} />
        </button>
        <Dial count={count} index={index} progress={progress} playing={playing} onToggle={() => setPlaying((p) => !p)} onPick={(i) => { setDir(i > index ? 1 : -1); setIndex(i); setProgress(0) }} />
        <button className="icon-btn glass" onClick={() => dateInput.current?.showPicker?.() ?? dateInput.current?.click()} aria-label="Pick a date" title="Pick a date">
          <Icon name="calendar" size={20} />
        </button>
        <input
          ref={dateInput}
          type="date"
          className="rw-date"
          max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => e.target.valueAsDate && load('date', new Date(e.target.value + 'T12:00'))}
        />
      </footer>
      {mode !== 'onthisweek' && (
        <button className="rw-back pill ghost sm" onClick={() => load('onthisweek')}>
          On this week
        </button>
      )}
    </div>
  )
}

/** Radial tick dial: one tick per photo, the active one grows with playback progress. */
function Dial({ count, index, progress, playing, onToggle, onPick }: { count: number; index: number; progress: number; playing: boolean; onToggle: () => void; onPick: (i: number) => void }) {
  const ticks = Math.max(count, 1)
  const R = 46
  return (
    <div className="rw-dial">
      <svg viewBox="0 0 120 120" aria-hidden>
        {Array.from({ length: Math.min(ticks, 60) }, (_, i) => {
          const a = (i / Math.min(ticks, 60)) * Math.PI * 2 - Math.PI / 2
          const on = i === index
          const len = on ? 10 : 6
          const x1 = 60 + Math.cos(a) * R
          const y1 = 60 + Math.sin(a) * R
          const x2 = 60 + Math.cos(a) * (R + len)
          const y2 = 60 + Math.sin(a) * (R + len)
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              className={`rw-tick ${on ? 'on' : i < index ? 'past' : ''}`}
              onClick={() => onPick(i)}
            />
          )
        })}
        <circle cx="60" cy="60" r="38" className="rw-ring" />
        <circle cx="60" cy="60" r="38" className="rw-ring-prog" strokeDasharray={`${progress * 238.8} 238.8`} transform="rotate(-90 60 60)" />
      </svg>
      <button className="rw-play" onClick={onToggle} aria-label={playing ? 'Pause' : 'Play'}>
        <Icon name={playing ? 'pause' : 'play'} size={24} />
      </button>
      {count > 0 && (
        <span className="rw-count">
          {index + 1} / {count}
        </span>
      )}
    </div>
  )
}
