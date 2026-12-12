import assert from 'node:assert/strict'
import test from 'node:test'
import { feedStore } from '../src/data/feed.ts'
import { liveSource, resetLive, retryFailed } from '../src/data/liveCache.ts'

let n = 0
// A fake Firestore listener that records how often it was started and stopped.
function fake() {
  const key = `k${n++}`
  const calls = { starts: 0, stops: 0, emit: null }
  const source = liveSource(key, (emit) => {
    calls.starts++
    calls.emit = emit
    return () => calls.stops++
  })
  return { source, calls }
}

test('subscribers share one listener, and it outlives a quick remount', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  t.after(resetLive)
  const { source, calls } = fake()
  const a = source.subscribe(() => {})
  const b = source.subscribe(() => {})
  assert.equal(calls.starts, 1)
  calls.emit({ data: [1], error: null, loading: false })
  a()
  b()
  t.mock.timers.tick(10_000)
  const c = source.subscribe(() => {})
  assert.equal(calls.starts, 1)
  assert.deepEqual(source.getSnapshot().data, [1])
  c()
  t.mock.timers.tick(45_000)
  assert.equal(calls.stops, 1)
  assert.equal(source.getSnapshot().loading, true)
})

test('retrying restarts only failed listeners', (t) => {
  t.after(resetLive)
  const ok = fake()
  const failed = fake()
  ok.source.subscribe(() => {})
  let notified = 0
  failed.source.subscribe(() => notified++)
  ok.calls.emit({ data: ['kept'], error: null, loading: false })
  failed.calls.emit({ data: [], error: Object.assign(new Error('no'), { code: 'permission-denied' }), loading: false })
  retryFailed()
  assert.equal(ok.calls.starts, 1)
  assert.equal(failed.calls.starts, 2)
  assert.equal(failed.calls.stops, 1)
  assert.equal(failed.source.getSnapshot().loading, true)
  assert.equal(notified, 2)
  assert.deepEqual(ok.source.getSnapshot().data, ['kept'])
})

test('a late snapshot from before a reset is ignored', (t) => {
  t.after(resetLive)
  const { source, calls } = fake()
  source.subscribe(() => {})
  const stale = calls.emit
  resetLive()
  assert.equal(calls.stops, 1)
  stale({ data: ['old account'], error: null, loading: false })
  assert.equal(source.getSnapshot().data, undefined)
})

test('a feed seeded from warm weeks renders immediately and does not republish them', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 16)
  globalThis.cancelAnimationFrame = clearTimeout
  t.after(() => {
    resetLive()
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
  })
  const warm = fake()
  const keep = warm.source.subscribe(() => {})
  const items = [{ id: 'photo' }]
  warm.calls.emit({ data: items, error: null, loading: false })
  const cold = fake()
  const sources = { a: warm.source, b: cold.source }
  const store = feedStore(['a', 'b'], (uid) => sources[uid])
  assert.equal(store.getSnapshot().a.items, items)
  assert.equal(store.getSnapshot().a.loading, false)
  assert.equal(store.getSnapshot().b.loading, true)
  let published = 0
  const leave = store.subscribe(() => published++)
  assert.equal(warm.calls.starts, 1)
  t.mock.timers.tick(400)
  assert.equal(published, 0)
  cold.calls.emit({ data: [], error: Object.assign(new Error('locked'), { code: 'permission-denied' }), loading: false })
  t.mock.timers.tick(16)
  assert.equal(published, 1)
  assert.equal(store.getSnapshot().b.locked, true)
  leave()
  keep()
})
