import type { MediaDoc } from './types'

export type FeedEntry = { uid: string; items: MediaDoc[]; locked: boolean; loading: boolean }
type Feed = Record<string, FeedEntry>

export function pendingFeed(ids: string[]): Feed {
  return Object.fromEntries(ids.map((uid) => [uid, { uid, items: [], locked: false, loading: true }]))
}

// Collect the first burst before sorting the grid. One slow listener
// mustn't hold up the whole feed. Later live changes share a frame.
export function batchFeed(initial: Feed, publish: (feed: Feed) => void) {
  const entries = { ...initial }
  let remaining = Object.keys(entries).length
  let published = false
  let frame: number | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined

  function flush() {
    frame = undefined
    published = true
    publish({ ...entries })
  }

  function receive(uid: string, items: MediaDoc[], locked: boolean) {
    if (entries[uid].loading) remaining--
    entries[uid] = { uid, items, locked, loading: false }
    if (!published && remaining) {
      deadline ??= setTimeout(flush, 350)
    } else if (frame === undefined) {
      clearTimeout(deadline)
      frame = requestAnimationFrame(flush)
    }
  }

  function cancel() {
    clearTimeout(deadline)
    if (frame !== undefined) cancelAnimationFrame(frame)
  }

  return { receive, cancel }
}
