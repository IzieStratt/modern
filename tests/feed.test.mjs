import assert from 'node:assert/strict'
import test from 'node:test'
import { batchFeed, pendingFeed } from '../src/data/feed.ts'
import { profileWeekIds } from '../src/lib/weeks.ts'

test('an empty friend index still includes recent weeks across New Year', () => {
  assert.deepEqual(profileWeekIds([], '2026_02', false), ['2026_02', '2026_01', '2025_52', '2025_51'])
})

test('profile history is unique, newest first, and only adds this week for the owner', () => {
  const weeks = ['2026_29', '2026_49', '2026_49']
  assert.deepEqual(profileWeekIds(weeks, '2026_50', false), ['2026_50', '2026_49', '2026_48', '2026_47', '2026_29'])
  assert.deepEqual(profileWeekIds(weeks, '2026_50', true), ['2026_50', '2026_49', '2026_29'])
})

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 16)
  globalThis.cancelAnimationFrame = clearTimeout
  t.after(() => {
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
  })
  const snapshots = []
  const batch = batchFeed(pendingFeed(['a', 'b']), (entries) => snapshots.push(entries))
  return { ...batch, snapshots }
}

test('duplicate updates do not settle another friend, then live changes share a frame', (t) => {
  const { receive, snapshots } = setup(t)
  receive('a', [], false)
  receive('a', [{ id: 'one' }], false)
  t.mock.timers.tick(25)
  assert.equal(snapshots.length, 0)
  receive('b', [], true)
  t.mock.timers.tick(16)
  assert.equal(snapshots.length, 1)
  assert.equal(snapshots[0].b.locked, true)
  receive('a', [], false)
  receive('b', [], false)
  t.mock.timers.tick(400)
  assert.equal(snapshots.length, 2)
  assert.equal(snapshots[0].a.items.length, 1)
  assert.equal(snapshots[1].b.locked, false)
})

test('a slow friend does not block the grid, and leaving cancels pending work', (t) => {
  const { receive, cancel, snapshots } = setup(t)
  receive('a', [], false)
  t.mock.timers.tick(350)
  assert.equal(snapshots[0].b.loading, true)
  receive('b', [], true)
  t.mock.timers.tick(16)
  assert.equal(snapshots[1].b.loading, false)
  receive('a', [], true)
  cancel()
  t.mock.timers.tick(400)
  assert.equal(snapshots.length, 2)
})
