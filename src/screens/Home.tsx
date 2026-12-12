import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { Thumb } from '../components/Thumb'
import { WeekStrip, type StripItem } from '../components/WeekStrip'
import { markWeekSeen } from '../data/api'
import { isUnseen, nextSeenPoint, seenTime } from '../data/seen'
import {
  seenKey,
  useFeed,
  useFriendGroups,
  useProfileWeeks,
  useSeenState,
  useUid,
  useUser,
  useWeekMedia,
  type FeedEntry,
} from '../data/hooks'
import type { MediaDoc } from '../data/types'
import { toast, useUI } from '../lib/ui'
import { DAY_SHORT, currentWeekId, dayIndex, parseWeekId, shiftWeek, toDate, weekNumber, weekRangeLabel } from '../lib/weeks'
import './home.css'

export function toStrip(items: MediaDoc[]): StripItem[] {
  return items.map((m) => {
    const d = toDate(m.memoryType ? m.uploadedAt : m.createdAt)
    return {
      id: m.id,
      url: m.fullSizeURL,
      label: d ? DAY_SHORT[dayIndex(d)] : undefined,
      isVideo: !!m.videoURL,
    }
  })
}

export function Home() {
  const uid = useUid()
  const [params, setParams] = useSearchParams()
  const thisWeek = currentWeekId()
  const rawWeek = params.get('week')
  // Ignore malformed or future ?week= values rather than crashing on them.
  const weekId = rawWeek && /^\d{4}_\d{2}$/.test(rawWeek) && rawWeek <= thisWeek ? rawWeek : thisWeek
  const isCurrent = weekId === thisWeek
  const openViewer = useUI((s) => s.openViewer)
  const openComposer = useUI((s) => s.openComposer)
  const { data: mine, loading: mineLoading } = useWeekMedia(uid, weekId)
  const { accepted, loading: friendsLoading } = useFriendGroups()
  const { data: seen } = useSeenState()

  const visibleFriends = useMemo(() => accepted.filter((f) => !f.hasMutedInFeed).map((f) => f.id), [accepted])
  const mutedCount = accepted.length - visibleFriends.length
  const feed = useFeed(visibleFriends, weekId)

  const entries = useMemo(() => {
    const list = Object.values(feed).filter((e) => e.items.length > 0 || e.locked)
    const unseenCount = (e: FeedEntry) => {
      const t = uid ? seenTime(seen?.[seenKey(weekId, uid, e.uid)]) : 0
      return e.items.filter((m) => isUnseen(m, t)).length
    }
    const latest = (e: FeedEntry) => Math.max(0, ...e.items.map((m) => m.uploadedAt ?? 0))
    return list
      .map((e) => ({ ...e, unseen: unseenCount(e), latest: latest(e) }))
      .sort((a, b) => {
        if (a.locked !== b.locked) return a.locked ? 1 : -1
        if (!!a.unseen !== !!b.unseen) return a.unseen ? -1 : 1
        return b.latest - a.latest
      })
  }, [feed, seen, uid, weekId])

  const feedLoading = friendsLoading || Object.values(feed).some((e) => e.loading)
  const lockedAny = entries.some((e) => e.locked)

  // Latest feed and seen state, so a viewer that runs on to the next friend uses fresh data.
  const latestRef = useRef({ entries, seen })
  useEffect(() => {
    latestRef.current = { entries, seen }
  }, [entries, seen])
  // Seen points written this session, which the live seen doc may not reflect yet.
  const markedRef = useRef(new Map<string, number>())

  /** View `queue[start]`'s week, then run on through the rest of the queue in order. */
  const openFriends = useCallback(
    (queue: string[], start: number) => {
      const open = (from: number) => {
        const { entries, seen } = latestRef.current
        const viewable = (u: string) => entries.find((e) => e.uid === u && !e.locked && e.items.length)
        let pos = from
        while (pos < queue.length && !viewable(queue[pos])) pos++
        const entry = pos < queue.length ? viewable(queue[pos]) : undefined
        if (!entry) return
        const t = uid ? seenTime(seen?.[seenKey(weekId, uid, entry.uid)]) : 0
        const firstUnseen = entry.items.findIndex((m) => isUnseen(m, t))
        openViewer({
          items: entry.items,
          index: firstUnseen > 0 ? firstUnseen : 0,
          context: `Week ${weekNumber(weekId)}`,
          // Like Android, advance the seen point photo by photo and never move it back.
          onShow: (item) => {
            if (!uid) return
            const k = seenKey(weekId, uid, entry.uid)
            const at = nextSeenPoint(item, seenTime(latestRef.current.seen?.[k]), markedRef.current.get(k) ?? 0)
            if (at === null) return
            markedRef.current.set(k, at)
            markWeekSeen(weekId, entry.uid, at).catch(() => {
              if (markedRef.current.get(k) === at) markedRef.current.delete(k)
            })
          },
          onEnd: queue.slice(pos + 1).some(viewable) ? () => open(pos + 1) : undefined,
        })
      }
      open(start)
    },
    [openViewer, uid, weekId],
  )

  const go = (delta: number) => {
    const next = shiftWeek(weekId, delta)
    if (next > thisWeek) return
    setParams(next === thisWeek ? {} : { week: next })
  }

  // `[` / `]` step through weeks (dispatched by the global shortcut handler).
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })
  useEffect(() => {
    const onWeek = (e: Event) => goRef.current((e as CustomEvent<number>).detail)
    window.addEventListener('modern:week', onWeek)
    return () => window.removeEventListener('modern:week', onWeek)
  }, [])

  const viewable = entries.filter((e) => !e.locked && e.items.length)

  return (
    <div className="page-wrap wide home">
      <header className="home-head">
        <div className="home-title-row">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h1
              key={weekId}
              className="display home-title"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              Week {weekNumber(weekId)}
            </motion.h1>
          </AnimatePresence>
          <div className="home-weeknav">
            <button className="icon-btn" onClick={() => go(-1)} aria-label="Previous week" title="Previous week ([)">
              <Icon name="chevron-left" size={22} stroke={2} />
            </button>
            <button
              className="icon-btn"
              onClick={() => go(1)}
              disabled={isCurrent}
              aria-label="Next week"
              title="Next week (])"
              style={{ opacity: isCurrent ? 0.25 : 1 }}
            >
              <Icon name="chevron-right" size={22} stroke={2} />
            </button>
          </div>
          <div className="home-head-actions">
            <Link to="/albums" className="icon-btn home-mobile-only" aria-label="Albums">
              <Icon name="book" size={26} />
            </Link>
            <Link to="/messages" className="icon-btn home-mobile-only" aria-label="Messages">
              <Icon name="chat" size={26} />
            </Link>
          </div>
        </div>
        <p className="home-range">
          {weekRangeLabel(weekId)}
          {!isCurrent && (
            <button className="home-today" onClick={() => setParams({})}>
              Back to this week
            </button>
          )}
        </p>
      </header>

      <section className="home-mine">
        {mineLoading ? (
          <div className="home-strip-skel">
            {[0, 1, 2].map((i) => (
              <span key={i} className="skel" />
            ))}
          </div>
        ) : (
          <WeekStrip
            items={toStrip(mine ?? [])}
            size="lg"
            onOpen={(i) => openViewer({ items: mine ?? [], index: i, context: `Week ${weekNumber(weekId)}` })}
            onAdd={isCurrent ? () => openComposer() : undefined}
            emptyText="You didn't post this week"
          />
        )}
        {isCurrent && <OnThisWeek uid={uid} weekId={weekId} />}
      </section>

      {lockedAny && isCurrent && !(mine?.length ?? 0) && (
        <motion.button
          className="home-lockbar"
          onClick={() => openComposer()}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Icon name="lock" size={20} />
          <span>
            <b>Post to see</b> — add a photo from your week to unlock your friends' photos.
          </span>
          <Icon name="plus" size={20} stroke={2} />
        </motion.button>
      )}

      <section className="home-feed">
        {feedLoading && entries.length === 0 ? (
          <div className="home-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="fcard">
                <div className="fcard-who">
                  <span className="skel" style={{ width: 28, height: 28, borderRadius: 99 }} />
                  <span className="skel" style={{ width: 80, height: 14, borderRadius: 6 }} />
                </div>
                <div className="fcard-card skel" />
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="empty-state">
            <Icon name="friends" size={40} stroke={1.3} />
            <h3>{isCurrent ? 'Quiet week so far' : 'Nothing from this week'}</h3>
            <p>
              {accepted.length === 0
                ? 'Add friends to see their weeks here.'
                : "When your friends post this week, they'll show up here."}
            </p>
            {accepted.length === 0 && (
              <Link to="/friends" className="pill solid" style={{ marginTop: 12 }}>
                Find friends
              </Link>
            )}
          </div>
        ) : (
          <motion.div className="home-grid" layout>
            <AnimatePresence>
              {entries.map((e, i) => (
                <FriendCard
                  key={e.uid}
                  entry={e}
                  unseen={e.unseen}
                  index={i}
                  onOpen={() => openFriends(viewable.map((v) => v.uid), viewable.findIndex((v) => v.uid === e.uid))}
                  needsKey={!isCurrent}
                  onLocked={() => (isCurrent ? openComposer() : toast('Older weeks need a key from this friend.'))}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
        {mutedCount > 0 && (
          <p className="home-muted">
            {mutedCount} muted {mutedCount === 1 ? 'friend is' : 'friends are'} hidden · <Link to="/friends">Manage</Link>
          </p>
        )}
      </section>
    </div>
  )
}

function FriendCard({
  entry,
  unseen,
  index,
  onOpen,
  onLocked,
  needsKey,
}: {
  needsKey?: boolean
  entry: FeedEntry
  unseen: number
  index: number
  onOpen: () => void
  onLocked: () => void
}) {
  const { data: user } = useUser(entry.uid)
  const items = entry.items
  const [scrub, setScrub] = useState<number | null>(null)
  const cover = items.length ? items[scrub ?? items.length - 1] : null

  return (
    <motion.div
      className="fcard"
      layout
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: Math.min(index, 12) * 0.04, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <Link to={`/u/${entry.uid}`} className="fcard-who">
        <Avatar user={user} size={28} />
        <span>{user?.username ?? ''}</span>
      </Link>
      <motion.button
        className={`fcard-card ${entry.locked ? 'locked' : ''}`}
        onClick={entry.locked ? onLocked : onOpen}
        whileHover={{ y: -4 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 400, damping: 28 }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse' || items.length < 2) return
          const r = e.currentTarget.getBoundingClientRect()
          const f = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width))
          setScrub(Math.floor(f * items.length))
        }}
        onPointerLeave={() => setScrub(null)}
        aria-label={entry.locked ? `${user?.username}'s week is locked` : `Open ${user?.username}'s week`}
      >
        {entry.locked ? (
          <span className="fcard-lock">
            <Icon name="lock" size={30} stroke={1.6} />
            {needsKey ? (
              <>
                <Icon name="key" size={18} />
                <b>Needs a key</b>
                <small>Friends see older weeks with a key</small>
              </>
            ) : (
              <>
                <b>Post to see</b>
                <small>Share a photo from your week to unlock</small>
              </>
            )}
          </span>
        ) : (
          <>
            <AnimatePresence initial={false}>
              <motion.span
                key={cover?.id}
                className="fcard-img"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: scrub === null ? 0.4 : 0.12 }}
              >
                <Thumb src={cover?.fullSizeURL} />
              </motion.span>
            </AnimatePresence>
            {items.length > 1 && (
              <span className="fcard-ticks">
                {items.slice(0, 24).map((m, i) => (
                  <i key={m.id} className={i === (scrub ?? items.length - 1) ? 'on' : ''} />
                ))}
              </span>
            )}
            {unseen > 0 && (
              <motion.span
                className="badge-new fcard-badge"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20, delay: 0.2 }}
              >
                {unseen} new
              </motion.span>
            )}
            <span className="fcard-count">
              {items.length} {items.length === 1 ? 'photo' : 'photos'}
            </span>
          </>
        )}
      </motion.button>
    </motion.div>
  )
}

/** "This week in 2025" — your own photos from this week in past years. */
function OnThisWeek({ uid, weekId }: { uid: string | null; weekId: string }) {
  const { data } = useProfileWeeks(uid)
  const { year, week } = parseWeekId(weekId)
  const past = (data?.weeks ?? [])
    .filter((w) => {
      const p = parseWeekId(w)
      return p.week === week && p.year < year
    })
    .sort()
    .reverse()[0]
  const { data: items } = useWeekMedia(uid, past ?? null)
  const openViewer = useUI((s) => s.openViewer)
  if (!past || !items?.length) return null
  const y = parseWeekId(past).year
  return (
    <motion.button
      className="otw"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.02 }}
      onClick={() => openViewer({ items, index: 0, context: `This week in ${y}` })}
    >
      <span className="otw-stack">
        {items.slice(0, 3).map((m, i) => (
          <span key={m.id} style={{ transform: `rotate(${(i - 1) * 6}deg)`, zIndex: 3 - i }}>
            <Thumb src={m.fullSizeURL} />
          </span>
        ))}
      </span>
      <span className="otw-text">
        <small>This week in</small>
        <b className="display">{y}</b>
      </span>
    </motion.button>
  )
}
