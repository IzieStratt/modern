import assert from 'node:assert/strict'
import test from 'node:test'
import { firstUnseenIndex, isUnseen, nextSeenPoint, photoTime, seenTime } from '../src/data/seen.ts'

test('weekly photos are compared by when they were taken, not uploaded', () => {
  const photo = { createdAt: 100, uploadedAt: 500 }
  // Android set the seen point to this photo's capture time.
  assert.equal(isUnseen(photo, 100), false)
  assert.equal(isUnseen(photo, 99), true)
})

test('a seen point Android rounded up to whole milliseconds still covers the photo', () => {
  const photo = { createdAt: 1765000000.1234 }
  assert.equal(isUnseen(photo, 1765000000.124), false)
  assert.equal(isUnseen(photo, 1765000000.123), false)
  assert.equal(isUnseen({ createdAt: 1765000000.126 }, 1765000000.124), true)
})

test('only numeric seen points count, like on Android', () => {
  assert.equal(seenTime(12.5), 12.5)
  assert.equal(seenTime({ seconds: 12 }), 0)
  assert.equal(seenTime('12'), 0)
  assert.equal(seenTime(undefined), 0)
})

test('photo times accept seconds or Firestore timestamps', () => {
  assert.equal(photoTime({ createdAt: 42.5 }), 42.5)
  assert.equal(photoTime({ createdAt: { seconds: 42 } }), 42)
  assert.equal(photoTime({ createdAt: undefined }), 0)
})

test('showing a photo advances the seen point only forward', () => {
  const photos = [{ createdAt: 10 }, { createdAt: 20 }, { createdAt: 30 }]
  // First view records the photo's own capture time.
  assert.equal(nextSeenPoint(photos[1], 0), 20)
  // Swiping back to an earlier, already covered photo writes nothing.
  assert.equal(nextSeenPoint(photos[0], 20), null)
  // Showing the same photo again writes nothing.
  assert.equal(nextSeenPoint(photos[1], 20), null)
  // A point stored by another device further ahead wins over this session's.
  assert.equal(nextSeenPoint(photos[2], 20, 35), null)
  assert.equal(nextSeenPoint(photos[2], 20, 25), 30)
})

test('the first unseen photo is found after the seen point, or -1 when all are seen', () => {
  const items = [{ createdAt: 10 }, { createdAt: 20 }, { createdAt: 30 }]
  assert.equal(firstUnseenIndex(items, 0), 0)
  assert.equal(firstUnseenIndex(items, 15), 1)
  assert.equal(firstUnseenIndex(items, 20), 2)
  assert.equal(firstUnseenIndex(items, 30), -1)
  assert.equal(firstUnseenIndex([], 0), -1)
})
