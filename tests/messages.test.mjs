import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_THREAD_WINDOW, initialThreadWindow, threadUnread, threadWindow } from '../src/data/messages.ts'

const incoming = { type: 'text', senderId: 'friend', createdAt: 10 }
const friendship = { type: 'became_friends', createdAt: 20 }

test('a friendship alone never produces an unread dot', () => {
  assert.equal(threadUnread([friendship], 1, 'me', 0), 'more')
  assert.equal(threadUnread([friendship], 8, 'me', 0), false)
})

test('friendship, leave and deleted events preserve the last real message’s unread state', () => {
  for (const type of ['became_friends', 'user_left', 'deleted']) {
    const event = { type, createdAt: 20 }
    assert.equal(threadUnread([incoming, event], 8, 'me', 9), true)
    assert.equal(threadUnread([incoming, event], 8, 'me', 10), false)
    assert.equal(threadUnread([event], 8, 'me', 0), false)
  }
})

test('the newest real message wins, including an outgoing reply', () => {
  const reply = { type: 'photo', senderId: 'me', createdAt: 15 }
  assert.equal(threadUnread([incoming], 1, 'me', 0), true)
  assert.equal(threadUnread([incoming, reply, friendship], 8, 'me', 0), false)
})

test('look back through full windows only until reaching the read or deletion cutoff', () => {
  const events = Array(8).fill(friendship)
  assert.equal(threadUnread(events, 8, 'me', 0), 'more')
  assert.equal(threadUnread([incoming, ...events], 16, 'me', 0), true)
  assert.equal(threadUnread(events, 8, 'me', 20), false)
})

test('widening a live query preserves the preview and unread dot until it resolves', () => {
  const first = threadWindow(initialThreadWindow, [incoming], 'me', 0)
  const wider = threadWindow(first, [friendship], 'me', 0)
  assert.deepEqual(wider, { limit: 8, last: friendship, unread: true })
  assert.equal(threadWindow(wider, undefined, 'me', 0), wider)
  const events = Array(8).fill(friendship)
  const doubled = threadWindow(wider, events, 'me', 0)
  assert.equal(doubled.limit, 16)
  assert.equal(threadWindow(doubled, [incoming, ...events], 'me', 0), doubled)
  assert.equal(threadWindow(doubled, [incoming, ...events], 'me', 10).unread, false)
})

test('a widened result served only from the local cache cannot settle the dot', () => {
  const wider = threadWindow(threadWindow(initialThreadWindow, [incoming], 'me', 0), [friendship], 'me', 0)
  assert.equal(wider.unread, true)
  // The cache is missing the reply sent from another device.
  const cached = threadWindow(wider, [incoming, friendship], 'me', 0, true)
  assert.equal(cached.unread, true)
  const reply = { type: 'text', senderId: 'me', createdAt: 15 }
  assert.equal(threadWindow(cached, [incoming, reply, friendship], 'me', 0, false).unread, false)
  // The first, single-message query still uses cached data so dots show offline.
  assert.equal(threadWindow(initialThreadWindow, [incoming], 'me', 0, true).unread, true)
})

test('looking back stops at the maximum window', () => {
  let window = initialThreadWindow
  for (let i = 0; i < 10 && window.limit < MAX_THREAD_WINDOW; i++)
    window = threadWindow(window, Array(window.limit).fill(friendship), 'me', 0)
  assert.equal(window.limit, MAX_THREAD_WINDOW)
  const settled = threadWindow(window, Array(MAX_THREAD_WINDOW).fill(friendship), 'me', 0)
  assert.equal(settled.limit, MAX_THREAD_WINDOW)
  assert.equal(settled.unread, false)
})

test('like Android, added-member and server system notes still count as unread', () => {
  for (const type of ['users_added', 'system']) {
    const note = { type, createdAt: 20 }
    assert.equal(threadUnread([note], 1, 'me', 0), true)
    assert.equal(threadUnread([note], 1, 'me', 20), false)
  }
})
