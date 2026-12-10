import { useQueries, useQuery } from '@tanstack/react-query'
import { doc, getDoc, onSnapshot } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { getUser } from '../../data/api'
import type { MediaDoc, MessageDoc, ThreadDoc, UserDoc } from '../../data/types'
import { db } from '../../lib/firebase'
import { toDate } from '../../lib/weeks'

export const QUICK_REACTIONS = ['❤️', '😂', '😲', '😢', '😡', '👍'] as const

/** Seconds since epoch (or 0) for any backend time value. */
export function secs(v: unknown): number {
  const d = toDate(v)
  return d ? d.getTime() / 1000 : 0
}

/** Best-known time of a message: server time, else the client's. */
export function msgTime(m: MessageDoc): number {
  return secs(m.createdAt) || m.clientCreatedAt || 0
}

/**
 * Live thread docs for many ids at once (the inbox needs them all to sort).
 * Docs that are missing or forbidden come back as null.
 */
export function useThreadDocs(ids: string[]) {
  const key = useMemo(() => [...ids].sort().join(','), [ids])
  const [docs, setDocs] = useState<Record<string, ThreadDoc | null>>({})
  useEffect(() => {
    if (!key) return
    const unsubs = key.split(',').map((id) =>
      onSnapshot(
        doc(db, `messageThreads/${id}`),
        (snap) =>
          setDocs((d) => ({ ...d, [id]: snap.exists() ? ({ id: snap.id, ...snap.data() } as ThreadDoc) : null })),
        () => setDocs((d) => ({ ...d, [id]: null })),
      ),
    )
    return () => unsubs.forEach((u) => u())
  }, [key])
  const loading = ids.some((id) => !(id in docs))
  return { docs, loading }
}

/** One-shot user lookups (usernames don't change often), cached by react-query. */
export function useUsers(uids: string[]) {
  const results = useQueries({
    queries: uids.map((uid) => ({
      queryKey: ['msgUser', uid],
      queryFn: () => getUser(uid),
      staleTime: 10 * 60_000,
    })),
  })
  const sig = results.map((r) => (r.data ? `${r.data.id}:${r.data.username}:${r.data.profilePhotoURL}` : '-')).join('|')
  const idKey = uids.join(',')
  return useMemo(() => {
    const m = new Map<string, UserDoc>()
    results.forEach((r, i) => {
      if (r.data) m.set(uids[i], { ...r.data, id: uids[i] })
    })
    return m
    // `sig` captures everything that matters about `results`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, idKey])
}

export function displayName(u: UserDoc | undefined | null) {
  return u?.username || u?.fullName || 'Someone'
}

/** Thread title: its name, else the other members' usernames. */
export function threadTitle(thread: ThreadDoc | null | undefined, others: string[], users: Map<string, UserDoc>) {
  if (thread?.name?.trim()) return thread.name.trim()
  if (others.length === 0) return 'Just you'
  const names = others.map((u) => users.get(u)?.username).filter(Boolean) as string[]
  if (names.length === 0) return '…'
  if (names.length <= 3) return names.join(', ')
  return `${names.slice(0, 3).join(', ')} +${others.length - 3}`
}

export const isDirect = (t: ThreadDoc | null | undefined) => !!t?.canonicalThreadId

/** Short inbox preview line for a message. */
export function previewOf(m: MessageDoc, me: string | null, users: Map<string, UserDoc>, group: boolean) {
  const mine = m.senderId === me
  const who = displayName(users.get(m.senderId))
  const prefix = mine ? 'You: ' : group ? `${who}: ` : ''
  switch (m.type) {
    case 'text':
      return prefix + (m.text?.trim() || m.link?.url || 'Message')
    case 'photo':
      return prefix + 'Photo'
    case 'post':
      return mine ? 'You sent a post' : group ? `${who} sent a post` : 'Sent a post'
    case 'journal':
      return prefix + 'Shared an album'
    case 'profile':
      return prefix + 'Shared a profile'
    case 'system':
      return m.text ?? ''
    case 'became_friends':
      return 'You became friends'
    case 'user_left':
      return mine ? 'You left' : `${who} left`
    case 'users_added':
      return mine ? 'You added people' : `${who} added people`
    case 'deleted':
      return 'Message deleted'
    case 'video':
      return prefix + 'Video'
    default:
      return prefix + 'Message'
  }
}

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const dayFmtYear = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
export const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const fullFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function dayKey(s: number) {
  const d = new Date(s * 1000)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function dayLabel(s: number) {
  const d = new Date(s * 1000)
  const today = new Date()
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(today) - start(d)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return d.getFullYear() === today.getFullYear() ? dayFmt.format(d) : dayFmtYear.format(d)
}

export const fullTime = (s: number) => (s ? fullFmt.format(new Date(s * 1000)) : '')

/** Media doc behind a `post` message; null when it's gone or not visible to me. */
export function usePostMedia(m: MessageDoc) {
  const { postOwnerId: owner, postMediaId: id, postWeekId: week, postJournalId: journal } = m
  const path = !id
    ? null
    : journal
      ? `journals/${journal}/media/${id}`
      : owner && week
        ? `users/${owner}/media/${week}/items/${id}`
        : null
  return useQuery({
    queryKey: ['msgPost', path],
    enabled: !!path,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<MediaDoc | null> => {
      try {
        const snap = await getDoc(doc(db, path!))
        if (!snap.exists()) return null
        const data = { id: snap.id, ...snap.data() } as MediaDoc
        if (!data.fullSizeURL) return null
        return journal ? { ...data, journalId: journal } : { ...data, weekId: week }
      } catch {
        return null
      }
    },
  })
}

/** Load an image file, scale to ≤ maxEdge px on the long edge and re-encode as webp. */
export async function toWebp(file: Blob, maxEdge = 2048): Promise<{ blob: Blob; width: number; height: number }> {
  let source: CanvasImageSource
  let w: number
  let h: number
  let cleanup = () => {}
  try {
    const bmp = await createImageBitmap(file)
    source = bmp
    w = bmp.width
    h = bmp.height
    cleanup = () => bmp.close()
  } catch {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    await img.decode()
    source = img
    w = img.naturalWidth
    h = img.naturalHeight
    cleanup = () => URL.revokeObjectURL(url)
  }
  if (!w || !h) throw new Error("Couldn't read that image.")
  const scale = Math.min(1, maxEdge / Math.max(w, h))
  const width = Math.round(w * scale)
  const height = Math.round(h * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error("Couldn't process that image.")
  ctx.drawImage(source, 0, 0, width, height)
  cleanup()
  const encode = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q))
  let blob = await encode('image/webp', 0.86)
  // Browsers without a webp encoder silently return PNG; JPEG is far smaller.
  if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', 0.88)
  if (!blob) throw new Error("Couldn't encode that image.")
  return { blob, width, height }
}

export const imageFiles = (list: FileList | File[] | null | undefined) =>
  Array.from(list ?? []).filter((f) => f.type.startsWith('image/'))

const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|‍|️|\s)+$/u

/** 1–3 emoji and nothing else → render big without a bubble. */
export function isEmojiOnly(text: string | undefined) {
  if (!text || !EMOJI_ONLY.test(text)) return false
  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  const n = [...seg.segment(text.trim())].filter((s) => s.segment.trim()).length
  return n >= 1 && n <= 3
}

/** Per-thread unsent drafts (kept while the tab is open). */
export const drafts = new Map<string, string>()

const SYSTEM_TYPES = new Set(['system', 'became_friends', 'user_left', 'users_added'])
export const isSystem = (m: MessageDoc) => SYSTEM_TYPES.has(m.type)

export function replySnippet(m: MessageDoc | undefined) {
  if (!m) return 'Original message'
  switch (m.type) {
    case 'text':
      return m.text || m.link?.url || 'Message'
    case 'photo':
      return 'Photo'
    case 'post':
      return m.text ? `Post · ${m.text}` : 'Post'
    case 'journal':
      return 'Album'
    case 'profile':
      return 'Profile'
    case 'deleted':
      return 'Message deleted'
    default:
      return m.text || 'Message'
  }
}
