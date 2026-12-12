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

/**
 * Events Android passes over when deciding a thread's unread dot. Other system
 * events, such as "users_added" or server "system" notes, still count.
 */
const UNREAD_SKIPPED_TYPES = new Set(['became_friends', 'user_left', 'deleted'])

/** Messages are oldest first. Only request more if the entire window was skipped. */
export function threadUnread(messages: MessageDoc[], limit: number, me: string, cutoff: number): boolean | 'more' {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (msgTime(message) <= cutoff) return false
    if (!UNREAD_SKIPPED_TYPES.has(message.type)) return message.senderId !== me
  }
  return messages.length === limit ? 'more' : false
}

export const initialThreadWindow = { limit: 1, last: null as MessageDoc | null, unread: false }

/** Stop looking back past this many events; a thread this full of system events gets no dot. */
export const MAX_THREAD_WINDOW = 64

/**
 * Keep the preview and previous dot while a wider query replaces the current one.
 * A widened result served only from the local cache can have gaps (for example a
 * reply sent from another device), so it can ask for more but can't settle the dot.
 */
export function threadWindow(
  previous: typeof initialThreadWindow,
  messages: MessageDoc[] | undefined,
  me: string,
  cutoff: number,
  fromCache = false,
) {
  if (!messages) return previous
  const last = messages.at(-1) ?? null
  let unread = threadUnread(messages, previous.limit, me, cutoff)
  if (unread === 'more' && previous.limit < MAX_THREAD_WINDOW)
    return { limit: Math.min(MAX_THREAD_WINDOW, Math.max(8, previous.limit * 2)), last, unread: previous.unread }
  if (unread === 'more') unread = false
  if (fromCache && previous.limit > initialThreadWindow.limit) unread = previous.unread
  if (last === previous.last && unread === previous.unread) return previous
  return { limit: previous.limit, last, unread }
}
