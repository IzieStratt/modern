import { collection, getDocs, orderBy, query } from 'firebase/firestore'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { Thumb } from '../components/Thumb'
import { useMe, useProfileWeeks, useUid } from '../data/hooks'
import type { MediaDoc } from '../data/types'
import { errorMessage } from '../lib/errors'
import { db } from '../lib/firebase'
import { toast } from '../lib/ui'
import { currentWeekId, toDate, weekEnd, weekNumber, weekRangeLabel, weekStart } from '../lib/weeks'
import './recap.css'

type Range = 'week' | 'month' | 'year'
type Template = 'polaroid' | 'grid' | 'strip'
type Aspect = 'story' | 'feed' | 'square'

const SIZES: Record<Aspect, [number, number]> = { story: [1080, 1920], feed: [1080, 1350], square: [1080, 1080] }
const TEMPLATES: { id: Template; label: string }[] = [
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'grid', label: 'Collage' },
  { id: 'strip', label: 'Film strip' },
]

const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const dayFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

async function fetchWeeks(uid: string, weeks: string[]) {
  const all = await Promise.all(
    weeks.map(async (w) => {
      const snap = await getDocs(query(collection(db, `users/${uid}/media/${w}/items`), orderBy('createdAt', 'asc')))
      return snap.docs.map((d) => ({ id: d.id, weekId: w, ...d.data() }) as MediaDoc)
    }),
  )
  return all.flat().filter((m) => m.fullSizeURL && !m.videoURL)
}

const bitmapCache = new Map<string, Promise<ImageBitmap>>()
function loadBitmap(url: string) {
  let p = bitmapCache.get(url)
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`Couldn't load a photo (${r.status}).`)
        return r
      })
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
    // Don't remember failures, so the next render tries again.
    p.catch(() => bitmapCache.delete(url))
    bitmapCache.set(url, p)
  }
  return p
}

export function RecapSheet({ open, onClose, initialWeek }: { open: boolean; onClose: () => void; initialWeek?: string }) {
  const uid = useUid()
  const { data: me } = useMe()
  const { data: weeksData } = useProfileWeeks(open ? uid : null)
  const [range, setRange] = useState<Range>('week')
  const [weekId, setWeekId] = useState(initialWeek ?? currentWeekId())
  const [template, setTemplate] = useState<Template>('polaroid')
  const [aspect, setAspect] = useState<Aspect>('story')
  const [media, setMedia] = useState<MediaDoc[] | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [rendering, setRendering] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (open && initialWeek) {
      setWeekId(initialWeek)
      setRange('week')
    }
  }, [open, initialWeek])

  const anchor = weekStart(weekId)
  const { weeks, title, subtitle } = useMemo(() => {
    const all = weeksData?.weeks ?? []
    if (range === 'week')
      return { weeks: [weekId], title: `Week ${weekNumber(weekId)}`, subtitle: weekRangeLabel(weekId) }
    if (range === 'month') {
      const m = anchor.getMonth()
      const y = anchor.getFullYear()
      return {
        weeks: all.filter((w) => {
          const s = weekStart(w)
          const e = weekEnd(w)
          return (s.getFullYear() === y && s.getMonth() === m) || (e.getFullYear() === y && e.getMonth() === m)
        }),
        title: monthFmt.format(anchor).split(' ')[0],
        subtitle: String(y),
      }
    }
    const y = anchor.getFullYear()
    return { weeks: all.filter((w) => w.startsWith(`${y}_`)), title: String(y), subtitle: 'Year in photos' }
  }, [range, weekId, weeksData, anchor])

  // load photos for the range
  useEffect(() => {
    if (!open || !uid) return
    let cancelled = false
    setMedia(null)
    fetchWeeks(uid, weeks)
      .then((items) => {
        if (cancelled) return
        const y = anchor.getFullYear()
        const m = anchor.getMonth()
        const filtered = items.filter((it) => {
          const d = toDate(it.createdAt)
          if (!d || range === 'week') return true
          return range === 'month' ? d.getFullYear() === y && d.getMonth() === m : d.getFullYear() === y
        })
        setMedia(filtered)
        setPicked(filtered.slice(0, 9).map((m) => m.id))
      })
      .catch((err) => !cancelled && (toast(errorMessage(err), 'error'), setMedia([])))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, uid, weeks.join(','), range])

  const [renderError, setRenderError] = useState<string | null>(null)
  const chosen = useMemo(() => (media ?? []).filter((m) => picked.includes(m.id)), [media, picked])

  // render preview
  useEffect(() => {
    const canvas = canvasRef.current
    if (!open || !canvas || !chosen.length) return
    let cancelled = false
    setRendering(true)
    setRenderError(null)
    draw(canvas, { template, aspect, items: chosen, title, subtitle, username: me?.username ?? '' })
      .catch((err) => !cancelled && setRenderError(errorMessage(err, "Couldn't render the recap.")))
      .finally(() => !cancelled && setRendering(false))
    return () => {
      cancelled = true
    }
  }, [open, chosen, template, aspect, title, subtitle, me?.username])

  async function exportImage(share: boolean) {
    const canvas = canvasRef.current
    if (!canvas) return
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
    if (!blob) return
    const file = new File([blob], `recap-${title.toLowerCase().replace(/\s+/g, '-')}.jpg`, { type: 'image/jpeg' })
    if (share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: `${title} recap` }).catch(() => {})
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  const tIndex = TEMPLATES.findIndex((t) => t.id === template)

  return (
    <Sheet open={open} onClose={onClose} title="Recap" width={980} dark>
      <div className="recap">
        <div className="recap-preview">
          <motion.div
            className="recap-canvas-wrap"
            style={{ aspectRatio: `${SIZES[aspect][0]} / ${SIZES[aspect][1]}` }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) setTemplate(TEMPLATES[Math.min(TEMPLATES.length - 1, tIndex + 1)].id)
              if (info.offset.x > 60) setTemplate(TEMPLATES[Math.max(0, tIndex - 1)].id)
            }}
          >
            <canvas ref={canvasRef} />
            {renderError && <p className="recap-error" role="alert">{renderError}</p>}
            <AnimatePresence>
              {(rendering || media === null) && (
                <motion.span className="recap-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <span className="skel" />
                </motion.span>
              )}
            </AnimatePresence>
            {media && media.length === 0 && <span className="recap-none">No photos in this range</span>}
          </motion.div>
          <div className="recap-dots">
            {TEMPLATES.map((t) => (
              <button key={t.id} className={t.id === template ? 'on' : ''} onClick={() => setTemplate(t.id)} aria-label={t.label} />
            ))}
          </div>
        </div>
        <div className="recap-controls">
          <label className="recap-label">Time range</label>
          <div className="chips">
            {(['week', 'month', 'year'] as Range[]).map((r) => (
              <button key={r} className={`chip ${range === r ? 'on' : ''}`} onClick={() => setRange(r)}>
                {r === 'week' ? 'Week' : r === 'month' ? 'Month' : 'Year'}
              </button>
            ))}
          </div>
          {weeksData?.weeks?.length ? (
            <select className="field recap-select" value={weekId} onChange={(e) => setWeekId(e.target.value)}>
              {[...new Set([currentWeekId(), ...weeksData.weeks])]
                .sort()
                .reverse()
                .map((w) => (
                  <option key={w} value={w}>
                    {range === 'week'
                      ? `Week ${weekNumber(w)} · ${weekRangeLabel(w)}`
                      : range === 'month'
                        ? monthFmt.format(weekStart(w))
                        : weekStart(w).getFullYear()}
                  </option>
                ))}
            </select>
          ) : null}
          <label className="recap-label">Style</label>
          <div className="chips">
            {TEMPLATES.map((t) => (
              <button key={t.id} className={`chip ${template === t.id ? 'on' : ''}`} onClick={() => setTemplate(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <label className="recap-label">Size</label>
          <div className="chips">
            {(['story', 'feed', 'square'] as Aspect[]).map((a) => (
              <button key={a} className={`chip ${aspect === a ? 'on' : ''}`} onClick={() => setAspect(a)}>
                {a === 'story' ? 'Stories' : a === 'feed' ? 'Feed' : 'Square'}
              </button>
            ))}
          </div>
          <label className="recap-label">
            Photos <span className="muted">{picked.length} selected</span>
          </label>
          <div className="recap-picks scroll-y">
            {(media ?? []).map((m) => {
              const on = picked.includes(m.id)
              return (
                <button
                  key={m.id}
                  className={`recap-pick ${on ? 'on' : ''}`}
                  onClick={() =>
                    setPicked((p) => (on ? p.filter((x) => x !== m.id) : p.length >= 12 ? p : [...p, m.id]))
                  }
                >
                  <Thumb src={m.fullSizeURL} />
                  {on && (
                    <span className="recap-pick-n">{picked.indexOf(m.id) + 1}</span>
                  )}
                </button>
              )
            })}
          </div>
          <div className="recap-actions">
            <button className="pill ghost block" disabled={!chosen.length || rendering || !!renderError} onClick={() => exportImage(false)}>
              <Icon name="download" size={18} /> Download
            </button>
            <button className="pill solid block" disabled={!chosen.length || rendering || !!renderError} onClick={() => exportImage(true)}>
              <Icon name="share" size={18} /> Share
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

// ───────────────────────── Drawing ─────────────────────────

type DrawOpts = { template: Template; aspect: Aspect; items: MediaDoc[]; title: string; subtitle: string; username: string }

async function draw(canvas: HTMLCanvasElement, o: DrawOpts) {
  const [W, H] = SIZES[o.aspect]
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  await Promise.all([document.fonts.load('80px "DM Serif Display"'), document.fonts.load('600 32px "Inter Variable"')])
  const bitmaps = await Promise.all(o.items.map((m) => loadBitmap(m.fullSizeURL)))
  if (o.template === 'polaroid') drawPolaroid(ctx, W, H, bitmaps[0], o.items[0], o)
  else if (o.template === 'grid') drawGrid(ctx, W, H, bitmaps, o)
  else drawStrip(ctx, W, H, bitmaps, o)
}

function cover(ctx: CanvasRenderingContext2D, img: ImageBitmap, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s
  const sh = h / s
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

function grain(ctx: CanvasRenderingContext2D, W: number, H: number, alpha = 0.06) {
  const n = document.createElement('canvas')
  n.width = n.height = 256
  const nctx = n.getContext('2d')!
  const id = nctx.createImageData(256, 256)
  for (let i = 0; i < id.data.length; i += 4) {
    const v = Math.random() * 255
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v
    id.data[i + 3] = 255
  }
  nctx.putImageData(id, 0, 0)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = ctx.createPattern(n, 'repeat')!
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

function drawPolaroid(ctx: CanvasRenderingContext2D, W: number, H: number, img: ImageBitmap, m: MediaDoc, o: DrawOpts) {
  ctx.save()
  ctx.filter = 'blur(60px) brightness(0.55) saturate(1.2)'
  cover(ctx, img, -100, -100, W + 200, H + 200)
  ctx.restore()
  const fw = W * 0.78
  const pad = fw * 0.06
  const pw = fw - pad * 2
  const ph = Math.min(pw * 1.25, H * 0.62)
  const fh = ph + pad + pad * 3.2
  const fx = (W - fw) / 2
  const fy = (H - fh) / 2 - H * 0.03
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.45)'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 24
  ctx.fillStyle = '#ecebe4'
  ctx.fillRect(fx, fy, fw, fh)
  ctx.restore()
  cover(ctx, img, fx + pad, fy + pad, pw, ph)
  ctx.fillStyle = '#1b1b1b'
  ctx.font = `${Math.round(fw * 0.075)}px "DM Serif Display"`
  ctx.textBaseline = 'middle'
  ctx.fillText(o.title, fx + pad, fy + pad + ph + pad * 1.6)
  ctx.font = `500 ${Math.round(fw * 0.032)}px "Inter Variable"`
  ctx.fillStyle = '#6b6b6b'
  ctx.textAlign = 'right'
  ctx.fillText(m.locationName ?? o.subtitle, fx + fw - pad, fy + pad + ph + pad * 1.6)
  ctx.textAlign = 'left'
  grain(ctx, W, H)
  // footer
  const d = toDate(m.createdAt)
  ctx.fillStyle = 'rgba(255,255,255,.9)'
  ctx.font = `600 ${Math.round(W * 0.026)}px "Inter Variable"`
  const fy2 = H - H * 0.07
  ctx.fillText(o.username ? `@${o.username}` : '', W * 0.08, fy2)
  ctx.textAlign = 'center'
  ctx.fillText(d ? `${dayFmt.format(d)} · ${timeFmt.format(d)}` : '', W / 2, fy2)
  ctx.textAlign = 'right'
  ctx.fillText(o.subtitle, W * 0.92, fy2)
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(255,255,255,.35)'
  ctx.fillRect(W * 0.08, fy2 - H * 0.03, W * 0.84, 2)
}

function drawGrid(ctx: CanvasRenderingContext2D, W: number, H: number, imgs: ImageBitmap[], o: DrawOpts) {
  ctx.fillStyle = '#f4f2ea'
  ctx.fillRect(0, 0, W, H)
  const m = W * 0.06
  ctx.fillStyle = '#111'
  ctx.font = `${Math.round(W * 0.14)}px "DM Serif Display"`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(o.title, m, m + W * 0.11)
  ctx.font = `500 ${Math.round(W * 0.03)}px "Inter Variable"`
  ctx.fillStyle = '#777'
  ctx.fillText(o.subtitle, m, m + W * 0.17)
  const top = m + W * 0.22
  const bottom = H - m - W * 0.05
  const n = imgs.length
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3
  const rows = Math.ceil(n / cols)
  const g = W * 0.015
  const cw = (W - m * 2 - g * (cols - 1)) / cols
  const ch = (bottom - top - g * (rows - 1)) / rows
  imgs.forEach((img, i) => {
    const r = Math.floor(i / cols)
    const c = i % cols
    const rowCount = r === rows - 1 ? n - r * cols : cols
    const w = r === rows - 1 ? (W - m * 2 - g * (rowCount - 1)) / rowCount : cw
    const x = m + c * (w + g)
    const y = top + r * (ch + g)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, ch, W * 0.012)
    ctx.clip()
    cover(ctx, img, x, y, w, ch)
    ctx.restore()
  })
  ctx.fillStyle = '#999'
  ctx.font = `600 ${Math.round(W * 0.024)}px "Inter Variable"`
  ctx.fillText(o.username ? `@${o.username}` : '', m, H - m)
  grain(ctx, W, H, 0.04)
}

function drawStrip(ctx: CanvasRenderingContext2D, W: number, H: number, imgs: ImageBitmap[], o: DrawOpts) {
  ctx.fillStyle = '#0d0d0d'
  ctx.fillRect(0, 0, W, H)
  const sw = W * 0.62
  const sx = (W - sw) / 2
  const hole = sw * 0.045
  ctx.fillStyle = '#1c1a17'
  ctx.fillRect(sx, 0, sw, H)
  ctx.fillStyle = '#0d0d0d'
  for (let y = hole; y < H; y += hole * 2.2) {
    ctx.beginPath()
    ctx.roundRect(sx + hole * 0.5, y, hole, hole * 1.3, 3)
    ctx.roundRect(sx + sw - hole * 1.5, y, hole, hole * 1.3, 3)
    ctx.fill()
  }
  const frameW = sw - hole * 4.4
  const n = Math.min(imgs.length, 4)
  const gap = hole
  const frameH = Math.min(frameW * 1.15, (H * 0.84 - gap * (n - 1)) / n)
  const total = frameH * n + gap * (n - 1)
  let y = (H - total) / 2
  for (let i = 0; i < n; i++) {
    cover(ctx, imgs[i], sx + hole * 2.2, y, frameW, frameH)
    y += frameH + gap
  }
  ctx.save()
  ctx.translate(sx - W * 0.05, H / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = '#f4f2ea'
  ctx.textAlign = 'center'
  ctx.font = `${Math.round(W * 0.085)}px "DM Serif Display"`
  ctx.fillText(o.title, 0, 0)
  ctx.restore()
  ctx.save()
  ctx.translate(sx + sw + W * 0.07, H / 2)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#d8a24a'
  ctx.textAlign = 'center'
  ctx.font = `600 ${Math.round(W * 0.028)}px "Inter Variable"`
  ctx.fillText(`${o.subtitle}${o.username ? '  ·  @' + o.username : ''}`.toUpperCase(), 0, 0)
  ctx.restore()
  grain(ctx, W, H, 0.08)
}
