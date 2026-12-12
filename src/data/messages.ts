import { toDate } from '../lib/weeks.ts'
import type { MessageDoc } from './types'

const SYSTEM_TYPES = new Set(['system', 'became_friends', 'user_left', 'users_added'])
export const isSystem = (m: MessageDoc) => SYSTEM_TYPES.has(m.type)

/** Seconds since epoch (or 0) for any backend time value. */
export function secs(v: unknown): number {
  const d = toDate(v)
  return d ? d.getTime() / 1000 : 0
}

/** Best-known time of a message: server time, else the client's. */
export function msgTime(m: MessageDoc): number {
  return secs(m.createdAt) || m.clientCreatedAt || 0
}

/** Messages are oldest first. Only request more if the entire window was skipped. */
export function threadUnread(messages: MessageDoc[], limit: number, me: string, cutoff: number): boolean | 'more' {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (msgTime(message) <= cutoff) return false
    if (!isSystem(message) && message.type !== 'deleted') return message.senderId !== me
  }
  return messages.length === limit ? 'more' : false
}

export const initialThreadWindow = { limit: 1, last: null as MessageDoc | null, unread: false }

/** Keep the preview and previous dot while a wider query replaces the current one. */
export function threadWindow(
  previous: typeof initialThreadWindow,
  messages: MessageDoc[] | undefined,
  me: string,
  cutoff: number,
) {
  if (!messages) return previous
  const last = messages.at(-1) ?? null
  const unread = threadUnread(messages, previous.limit, me, cutoff)
  if (unread === 'more') return { limit: Math.max(8, previous.limit * 2), last, unread: previous.unread }
  if (last === previous.last && unread === previous.unread) return previous
  return { limit: previous.limit, last, unread }
}
