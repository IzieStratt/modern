import { doc, onSnapshot, type DocumentData, type Query, type QuerySnapshot } from 'firebase/firestore'
import { useMemo, useSyncExternalStore } from 'react'
import { db } from '../lib/firebase'
import { liveSource, retryFailed, type LiveState } from './liveCache'

export { resetLive, retryFailed, type LiveState } from './liveCache'

if (typeof window !== 'undefined') {
  let last = 0
  window.addEventListener('focus', () => {
    if (Date.now() - last < 20_000) return
    last = Date.now()
    retryFailed()
  })
}

const IDLE: LiveState<never> = { data: undefined, error: null, loading: false }
const disabled = { getSnapshot: () => IDLE, subscribe: () => () => {} }

/** Live single document at `path` (null while signed out / not needed). */
export function useLiveDoc<T>(path: string | null): LiveState<T | null> {
  const source = useMemo(() => path ? liveSource<T | null>(`doc:${path}`, (emit) =>
    onSnapshot(
      doc(db, path),
      (snap) => emit({
        data: snap.exists() ? ({ id: snap.id, ...snap.data({ serverTimestamps: 'estimate' }) } as T) : null,
        error: null,
        loading: false,
      }),
      (error) => emit({ data: null, error, loading: false }),
    ),
  ) : disabled, [path])
  return useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
}

// Also used outside React to subscribe to many weeks as a single batched feed.
export function liveQuery<T>(
  key: string,
  makeQuery: () => Query<DocumentData>,
  map?: (snap: QuerySnapshot<DocumentData>) => T[],
) {
  return liveSource<T[]>(`q:${key}`, (emit) =>
    onSnapshot(
      makeQuery(),
      (snap) => emit({
        data: map ? map(snap) : snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T),
        error: null,
        loading: false,
      }),
      (error) => emit({ data: [], error, loading: false }),
    ),
  )
}

/** Live query. `key` must uniquely identify the query and mapping. */
export function useLiveQuery<T>(
  key: string | null,
  makeQuery: () => Query<DocumentData>,
  map?: (snap: QuerySnapshot<DocumentData>) => T[],
): LiveState<T[]> {
  // The query and mapper are derived from the key, so inline callbacks are safe.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const source = useMemo(() => key ? liveQuery(key, makeQuery, map) : disabled, [key])
  return useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
}

/**
 * Live query that also reports whether the result came only from the local
 * cache, which can have gaps. It re-emits when the server confirms the result.
 */
function liveQueryWithSource<T>(
  key: string,
  makeQuery: () => Query<DocumentData>,
  map: (snap: QuerySnapshot<DocumentData>) => T[],
) {
  return liveSource<{ items: T[]; fromCache: boolean }>(`qs:${key}`, (emit) =>
    onSnapshot(
      makeQuery(),
      { includeMetadataChanges: true },
      (snap) => emit({ data: { items: map(snap), fromCache: snap.metadata.fromCache }, error: null, loading: false }),
      (error) => emit({ data: { items: [], fromCache: false }, error, loading: false }),
    ),
  )
}

export function useLiveQueryWithSource<T>(
  key: string | null,
  makeQuery: () => Query<DocumentData>,
  map: (snap: QuerySnapshot<DocumentData>) => T[],
): LiveState<{ items: T[]; fromCache: boolean }> {
  // The query and mapper are derived from the key, so inline callbacks are safe.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const source = useMemo(() => key ? liveQueryWithSource(key, makeQuery, map) : disabled, [key])
  return useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
}
