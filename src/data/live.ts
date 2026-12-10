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
      e.teardown = setTimeout(() => {
        e.unsub?.()
        entries.delete(key)
      }, KEEP_ALIVE_MS)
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
  const get = useCallback(() => (key ? (getEntry(key, () => start(key)).state as LiveState<T>) : IDLE), [key])
  return useSyncExternalStore(sub, get, get)
}

function docData<T>(snap: DocumentSnapshot<DocumentData>): T | null {
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as T) : null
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

/** Drop every listener (used on sign-out). */
export function resetLive() {
  for (const e of entries.values()) {
    if (e.teardown) clearTimeout(e.teardown)
    e.unsub?.()
  }
  entries.clear()
}
