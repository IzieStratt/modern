import { useQuery } from '@tanstack/react-query'
import { collection, collectionGroup, getCountFromServer, getDocs, limit, orderBy, query, where, type QuerySnapshot } from 'firebase/firestore'
import { createContext, useContext, useMemo, useState, useSyncExternalStore } from 'react'
import { db } from '../lib/firebase'
import { profileWeeks, type MediaRef, feedbackBase, likeDocPath } from './api'
import { queryClient } from './client'
import { feedStore } from './feed'
import { liveQuery, useLiveDoc, useLiveQuery, useLiveQueryWithSource } from './live'
import { initialThreadWindow, secs, threadWindow } from './messages'
import type {
  ActivityDoc,
  CommentDoc,
  FriendDoc,
  JournalDoc,
  JournalMemberDoc,
  JournalNoteDoc,
  LikeDoc,
  MediaDoc,
  MessageDoc,
  PrivateSettings,
  SecondDegreeDoc,
  SuggestedUserState,
  SuggestionsDoc,
  ThreadDoc,
  UserDoc,
  UserInfoDoc,
  UserJournalDoc,
  UserThreadDoc,
} from './types'

// App owns the single Firebase auth observer for this whole tree.
export const AccountContext = createContext<string | null>(null)

export function useUid() {
  return useContext(AccountContext)
}

// ───────────── Users ─────────────

export function useUser(uid: string | null | undefined) {
  return useLiveDoc<UserDoc>(uid ? `users/${uid}` : null)
}

export function useMe() {
  return useUser(useUid())
}

export function useUserInfo(uid: string | null | undefined) {
  return useLiveDoc<UserInfoDoc>(uid ? `users/${uid}/userInfo/default` : null)
}

export function usePrivateSettings() {
  const uid = useUid()
  return useLiveDoc<PrivateSettings & { id: string }>(uid ? `users/${uid}/settings/private` : null)
}

export function useBlocklist(): Set<string> {
  const uid = useUid()
  const { data } = useLiveDoc<Record<string, unknown>>(uid ? `users/${uid}/blocklist/users` : null)
  return useMemo(() => new Set(Object.keys(data ?? {}).filter((k) => k !== 'id')), [data])
}

export function usePostcardCredits() {
  const uid = useUid()
  return useLiveDoc<{ availableCredits?: number }>(uid ? `users/${uid}/settings/postcardCredits` : null)
}

export function useFriendLimit() {
  const uid = useUid()
  const { data } = useLiveDoc<{ maxNumberOfAcceptedOrOutboundFriends?: number }>(
    uid ? `users/${uid}/settings/friendRateLimits` : null,
  )
  return data?.maxNumberOfAcceptedOrOutboundFriends ?? 250
}

// ───────────── Friends ─────────────

export function useFriends() {
  const uid = useUid()
  return useLiveQuery<FriendDoc>(uid ? `friends:${uid}` : null, () => collection(db, `users/${uid}/friends`))
}

export function useFriendGroups() {
  const { data, loading, error } = useFriends()
  const blocked = useBlocklist()
  return useMemo(() => {
    const all = (data ?? []).filter((f) => !blocked.has(f.id))
    return {
      loading,
      error,
      byId: new Map(all.map((f) => [f.id, f])),
      accepted: all.filter((f) => f.status === 'accepted'),
      incoming: all
        .filter((f) => f.status === 'inboundRequestPending' && !f.requestHidden)
        .filter((f) => !f.inboundExpiresAt || f.inboundExpiresAt * 1000 > Date.now()),
      hiddenIncoming: all.filter((f) => f.status === 'inboundRequestPending' && f.requestHidden),
      outgoing: all.filter((f) => f.status === 'outboundRequestPending'),
      keysGiven: all.filter((f) => f.status === 'accepted' && f.hasGivenKey),
      keysReceived: all.filter((f) => f.status === 'accepted' && f.hasReceivedKey),
    }
  }, [data, loading, error, blocked])
}

export function useFriendSuggestions() {
  const uid = useUid()
  const combined = useLiveDoc<SuggestionsDoc>(uid ? `users/${uid}/findFriends/combinedFriendSuggestions` : null)
  const second = useLiveDoc<SecondDegreeDoc>(uid ? `users/${uid}/findFriends/secondDegreeConnections` : null)
  const state = useLiveDoc<SuggestedUserState>(uid ? `users/${uid}/findFriends/suggestedUserState` : null)
  const friends = useFriends()
  return useMemo(() => {
    const hidden = new Set(state.data?.hiddenSuggestedFriendIDs ?? [])
    const known = new Set((friends.data ?? []).map((f) => f.id))
    const seen = new Set<string>()
    const out: { uid: string; mutualFriendCount: number }[] = []
    const push = (s: { uid: string; mutualFriendCount?: number }) => {
      if (!s?.uid || s.uid === uid || hidden.has(s.uid) || known.has(s.uid) || seen.has(s.uid)) return
      seen.add(s.uid)
      out.push({ uid: s.uid, mutualFriendCount: s.mutualFriendCount ?? 0 })
    }
    combined.data?.suggestions?.forEach(push)
    second.data?.secondDegreeConnections?.forEach(push)
    return { data: out, loading: combined.loading || second.loading }
  }, [combined.data, second.data, state.data, friends.data, uid, combined.loading, second.loading])
}

export function useMutualFriends(uid: string | null | undefined) {
  return useQuery({
    queryKey: ['mutual', uid],
    enabled: !!uid,
    queryFn: async () => (await import('./api')).getMutualFriends(uid!),
    staleTime: 5 * 60_000,
  })
}

// ───────────── Media & weeks ─────────────

function withWeek(weekId: string) {
  return (snap: QuerySnapshot) =>
    snap.docs.map((d) => ({ id: d.id, weekId, ...d.data() }) as MediaDoc).filter((m) => m.fullSizeURL)
}

function weekQuery(uid: string, weekId: string) {
  return query(collection(db, `users/${uid}/media/${weekId}/items`), orderBy('createdAt', 'asc'))
}

function weekSource(uid: string, weekId: string) {
  return liveQuery(`week:${uid}:${weekId}`, () => weekQuery(uid, weekId), withWeek(weekId))
}

/** Rewind and Recap only need a snapshot. Reuse a live week if possible.
 * Otherwise deduplicate overlapping date ranges without starting new listeners. */
export async function loadWeeks(uid: string, weeks: string[]) {
  const results = await Promise.all(weeks.map(async (weekId) => {
    const live = weekSource(uid, weekId).getSnapshot()
    if (live.error) throw live.error
    if (live.data) return live.data
    return queryClient.fetchQuery({
      queryKey: ['weekMedia', uid, weekId],
      queryFn: async () => withWeek(weekId)(await getDocs(weekQuery(uid, weekId))),
      staleTime: 30_000,
      gcTime: 2 * 60_000,
      networkMode: 'always', // Firestore handles offline reads from its own cache.
      retry: false,
    })
  }))
  return results.flat()
}

/** Live media for one user's week, oldest first. */
export function useWeekMedia(uid: string | null | undefined, weekId: string | null | undefined) {
  return useLiveQuery<MediaDoc>(
    uid && weekId ? `week:${uid}:${weekId}` : null,
    () => weekQuery(uid!, weekId!),
    withWeek(weekId ?? ''),
  )
}

export function useProfileWeeks(uid: string | null | undefined) {
  return useQuery({
    queryKey: ['profileWeeks', uid],
    enabled: !!uid,
    queryFn: () => profileWeeks(uid!),
    staleTime: 2 * 60_000,
  })
}

export function useSeenState() {
  const uid = useUid()
  return useLiveDoc<Record<string, number>>(uid ? `users/${uid}/seenState/default` : null)
}

export function seenKey(weekId: string, viewer: string, owner: string) {
  return `seen_${weekId}_${viewer}_${owner}`
}

// ───────────── Likes & comments ─────────────

export function useMyLike(ref: MediaRef | null, uid: string | null) {
  return useLiveDoc<LikeDoc>(ref && uid ? likeDocPath(ref, uid) : null)
}

export function useComments(ref: MediaRef | null) {
  const base = ref ? feedbackBase(ref) : null
  return useLiveQuery<CommentDoc>(
    ref ? `comments:${base}:${ref.mediaId}` : null,
    () => query(collection(db, `${base}/receivedComments`), where('targetMediaId', '==', ref!.mediaId)),
    (snap) =>
      snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as CommentDoc)
        .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)),
  )
}

/** Comments plus whether they came from the local cache, which may miss newer ones. */
export function useCommentsWithSource(ref: MediaRef | null) {
  const base = ref ? feedbackBase(ref) : null
  return useLiveQueryWithSource<CommentDoc>(
    ref ? `comments-src:${base}:${ref.mediaId}` : null,
    () => query(collection(db, `${base}/receivedComments`), where('targetMediaId', '==', ref!.mediaId)),
    (snap) =>
      snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as CommentDoc)
        .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)),
  )
}

export function useCommentLikes(ref: MediaRef | null) {
  const base = ref ? feedbackBase(ref) : null
  return useLiveQuery<{ id: string; uid: string; targetCommentId: string }>(
    ref ? `commentLikes:${base}:${ref.mediaId}` : null,
    () => query(collection(db, `${base}/commentLikes`), where('targetMediaId', '==', ref!.mediaId)),
  )
}

/** Likes on one media item — only readable by its owner. */
export function useMediaLikes(ref: MediaRef | null, enabled: boolean) {
  const base = ref ? feedbackBase(ref) : null
  return useLiveQuery<LikeDoc>(
    ref && enabled ? `likes:${base}:${ref.mediaId}` : null,
    () => query(collection(db, `${base}/receivedLikes`), where('targetMediaId', '==', ref!.mediaId)),
  )
}

// ───────────── Activity ─────────────

export function useActivity(n = 100) {
  const uid = useUid()
  return useLiveQuery<ActivityDoc>(uid ? `activity:${uid}:${n}` : null, () =>
    query(collection(db, `users/${uid}/activityItems`), orderBy('createdAt', 'desc'), limit(n)),
  )
}

export function useReceivedFeedback(kind: 'receivedComments' | 'receivedLikes', n = 60) {
  const uid = useUid()
  return useLiveQuery<CommentDoc & LikeDoc>(uid ? `${kind}:${uid}:${n}` : null, () =>
    query(collectionGroup(db, kind), where('targetMediaCreatorId', '==', uid), orderBy('createdAt', 'desc'), limit(n)),
  )
}

/** Media of mine I've been tagged in — via activity items. */
export function useRecentOwnMedia(n = 50) {
  const uid = useUid()
  return useLiveQuery<MediaDoc>(
    uid ? `ownMedia:${uid}:${n}` : null,
    () => query(collectionGroup(db, 'items'), where('creatorId', '==', uid), orderBy('createdAt', 'desc'), limit(n)),
    (snap) =>
      snap.docs.map((d) => {
        const weekId = d.ref.parent.parent?.id
        return { id: d.id, weekId, ...d.data() } as MediaDoc
      }),
  )
}

// ───────────── Albums ─────────────

export function useMyJournals() {
  const uid = useUid()
  return useLiveQuery<UserJournalDoc>(uid ? `myJournals:${uid}` : null, () => collection(db, `users/${uid}/journals`))
}

export function useJournal(id: string | null | undefined) {
  return useLiveDoc<JournalDoc>(id ? `journals/${id}` : null)
}

export function useJournalMedia(id: string | null | undefined) {
  return useLiveQuery<MediaDoc>(
    id ? `journalMedia:${id}` : null,
    () => query(collection(db, `journals/${id}/media`), orderBy('createdAt', 'asc')),
    (snap) => snap.docs.map((d) => ({ id: d.id, journalId: id!, ...d.data() }) as MediaDoc).filter((m) => m.fullSizeURL),
  )
}

/** Most recent uploads only — enough for album list recency and unseen dots. */
export function useJournalRecent(id: string | null | undefined, n = 12) {
  return useLiveQuery<MediaDoc>(
    id ? `journalRecent:${id}:${n}` : null,
    () => query(collection(db, `journals/${id}/media`), orderBy('uploadedAt', 'desc'), limit(n)),
    (snap) => snap.docs.map((d) => ({ id: d.id, journalId: id!, ...d.data() }) as MediaDoc),
  )
}

/** Server-side counts of an album's photos and members (no document reads). */
export function useJournalCounts(id: string | null | undefined) {
  return useQuery({
    queryKey: ['journalCounts', id],
    enabled: !!id,
    staleTime: 60_000,
    queryFn: async () => {
      const [media, members] = await Promise.all([
        getCountFromServer(collection(db, `journals/${id}/media`)),
        getCountFromServer(collection(db, `journals/${id}/members`)),
      ])
      return { photos: media.data().count, members: members.data().count }
    },
  })
}

export function useJournalMembers(id: string | null | undefined) {
  return useLiveQuery<JournalMemberDoc>(id ? `journalMembers:${id}` : null, () =>
    query(collection(db, `journals/${id}/members`), limit(200)),
  )
}

export function useJournalInvites(id: string | null | undefined) {
  return useLiveQuery<{ id: string; invitedBy?: string; displayName?: string }>(id ? `journalInvites:${id}` : null, () =>
    collection(db, `journals/${id}/invites`),
  )
}

export function useJournalNotes(id: string | null | undefined) {
  return useLiveQuery<JournalNoteDoc>(id ? `journalNotes:${id}` : null, () => collection(db, `journals/${id}/notes`))
}

export function useJournalSeen() {
  const uid = useUid()
  return useLiveDoc<Record<string, number>>(uid ? `users/${uid}/seenState/journals` : null)
}

// ───────────── Messages ─────────────

export function useMyThreads() {
  const uid = useUid()
  return useLiveQuery<UserThreadDoc>(uid ? `myThreads:${uid}` : null, () => collection(db, `users/${uid}/messageThreads`))
}

export function useThread(id: string | null | undefined) {
  return useLiveDoc<ThreadDoc>(id ? `messageThreads/${id}` : null)
}

export function useThreadMembers(id: string | null | undefined) {
  return useLiveQuery<{ id: string; isCreator?: boolean; isAdmin?: boolean }>(id ? `threadMembers:${id}` : null, () =>
    collection(db, `messageThreads/${id}/members`),
  )
}

const messagesQuery = (id: string, n: number) =>
  query(collection(db, `messageThreads/${id}/messages`), orderBy('createdAt', 'desc'), limit(n))

const mapMessages = (snap: QuerySnapshot) =>
  snap.docs
    .map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }), pending: d.metadata.hasPendingWrites }) as MessageDoc)
    .reverse()

export function useMessages(id: string | null | undefined, n = 60) {
  return useLiveQuery<MessageDoc>(id ? `messages:${id}:${n}` : null, () => messagesQuery(id!, n), mapMessages)
}

export function useReactions(id: string | null | undefined) {
  return useLiveDoc<Record<string, Record<string, string>>>(id ? `messageThreads/${id}/reactions/uidToReactions` : null)
}

export function useThreadSeen(id: string | null | undefined) {
  return useLiveDoc<Record<string, unknown>>(id ? `messageThreads/${id}/seenState/items` : null)
}

export function useTyping(id: string | null | undefined) {
  return useLiveDoc<Record<string, unknown>>(id ? `messageThreads/${id}/typingIndicator/items` : null)
}

export function useThreadSummary(ut: UserThreadDoc) {
  const me = useUid()
  const { data: seen, loading } = useThreadSeen(ut.id)
  const [window, setWindow] = useState(initialThreadWindow)
  const { data: result } = useLiveQueryWithSource<MessageDoc>(
    `messages:${ut.id}:${window.limit}`,
    () => messagesQuery(ut.id, window.limit),
    mapMessages,
  )
  const messages = result?.items
  const cutoff = Math.max(secs(ut.lastDeletedAt), secs(me && seen?.[me]))
  const next = me && !loading ? threadWindow(window, messages, me, cutoff, result?.fromCache) : window
  if (next !== window) setWindow(next)
  return { me, last: messages ? messages.at(-1) ?? null : next.last, unread: next.unread }
}

// ───────────── Feed (many friends' week media at once) ─────────────

/**
 * Live media for `weekId` from each of `uids`. Friends' weeks can be locked
 * ("post to see") — the backend then rejects the read and we flag `locked`.
 */
export function useFeed(uids: string[], weekId: string) {
  const key = uids.slice().sort().join(',')
  const store = useMemo(
    () => feedStore(key ? key.split(',') : [], (uid) => weekSource(uid, weekId)),
    [key, weekId],
  )
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}
