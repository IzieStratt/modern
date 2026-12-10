import { AnimatePresence, motion, Reorder } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { mediaRefOf, postComment, uploadToJournal, uploadToWeek } from '../data/api'
import type { MediaDoc } from '../data/types'
import { errorMessage } from '../lib/errors'
import { useUI, toast } from '../lib/ui'
import { currentWeekId, weekIdOf, weekNumber, weekRangeLabel } from '../lib/weeks'
import { Icon } from './Icon'
import { Sheet } from './Sheet'
import './composer.css'

type Draft = {
  key: string
  file: File
  preview: string
  capturedAt: Date
  latitude?: number
  longitude?: number
  caption: string
  location: string
  status: 'idle' | 'uploading' | 'done' | 'error'
  error?: string
  /** Set once the photo itself is posted, so a retry only redoes the caption. */
  media?: MediaDoc
}

const MAX_EDGE = 2400
const MAX_FILES = 20

async function readExif(file: File) {
  try {
    const exifr = (await import('exifr')).default
    const out = await exifr.parse(file, { pick: ['DateTimeOriginal', 'CreateDate', 'latitude', 'longitude'], gps: true })
    const date: Date | undefined = out?.DateTimeOriginal ?? out?.CreateDate
    return {
      capturedAt: date instanceof Date && !isNaN(+date) ? date : new Date(file.lastModified),
      latitude: typeof out?.latitude === 'number' ? out.latitude : undefined,
      longitude: typeof out?.longitude === 'number' ? out.longitude : undefined,
    }
  } catch {
    return { capturedAt: new Date(file.lastModified) }
  }
}

/** Downscales to MAX_EDGE and re-encodes as WebP (JPEG where WebP encoding is unsupported). */
async function encode(file: File) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  let blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.88))
  if (!blob || blob.type !== 'image/webp') blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9))
  if (!blob) throw new Error("Couldn't process that image.")
  return { blob, width: w, height: h }
}

let seq = 0

export function Composer() {
  const composer = useUI((s) => s.composer)
  const close = useUI((s) => s.closeComposer)
  const open = composer != null
  const albumId = composer?.albumId
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const week = currentWeekId()

  const add = useCallback(async (files: Iterable<File>) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    const skipped = [...files].filter((f) => f.type.startsWith('video/')).length
    if (skipped) toast('Video uploads need the mobile app — photos only here.')
    if (!list.length) return
    const next: Draft[] = []
    for (const file of list) {
      const exif = await readExif(file)
      next.push({ key: `d${++seq}`, file, preview: URL.createObjectURL(file), caption: '', location: '', status: 'idle', ...exif })
    }
    setDrafts((d) => {
      const all = [...d, ...next].slice(0, MAX_FILES)
      if (d.length + next.length > MAX_FILES) toast(`Up to ${MAX_FILES} photos at a time.`)
      return all
    })
    setActive((a) => a ?? next[0]?.key ?? null)
  }, [])

  // Paste images anywhere while the composer is open.
  useEffect(() => {
    if (!open) return
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])]
      if (files.length) {
        e.preventDefault()
        add(files)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [open, add])

  // Files dropped onto the window (anywhere in the app) open the composer.
  useEffect(() => {
    const onDrop = (e: Event) => add((e as CustomEvent<File[]>).detail)
    window.addEventListener('modern:add-files', onDrop)
    return () => window.removeEventListener('modern:add-files', onDrop)
  }, [add])

  function reset() {
    drafts.forEach((d) => URL.revokeObjectURL(d.preview))
    setDrafts([])
    setActive(null)
  }

  function dismiss() {
    if (busy) return
    if (drafts.some((d) => d.status !== 'done') && drafts.length && !confirm('Discard these photos?')) return
    reset()
    close()
  }

  const patch = (key: string, p: Partial<Draft>) => setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)))
  const remove = (key: string) =>
    setDrafts((ds) => {
      const d = ds.find((x) => x.key === key)
      if (d) URL.revokeObjectURL(d.preview)
      const rest = ds.filter((x) => x.key !== key)
      if (active === key) setActive(rest[0]?.key ?? null)
      return rest
    })

  async function post() {
    setBusy(true)
    let ok = 0
    // Oldest first, so the week strip reads in capture order.
    const queue = drafts.filter((d) => d.status !== 'done')
    for (const d of queue) {
      patch(d.key, { status: 'uploading', error: undefined })
      try {
        let media = d.media
        if (!media) {
          const img = await encode(d.file)
          const payload = {
            ...img,
            capturedAt: d.capturedAt,
            locationName: d.location.trim() || undefined,
            latitude: d.latitude,
            longitude: d.longitude,
          }
          media = albumId ? await uploadToJournal(albumId, payload) : await uploadToWeek(payload)
          patch(d.key, { media })
        }
        if (d.caption.trim()) {
          try {
            await postComment(mediaRefOf(media), d.caption.trim(), media, true)
          } catch (err) {
            throw new Error(`Photo posted, but the caption failed: ${errorMessage(err, 'try again')}`)
          }
        }
        patch(d.key, { status: 'done' })
        ok++
      } catch (err) {
        patch(d.key, { status: 'error', error: errorMessage(err, 'Upload failed') })
      }
    }
    setBusy(false)
    if (ok === queue.length) {
      toast(ok === 1 ? 'Photo posted' : `${ok} photos posted`)
      reset()
      close()
    } else if (ok) toast(`${ok} posted, ${queue.length - ok} failed`, 'error')
  }

  const cur = drafts.find((d) => d.key === active)
  const memories = drafts.filter((d) => weekIdOf(d.capturedAt) !== week).length

  return (
    <Sheet open={open} onClose={dismiss} width={drafts.length ? 880 : 520} bare>
      <div
        className={`composer ${drafts.length ? 'has' : ''} ${over ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOver(false)
          add(e.dataTransfer.files)
        }}
      >
        <header className="cmp-head">
          <button className="icon-btn sm" onClick={dismiss} aria-label="Close" disabled={busy}>
            <Icon name="close" size={18} stroke={2} />
          </button>
          <div className="cmp-title">
            <b>{albumId ? 'Add to album' : `Week ${weekNumber(week)}`}</b>
            {!albumId && <span className="muted">{weekRangeLabel(week)}</span>}
          </div>
          <button className="pill solid sm" disabled={!drafts.length || busy} onClick={post}>
            {busy ? 'Posting…' : drafts.length > 1 ? `Post ${drafts.length}` : 'Post'}
          </button>
        </header>

        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) add(e.target.files)
            e.target.value = ''
          }}
        />

        {!drafts.length ? (
          <button className="cmp-drop" onClick={() => input.current?.click()}>
            <motion.span className="cmp-drop-icon" animate={over ? { scale: 1.12, rotate: -4 } : { scale: 1, rotate: 0 }}>
              <Icon name="image" size={34} stroke={1.4} />
            </motion.span>
            <b>Drop photos here</b>
            <span className="muted">or click to choose · paste works too</span>
            {!albumId && (
              <span className="cmp-note muted">
                Photos taken in earlier weeks are shared as <span className="badge-new">Memory</span>
              </span>
            )}
          </button>
        ) : (
          <div className="cmp-body">
            <div className="cmp-stage">
              <AnimatePresence mode="popLayout" initial={false}>
                {cur && (
                  <motion.img
                    key={cur.key}
                    src={cur.preview}
                    alt=""
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.22 }}
                  />
                )}
              </AnimatePresence>
              {cur && !albumId && weekIdOf(cur.capturedAt) !== week && <span className="cmp-memory">Memory · {cur.capturedAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
              {cur?.status === 'error' && <span className="cmp-err">{cur.error}</span>}
            </div>
            <aside className="cmp-side">
              <Reorder.Group axis="x" values={drafts} onReorder={setDrafts} className="cmp-tray">
                {drafts.map((d) => (
                  <Reorder.Item key={d.key} value={d} className={`cmp-tile ${d.key === active ? 'on' : ''} ${d.status}`} onClick={() => setActive(d.key)}>
                    <img src={d.preview} alt="" draggable={false} />
                    {d.status === 'uploading' && <span className="cmp-spin" />}
                    {d.status === 'done' && (
                      <span className="cmp-ok">
                        <Icon name="check" size={14} stroke={2.6} />
                      </span>
                    )}
                    {!busy && d.status !== 'done' && (
                      <button
                        className="cmp-x"
                        aria-label="Remove"
                        onClick={(e) => {
                          e.stopPropagation()
                          remove(d.key)
                        }}
                      >
                        <Icon name="close" size={11} stroke={2.6} />
                      </button>
                    )}
                  </Reorder.Item>
                ))}
                {drafts.length < MAX_FILES && !busy && (
                  <button className="cmp-tile add" onClick={() => input.current?.click()} aria-label="Add more">
                    <Icon name="plus" size={20} />
                  </button>
                )}
              </Reorder.Group>
              {cur && (
                <div className="cmp-fields">
                  <label className="cmp-label">Caption</label>
                  <textarea
                    className="field"
                    rows={3}
                    maxLength={500}
                    placeholder="Add a caption…"
                    value={cur.caption}
                    disabled={busy}
                    onChange={(e) => patch(cur.key, { caption: e.target.value })}
                  />
                  <label className="cmp-label">Location</label>
                  <div className="cmp-loc">
                    <Icon name="location" size={16} />
                    <input
                      className="field"
                      placeholder={cur.latitude != null ? 'Name this place' : 'Add a location'}
                      value={cur.location}
                      maxLength={80}
                      disabled={busy}
                      onChange={(e) => patch(cur.key, { location: e.target.value })}
                    />
                  </div>
                  {cur.latitude != null && <span className="muted cmp-gps">GPS from photo will be attached</span>}
                  <div className="cmp-meta muted">
                    <Icon name="calendar" size={14} />
                    Taken {cur.capturedAt.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </div>
                </div>
              )}
              {!albumId && memories > 0 && (
                <p className="muted cmp-hint">
                  {memories === drafts.length ? 'These were' : `${memories} of these were`} taken before this week and will appear as memories.
                </p>
              )}
            </aside>
          </div>
        )}
      </div>
    </Sheet>
  )
}
