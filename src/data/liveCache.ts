// One subscription per document or query. Idle entries stay live briefly for
// back navigation, with a cap so paging through weeks can't pin an entire feed.
export type LiveState<T> = { data: T | undefined; error: Error | null; loading: boolean }
type Listener = () => void
type Start<T> = (emit: (state: LiveState<T>) => void) => () => void
type Entry = {
  state: LiveState<unknown>
  listeners: Set<Listener>
  start: () => void
  stop: () => void
}
const entries = new Map<string, Entry>()
const idle = new Map<string, ReturnType<typeof setTimeout>>()
const KEEP_ALIVE_MS = 45_000
const MAX_IDLE = 256
const LOADING: LiveState<never> = { data: undefined, error: null, loading: true }

function activate(key: string) {
  clearTimeout(idle.get(key))
  idle.delete(key)
}

function evict(key: string) {
  activate(key)
  const entry = entries.get(key)
  entries.delete(key)
  entry?.stop()
}

export function liveSource<T>(key: string, start: Start<T>) {
  function getSnapshot(): LiveState<T> {
    return (entries.get(key)?.state ?? LOADING) as LiveState<T>
  }

  function subscribe(listener: Listener) {
    activate(key)
    let entry = entries.get(key)
    if (!entry) {
      const created: Entry = {
        state: LOADING,
        listeners: new Set(),
        stop: () => {},
        start() {
          created.stop = start((state) => {
            if (entries.get(key) !== created) return
            created.state = state
            created.listeners.forEach((notify) => notify())
          })
        },
      }
      entries.set(key, created)
      created.start()
      entry = created
    }
    entry.listeners.add(listener)
    return () => {
      if (!entry.listeners.delete(listener) || entry.listeners.size || entries.get(key) !== entry) return
      if (entry.state.error) return evict(key)
      idle.set(key, setTimeout(() => evict(key), KEEP_ALIVE_MS))
      if (idle.size > MAX_IDLE) evict(idle.keys().next().value!)
    }
  }

  return { getSnapshot, subscribe }
}

// Firestore terminates rejected queries. Retry those only, leaving healthy
// subscriptions (and their current snapshots) untouched.
export function retryFailed() {
  for (const [key, entry] of entries) {
    if (!entry.state.error) continue
    if (!entry.listeners.size) {
      evict(key)
      continue
    }
    entry.stop()
    entry.state = { ...entry.state, error: null, loading: true }
    entry.start()
    entry.listeners.forEach((notify) => notify())
  }
}

export function resetLive() {
  for (const key of entries.keys()) evict(key)
}
