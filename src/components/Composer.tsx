import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { uploadToJournal, uploadToWeek } from '../data/api'
import { useUid, useWeekMedia } from '../data/hooks'
import { errorMessage } from '../lib/errors'
import { useUI, toast } from '../lib/ui'
import { currentWeekId, weekIdOf, weekStart } from '../lib/weeks'
import { Icon } from './Icon'
import { Sheet } from './Sheet'
import { Thumb } from './Thumb'
import './composer.css'

type Draft = {
  key: string
  file: File
  preview: string
  capturedAt: Date
  latitude?: number
  longitude?: number
  status: 'idle' | 'uploading' | 'done' | 'error'
  error?: string
  /** The posted photo's id, so the week's live list doesn't show it twice. */
  mediaId?: string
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

const sinceFmt = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' })

/** The posting screen, laid out like the app's "Add to Your Week": the week's strip, then a place to add photos. */
export function Composer() {
  const composer = useUI((s) => s.composer)
  const close = useUI((s) => s.closeComposer)
  const open = composer != null
  const albumId = composer?.albumId
  const uid = useUid()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  // Read by the paste and drop handlers, which outlive a render.
  const busyRef = useRef(false)
  useEffect(() => {
    busyRef.current = busy
  }, [busy])
  const week = currentWeekId()
  // Photos already in this week, shown before the new ones like the app's composer strip.
  const { data: posted } = useWeekMedia(open && !albumId ? uid : null, week)

  const add = useCallback(async (files: Iterable<File>) => {
    // Photos added mid-upload would be dropped when the composer closes.
    if (busyRef.current) {
      toast('Wait for these photos to finish posting.')
      return
    }
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    const skipped = [...files].filter((f) => f.type.startsWith('video/')).length
    if (skipped) toast('Video uploads need the mobile app — photos only here.')
    if (!list.length) return
    const next: Draft[] = []
    for (const file of list) {
      const exif = await readExif(file)
      next.push({ key: `d${++seq}`, file, preview: URL.createObjectURL(file), status: 'idle', ...exif })
    }
    // Posting may have started while the photos were being read.
    if (busyRef.current) {
      next.forEach((x) => URL.revokeObjectURL(x.preview))
      toast('Wait for these photos to finish posting.')
      return
    }
    setDrafts((d) => {
      // Keep what's already picked; only new photos past the limit are left out.
      const room = Math.max(0, MAX_FILES - d.length)
      if (next.length > room) {
        toast(`Up to ${MAX_FILES} photos at a time.`)
        next.slice(room).forEach((x) => URL.revokeObjectURL(x.preview))
      }
      // Capture order, so the strip and the posted week read oldest to newest.
      return [...d, ...next.slice(0, room)].sort((a, b) => +a.capturedAt - +b.capturedAt)
    })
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
  }

  function dismiss() {
    if (busy) return
    if (drafts.some((d) => d.status !== 'done') && drafts.length && !confirm('Any photos you picked will not be added.')) return
    reset()
    close()
  }

  const patch = (key: string, p: Partial<Draft>) => setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)))
  const remove = (key: string) =>
    setDrafts((ds) => {
      const d = ds.find((x) => x.key === key)
      if (d) URL.revokeObjectURL(d.preview)
      return ds.filter((x) => x.key !== key)
    })

  async function post() {
    busyRef.current = true
    setBusy(true)
    let ok = 0
    const queue = drafts.filter((d) => d.status !== 'done')
    for (const d of queue) {
      patch(d.key, { status: 'uploading', error: undefined })
      try {
        const img = await encode(d.file)
        const payload = { ...img, capturedAt: d.capturedAt, latitude: d.latitude, longitude: d.longitude }
        const media = albumId ? await uploadToJournal(albumId, payload) : await uploadToWeek(payload)
        patch(d.key, { status: 'done', mediaId: media.id })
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

  const pending = drafts.filter((d) => d.status !== 'done').length
  const failed = drafts.filter((d) => d.status === 'error')
  const memories = drafts.filter((d) => weekIdOf(d.capturedAt) !== week).length
  const postedNow = new Set(drafts.map((d) => d.mediaId))
  const existing = albumId ? [] : (posted ?? []).filter((m) => !postedNow.has(m.id))
  const choose = () => input.current?.click()

  return (
    <Sheet open={open} onClose={dismiss} width={720} bare>
      <div
        className={`composer ${over ? 'over' : ''}`}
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
          <button className="icon-btn" onClick={dismiss} aria-label="Close" disabled={busy}>
            <Icon name="back" size={24} stroke={2} />
          </button>
          <h2 className="cmp-title">{albumId ? 'Add to Album' : 'Add to Your Week'}</h2>
          <motion.button
            className="cmp-post"
            disabled={!pending || busy}
            onClick={post}
            whileTap={{ scale: 0.92 }}
            aria-label={busy ? 'Posting' : pending > 1 ? `Post ${pending} photos` : 'Post'}
            title={pending > 1 ? `Post ${pending} photos` : 'Post'}
          >
            {busy ? <span className="cmp-spin" /> : <Icon name="check" size={26} stroke={2.4} />}
          </motion.button>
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

        <div className="cmp-strip scroll-x">
          <div className="cmp-track">
            {existing.map((m) => (
              <span key={m.id} className="cmp-tile posted">
                <Thumb src={m.fullSizeURL} alt="" />
              </span>
            ))}
            <AnimatePresence initial={false}>
              {drafts.map((d) => (
                <motion.span
                  key={d.key}
                  layout
                  className={`cmp-tile ${d.status}`}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  title={d.error ?? (weekIdOf(d.capturedAt) !== week && !albumId ? 'Memory from an earlier week' : undefined)}
                >
                  <img src={d.preview} alt="" draggable={false} />
                  {d.status === 'uploading' && <span className="cmp-spin" />}
                  {d.status === 'done' && (
                    <span className="cmp-ok">
                      <Icon name="check" size={14} stroke={2.6} />
                    </span>
                  )}
                  {!albumId && weekIdOf(d.capturedAt) !== week && <span className="cmp-memory">Memory</span>}
                  {!busy && d.status !== 'done' && (
                    <button className="cmp-x" aria-label="Remove" onClick={() => remove(d.key)}>
                      <Icon name="close" size={12} stroke={2.6} />
                    </button>
                  )}
                </motion.span>
              ))}
            </AnimatePresence>
            {drafts.length < MAX_FILES && !busy && (
              <button className="cmp-tile add" onClick={choose} aria-label="Add photos">
                <Icon name="plus" size={30} stroke={2} />
              </button>
            )}
          </div>
        </div>
        {failed.length > 0 && (
          <p className="cmp-error">
            {failed.length === 1 ? failed[0].error : `${failed.length} photos failed to upload.`} Press ✓ to try again.
          </p>
        )}

        <button className="cmp-drop" onClick={choose} disabled={busy}>
          <motion.span className="cmp-drop-icon" animate={over ? { scale: 1.12, rotate: -4 } : { scale: 1, rotate: 0 }}>
            <Icon name="image" size={30} stroke={1.4} />
          </motion.span>
          <b>{albumId ? 'Drop photos here' : `Photos taken since ${sinceFmt.format(weekStart(week))}`}</b>
          <span className="muted">
            Drop them here, paste, or <u>choose from your computer</u>
          </span>
          {!albumId && (
            <span className="cmp-note muted">
              {memories > 0
                ? `${memories === drafts.length ? 'These were' : `${memories} of these were`} taken before this week and will appear as memories.`
                : 'Photos from earlier weeks are shared as memories.'}
            </span>
          )}
        </button>
      </div>
    </Sheet>
  )
}
