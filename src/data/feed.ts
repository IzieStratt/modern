import type { LiveState } from './liveCache'
import type { MediaDoc } from './types'

export type FeedEntry = { uid: string; items: MediaDoc[]; locked: boolean; loading: boolean }
type Feed = Record<string, FeedEntry>

type WeekSource = {
  getSnapshot: () => LiveState<MediaDoc[]>
  subscribe: (notify: () => void) => () => void
}

function isLocked(error: Error | null) {
  return !!error && 'code' in error && error.code === 'permission-denied'
}

export function pendingFeed(ids: string[], sources?: Map<string, WeekSource>): Feed {
  return Object.fromEntries(ids.map((uid) => {
    const state = sources?.get(uid)?.getSnapshot()
    return [uid, { uid, items: state?.data ?? [], locked: isLocked(state?.error ?? null), loading: state?.loading ?? true }]
  }))
}

// Seed the first render from any weeks already watched by Home or Profile.
// A snapshot can change between render and subscription, so check again then.
export function feedStore(ids: string[], sourceFor: (uid: string) => WeekSource) {
  const sources = new Map(ids.map((uid) => [uid, sourceFor(uid)]))
  let snapshot = pendingFeed(ids, sources)

  function subscribe(notify: () => void) {
    const batch = batchFeed(snapshot, (next) => {
      snapshot = next
      notify()
    })
    const unsubs = Array.from(sources, ([uid, source]) => {
      const update = () => {
        const { loading, data, error } = source.getSnapshot()
        if (!loading) batch.receive(uid, data ?? [], isLocked(error))
      }
      const unsubscribe = source.subscribe(update)
      update()
      return unsubscribe
    })
    return () => {
      batch.cancel()
      unsubs.forEach((unsubscribe) => unsubscribe())
    }
  }

  return { subscribe, getSnapshot: () => snapshot }
}

// Collect the first burst before sorting the grid. One slow listener
// mustn't hold up the whole feed. Later live changes share a frame.
export function batchFeed(initial: Feed, publish: (feed: Feed) => void) {
  const entries = { ...initial }
  let remaining = Object.values(entries).filter((entry) => entry.loading).length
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
    else if (entries[uid].items === items && entries[uid].locked === locked) return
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
