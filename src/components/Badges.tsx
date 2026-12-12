import { memo, useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { useActivity, useFriendGroups, useLastMessage, useMyThreads, useThreadSeen, useUid } from '../data/hooks'
import type { UserThreadDoc } from '../data/types'
import { toDate } from '../lib/weeks'

function readSeen(key: string) {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    return 0
  }
}

const secs = (v: unknown) => (toDate(v)?.getTime() ?? 0) / 1000

/** Counts for the nav: pending requests, new activity, unread chats. */
export function useBadges() {
  const location = useLocation()
  const { incoming } = useFriendGroups()
  const activity = useActivity(50)
  const me = useUid()
  const seenKey = `modern:activitySeenAt:${me}`
  // Fall back to the old unscoped key so upgrading doesn't re-badge everything.
  const [seenAt, setSeenAt] = useState(() => readSeen(seenKey) || readSeen('modern:activitySeenAt'))
  const onActivity = location.pathname.startsWith('/activity')
  const newest = secs(activity.data?.[0]?.createdAt)

  useEffect(() => {
    if (!onActivity || !newest || newest <= seenAt) return
    try {
      localStorage.setItem(seenKey, String(newest))
    } catch {
      /* private mode */
    }
    setSeenAt(newest)
  }, [onActivity, newest, seenAt, seenKey])

  const activityCount = onActivity ? 0 : (activity.data ?? []).filter((a) => secs(a.createdAt) > seenAt).length
  const [unread, setUnread] = useState<Record<string, boolean>>({})
  const threads = useMyThreads()
  // Count only threads that still exist, so a thread you've left can't stay "unread".
  const messages = (threads.data ?? []).filter((t) => unread[t.id]).length

  const report = useCallback((id: string, value: boolean) => {
    setUnread((prev) => (!!prev[id] === value ? prev : { ...prev, [id]: value }))
  }, [])
  const probes = (threads.data ?? []).map((t) => (
    <ThreadProbe key={t.id} ut={t} onChange={report} />
  ))

  return { badges: { friends: incoming.length, activity: activityCount, messages }, probes }
}

/** Invisible: subscribes to one thread's last message + seen state and reports unread. */
const ThreadProbe = memo(function ThreadProbe({ ut, onChange }: { ut: UserThreadDoc; onChange: (id: string, unread: boolean) => void }) {
  const me = useUid()
  const last = useLastMessage(ut.id)
  const { data: seen } = useThreadSeen(ut.id)
  const lastAt = last ? secs(last.createdAt) : 0
  const unread = !!last && !!me && last.senderId !== me && lastAt > secs(ut.lastDeletedAt) && secs(seen?.[me]) < lastAt
  useEffect(() => onChange(ut.id, unread), [ut.id, unread, onChange])
  return null
})
