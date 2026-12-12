import assert from 'node:assert/strict'
import test from 'node:test'
import { initialThreadWindow, threadUnread, threadWindow } from '../src/data/messages.ts'

const incoming = { type: 'text', senderId: 'friend', createdAt: 10 }
const friendship = { type: 'became_friends', createdAt: 20 }

test('a friendship alone never produces an unread dot', () => {
  assert.equal(threadUnread([friendship], 1, 'me', 0), 'more')
  assert.equal(threadUnread([friendship], 8, 'me', 0), false)
})

test('system and deleted events preserve the last real message’s unread state', () => {
  for (const type of ['system', 'became_friends', 'user_left', 'users_added', 'deleted']) {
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
