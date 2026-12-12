import {
  doc,
  onSnapshot,
  type DocumentData,
  type DocumentSnapshot,
  type Query,
  type QuerySnapshot,
} from 'firebase/firestore'
import { useCallback, useSyncExternalStore } from 'react'
import { db } from '../lib/firebase'

/**
 * A tiny shared cache of Firestore realtime listeners. Every component that
 * asks for the same key shares one `onSnapshot`; the listener is torn down a
 * little after the last subscriber leaves so quick navigations stay instant.
 */

export type LiveState<T> = { data: T | undefined; error: Error | null; loading: boolean }

type Entry = {
  state: LiveState<unknown>
  listeners: Set<() => void>
  unsub: (() => void) | null
  refs: number
  teardown: ReturnType<typeof setTimeout> | null
  start: () => () => void
}

const entries = new Map<string, Entry>()
const IDLE: LiveState<never> = { data: undefined, error: null, loading: false }
const KEEP_ALIVE_MS = 45_000
const LOADING: LiveState<never> = { data: undefined, error: null, loading: true }

// Bumped whenever failed listeners are retried, so hand-rolled listeners
// (e.g. useFeed) can re-subscribe too.
let retryToken = 0
const retryListeners = new Set<() => void>()

/**
 * Firestore ends a listener for good once it's rejected (e.g. a "post to see"
 * week before you've posted, or a week that needs a key). Restart every failed
 * listener that's still in use — called after posting and when the tab regains focus.
 */
export function retryFailed() {
  for (const e of entries.values()) {
    if (!e.state.error || e.refs <= 0) continue
    e.unsub?.()
    e.state = { ...e.state, error: null, loading: true }
    e.unsub = e.start()
  }
  retryToken++
  retryListeners.forEach((l) => l())
}

export function useRetryToken() {
  return useSyncExternalStore(
    (l) => {
      retryListeners.add(l)
      return () => retryListeners.delete(l)
    },
    () => retryToken,
  )
}

if (typeof window !== 'undefined') {
  let last = 0
  window.addEventListener('focus', () => {
    // At most once every 20 s.
    if (Date.now() - last < 20_000) return
    last = Date.now()
    retryFailed()
  })
}

function getEntry(key: string, start: () => () => void): Entry {
  let e = entries.get(key)
  if (!e) {
    e = {
      state: { data: undefined, error: null, loading: true },
      listeners: new Set(),
      unsub: null,
      refs: 0,
      teardown: null,
      start,
    }
    entries.set(key, e)
  }
  return e
}

function emit(key: string, state: LiveState<unknown>) {
  const e = entries.get(key)
  if (!e) return
  e.state = state
  e.listeners.forEach((l) => l())
}

function subscribe(key: string, start: () => () => void, onChange: () => void) {
  const e = getEntry(key, start)
  e.listeners.add(onChange)
  e.refs++
  if (e.teardown) {
    clearTimeout(e.teardown)
    e.teardown = null
  }
  if (!e.unsub) e.unsub = e.start()
  return () => {
    e.listeners.delete(onChange)
    e.refs--
    if (e.refs <= 0) {
      // Failed entries aren't worth keeping: the next mount should try again.
      e.teardown = setTimeout(
        () => {
          e.unsub?.()
          entries.delete(key)
        },
        e.state.error ? 0 : KEEP_ALIVE_MS,
      )
    }
  }
}

function useLive<T>(key: string | null, start: (key: string) => () => void): LiveState<T> {
  const sub = useCallback(
    (onChange: () => void) => (key ? subscribe(key, () => start(key), onChange) : () => {}),
    // `start` is derived from `key`; re-subscribing on key change is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  // Reading must not create entries: only subscribe() does, so nothing is left without a teardown.
  const get = useCallback(() => (key ? ((entries.get(key)?.state ?? LOADING) as LiveState<T>) : IDLE), [key])
  return useSyncExternalStore(sub, get, get)
}

function docData<T>(snap: DocumentSnapshot<DocumentData>): T | null {
  return snap.exists() ? ({ id: snap.id, ...snap.data({ serverTimestamps: 'estimate' }) } as T) : null
}

/** Live single document at `path` (null while signed out / not needed). */
export function useLiveDoc<T>(path: string | null): LiveState<T | null> {
  return useLive<T | null>(path ? `doc:${path}` : null, (key) =>
    onSnapshot(
      doc(db, key.slice(4)),
      (snap) => emit(key, { data: docData<T>(snap), error: null, loading: false }),
      (error) => emit(key, { data: null, error, loading: false }),
    ),
  )
}

/** Live query. `key` must uniquely identify the query. */
export function useLiveQuery<T>(
  key: string | null,
  makeQuery: () => Query<DocumentData>,
  map?: (snap: QuerySnapshot<DocumentData>) => T[],
): LiveState<T[]> {
  return useLive<T[]>(key ? `q:${key}` : null, (k) =>
    onSnapshot(
      makeQuery(),
      (snap) =>
        emit(k, {
          data: map ? map(snap) : (snap.docs.map((d) => ({ id: d.id, ...d.data() })) as T[]),
          error: null,
          loading: false,
        }),
      (error) => emit(k, { data: [], error, loading: false }),
    ),
  )
}

/**
 * Live query that also reports whether the result came only from the local
 * cache, which can have gaps. It re-emits when the server confirms the result.
 */
export function useLiveQueryWithSource<T>(
  key: string | null,
  makeQuery: () => Query<DocumentData>,
  map: (snap: QuerySnapshot<DocumentData>) => T[],
): LiveState<{ items: T[]; fromCache: boolean }> {
  return useLive<{ items: T[]; fromCache: boolean }>(key ? `qs:${key}` : null, (k) =>
    onSnapshot(
      makeQuery(),
      { includeMetadataChanges: true },
      (snap) => emit(k, { data: { items: map(snap), fromCache: snap.metadata.fromCache }, error: null, loading: false }),
      (error) => emit(k, { data: { items: [], fromCache: false }, error, loading: false }),
    ),
  )
}

/** Drop every listener (used on sign-out). */
export function resetLive() {
  for (const e of entries.values()) {
    if (e.teardown) clearTimeout(e.teardown)
    e.unsub?.()
  }
  entries.clear()
}
