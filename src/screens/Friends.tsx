import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { Sheet } from '../components/Sheet'
import {
  acceptFriend,
  cancelFriendRequest,
  hideSuggestion,
  inviteByPhone,
  rejectFriend,
  requestFriend,
  searchUsers,
  type SearchHit,
} from '../data/api'
import { useFriendGroups, useFriendLimit, useFriendSuggestions, useMe, useUid, useUser } from '../data/hooks'
import type { FriendDoc } from '../data/types'
import { COUNTRIES, guessCountry, toE164 } from '../lib/countries'
import { errorMessage } from '../lib/errors'
import { toast } from '../lib/ui'
import './friends.css'
import { useParamFlag } from '../lib/useParamFlag'

async function run(fn: () => Promise<unknown>, ok?: string) {
  try {
    await fn()
    if (ok) toast(ok)
  } catch (err) {
    toast(errorMessage(err), 'error')
  }
}

export function Friends() {
  const groups = useFriendGroups()
  const limit = useFriendLimit()
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<'friends' | 'requests' | 'suggested'>('friends')
  const [invite, setInvite] = useState(false)
  useParamFlag('invite', useCallback(() => setInvite(true), []))
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onFocus = () => searchRef.current?.focus()
    window.addEventListener('modern:focus-search', onFocus)
    return () => window.removeEventListener('modern:focus-search', onFocus)
  }, [])

  const requestCount = groups.incoming.length

  return (
    <div className="page-wrap wide friends">
      <PageHeader
        title="Friends"
        subtitle={`${groups.accepted.length} of ${limit} friends`}
        actions={
          <button className="pill" onClick={() => setInvite(true)}>
            <Icon name="user-plus" size={18} /> Invite
          </button>
        }
      />
      <label className="fr-search">
        <Icon name="search" size={20} />
        <input
          ref={searchRef}
          placeholder="Search by username or name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())}
        />
        {q && (
          <button className="icon-btn sm" onClick={() => setQ('')} aria-label="Clear">
            <Icon name="close" size={16} stroke={2} />
          </button>
        )}
        <kbd>/</kbd>
      </label>

      <AnimatePresence mode="wait" initial={false}>
        {q.trim() ? (
          <motion.div key="search" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <SearchResults q={q} byId={groups.byId} />
          </motion.div>
        ) : (
          <motion.div key="lists" className="fr-cols" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="fr-tabs chips">
              <button className={`chip ${tab === 'friends' ? 'on' : ''}`} onClick={() => setTab('friends')}>
                Friends
              </button>
              <button className={`chip ${tab === 'requests' ? 'on' : ''}`} onClick={() => setTab('requests')}>
                Requests {requestCount > 0 && <span className="fr-count">{requestCount}</span>}
              </button>
              <button className={`chip ${tab === 'suggested' ? 'on' : ''}`} onClick={() => setTab('suggested')}>
                Suggested
              </button>
            </div>
            <section className={`fr-main ${tab === 'friends' ? 'show' : ''}`}>
              <h3 className="section-title">
                Your friends <span className="muted">{groups.accepted.length}</span>
              </h3>
              {groups.loading ? (
                <SkeletonRows />
              ) : groups.accepted.length === 0 ? (
                <div className="empty-state">
                  <Icon name="friends" size={36} stroke={1.3} />
                  <h3>No friends yet</h3>
                  <p>Search above or invite people you know.</p>
                </div>
              ) : (
                <FriendList friends={groups.accepted} />
              )}
            </section>
            <aside className="fr-side">
              <section className={`fr-panel ${tab === 'requests' ? 'show' : ''}`}>
                <h3 className="section-title">
                  Requests <span className="muted">{requestCount}</span>
                </h3>
                {requestCount === 0 && groups.outgoing.length === 0 && <p className="muted fr-none">No pending requests.</p>}
                <div className="row-list">
                  <AnimatePresence initial={false}>
                    {groups.incoming.map((f) => (
                      <RequestRow key={f.id} friend={f} />
                    ))}
                  </AnimatePresence>
                </div>
                {groups.outgoing.length > 0 && (
                  <>
                    <h4 className="fr-sub">Sent</h4>
                    <div className="row-list">
                      <AnimatePresence initial={false}>
                        {groups.outgoing.map((f) => (
                          <SentRow key={f.id} friend={f} />
                        ))}
                      </AnimatePresence>
                    </div>
                  </>
                )}
                {groups.hiddenIncoming.length > 0 && (
                  <Link to="/settings/privacy" className="fr-hidden">
                    {groups.hiddenIncoming.length} hidden {groups.hiddenIncoming.length === 1 ? 'request' : 'requests'} <Icon name="arrow-right" size={14} />
                  </Link>
                )}
              </section>
              <section className={`fr-panel ${tab === 'suggested' ? 'show' : ''}`}>
                <Suggestions />
              </section>
            </aside>
          </motion.div>
        )}
      </AnimatePresence>
      <InviteSheet open={invite} onClose={() => setInvite(false)} />
    </div>
  )
}

function SkeletonRows() {
  return (
    <div className="row-list">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="row">
          <span className="skel" style={{ width: 44, height: 44, borderRadius: 99 }} />
          <span className="skel" style={{ width: 160, height: 16, borderRadius: 6 }} />
        </div>
      ))}
    </div>
  )
}

function FriendList({ friends }: { friends: FriendDoc[] }) {
  const [filter, setFilter] = useState('')
  return (
    <>
      {friends.length > 8 && (
        <input className="field fr-filter" placeholder="Filter friends" value={filter} onChange={(e) => setFilter(e.target.value)} />
      )}
      <div className="row-list fr-grid">
        {friends.map((f, i) => (
          <FriendRow key={f.id} friend={f} filter={filter} index={i} />
        ))}
      </div>
    </>
  )
}

function FriendRow({ friend, filter, index }: { friend: FriendDoc; filter: string; index: number }) {
  const { data } = useUser(friend.id)
  const navigate = useNavigate()
  const f = filter.trim().toLowerCase()
  if (f && !`${data?.username ?? ''} ${data?.fullName ?? ''}`.toLowerCase().includes(f)) return null
  return (
    <motion.div
      className="row fr-row"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 20) * 0.015 }}
    >
      <Link to={`/u/${friend.id}`} className="fr-row-link">
        <Avatar user={data} size={44} />
        <span className="row-text">
          <b>{data?.username ?? '…'}</b>
          <small>{data?.fullName}</small>
        </span>
      </Link>
      <span className="fr-badges">
        {friend.hasGivenKey && (
          <span title="Has your key">
            <Icon name="key" size={16} />
          </span>
        )}
        {friend.hasMutedInFeed && (
          <span title="Muted in feed">
            <Icon name="eye-off" size={16} />
          </span>
        )}
      </span>
      <button className="icon-btn sm" title="Message" onClick={() => navigate(`/messages/to/${friend.id}`)}>
        <Icon name="chat" size={19} />
      </button>
    </motion.div>
  )
}

function RequestRow({ friend }: { friend: FriendDoc }) {
  const { data } = useUser(friend.id)
  const [busy, setBusy] = useState(false)
  const days = friend.inboundExpiresAt ? Math.max(0, Math.ceil((friend.inboundExpiresAt * 1000 - Date.now()) / 86400000)) : null
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    await run(fn, ok)
    setBusy(false)
  }
  return (
    <motion.div className="row" layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30, height: 0, padding: 0 }}>
      <Link to={`/u/${friend.id}`}>
        <Avatar user={data} size={44} />
      </Link>
      <Link to={`/u/${friend.id}`} className="row-text">
        <b>{data?.username ?? '…'}</b>
        <small>
          {friend.mutualFriendCount ? `${friend.mutualFriendCount} mutual · ` : ''}
          {days != null ? `Expires in ${days}d` : data?.fullName}
        </small>
      </Link>
      <button className="pill sm solid" disabled={busy} onClick={() => act(() => acceptFriend(friend.id), `You and ${data?.username} are now friends`)}>
        Accept
      </button>
      <button className="icon-btn sm" disabled={busy} title="Decline" onClick={() => act(() => rejectFriend(friend.id))}>
        <Icon name="close" size={17} stroke={2} />
      </button>
    </motion.div>
  )
}

function SentRow({ friend }: { friend: FriendDoc }) {
  const { data } = useUser(friend.id)
  return (
    <motion.div className="row" layout exit={{ opacity: 0, height: 0 }}>
      <Link to={`/u/${friend.id}`}>
        <Avatar user={data} size={36} />
      </Link>
      <Link to={`/u/${friend.id}`} className="row-text">
        <b>{data?.username ?? '…'}</b>
      </Link>
      <button className="pill sm ghost" onClick={() => run(() => cancelFriendRequest(friend.id))}>
        Cancel
      </button>
    </motion.div>
  )
}

function Suggestions() {
  const { data, loading } = useFriendSuggestions()
  return (
    <>
      <h3 className="section-title">People you may know</h3>
      {loading ? (
        <SkeletonRows />
      ) : data.length === 0 ? (
        <p className="muted fr-none">No suggestions right now.</p>
      ) : (
        <div className="row-list">
          <AnimatePresence initial={false}>
            {data.slice(0, 25).map((s) => (
              <SuggestionRow key={s.uid} uid={s.uid} mutual={s.mutualFriendCount} />
            ))}
          </AnimatePresence>
        </div>
      )}
    </>
  )
}

function SuggestionRow({ uid, mutual }: { uid: string; mutual: number }) {
  const { data } = useUser(uid)
  const [sent, setSent] = useState(false)
  return (
    <motion.div className="row" layout exit={{ opacity: 0, x: 30, height: 0, padding: 0 }}>
      <Link to={`/u/${uid}`}>
        <Avatar user={data} size={44} />
      </Link>
      <Link to={`/u/${uid}`} className="row-text">
        <b>{data?.username ?? '…'}</b>
        <small>{mutual ? `${mutual} mutual ${mutual === 1 ? 'friend' : 'friends'}` : data?.fullName}</small>
      </Link>
      <button
        className={`pill sm ${sent ? 'ghost' : 'solid'}`}
        disabled={sent}
        onClick={() => run(async () => (await requestFriend(uid), setSent(true)))}
      >
        {sent ? 'Sent' : 'Add'}
      </button>
      <button className="icon-btn sm" title="Hide" onClick={() => run(() => hideSuggestion(uid))}>
        <Icon name="close" size={17} stroke={2} />
      </button>
    </motion.div>
  )
}

function SearchResults({ q, byId }: { q: string; byId: Map<string, FriendDoc> }) {
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const me = useUid()
  useEffect(() => {
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      searchUsers(q, ctrl.signal)
        .then((h) => {
          setHits(h)
          setError(null)
        })
        .catch((e) => e.name !== 'AbortError' && setError(errorMessage(e)))
    }, 220)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])
  if (error) return <p className="muted">{error}</p>
  if (!hits) return <SkeletonRows />
  if (!hits.length)
    return (
      <div className="empty-state">
        <h3>No one found</h3>
        <p>Try a different username.</p>
      </div>
    )
  return (
    <div className="row-list fr-results">
      {hits
        .filter((h) => h.objectID !== me)
        .map((h, i) => (
          <SearchRow key={h.objectID} hit={h} friend={byId.get(h.objectID)} index={i} />
        ))}
    </div>
  )
}

function SearchRow({ hit, friend, index }: { hit: SearchHit; friend?: FriendDoc; index: number }) {
  const { data } = useUser(hit.objectID)
  const user = data ?? { username: hit.username, fullName: hit.fullName, profilePhotoURL: hit.profilePhotoURL }
  const [status, setStatus] = useState(friend?.status)
  useEffect(() => setStatus(friend?.status), [friend?.status])
  return (
    <motion.div className="row" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.02 }}>
      <Link to={`/u/${hit.objectID}`}>
        <Avatar user={user} size={44} />
      </Link>
      <Link to={`/u/${hit.objectID}`} className="row-text">
        <b>{user.username}</b>
        <small>{user.fullName}</small>
      </Link>
      {status === 'accepted' ? (
        <span className="pill sm ghost">Friends</span>
      ) : status === 'outboundRequestPending' ? (
        <button className="pill sm ghost" onClick={() => run(async () => (await cancelFriendRequest(hit.objectID), setStatus(undefined)))}>
          Requested
        </button>
      ) : status === 'inboundRequestPending' ? (
        <button className="pill sm solid" onClick={() => run(() => acceptFriend(hit.objectID), 'Friend added')}>
          Accept
        </button>
      ) : (
        <button
          className="pill sm solid"
          onClick={() => run(async () => (await requestFriend(hit.objectID), setStatus('outboundRequestPending')), 'Request sent')}
        >
          Add
        </button>
      )}
    </motion.div>
  )
}

function InviteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: me } = useMe()
  const [country, setCountry] = useState(guessCountry)
  const [num, setNum] = useState('')
  const dial = COUNTRIES.find((c) => c[0] === country)?.[2] ?? '1'
  const link = me?.username ? `https://retro.app/u/${me.username}` : ''
  return (
    <Sheet open={open} onClose={onClose} title="Invite friends" width={440}>
      <p className="muted" style={{ marginTop: 0 }}>
        Share your link, or enter a phone number and we'll let them know you want to be friends.
      </p>
      <button className="pill block lg" onClick={() => run(() => navigator.clipboard.writeText(link), 'Link copied')}>
        <Icon name="link" size={18} /> Copy my invite link
      </button>
      <div className="fr-invite-row">
        <select className="field" value={country} onChange={(e) => setCountry(e.target.value)} style={{ width: 120 }}>
          {COUNTRIES.map(([iso, , d]) => (
            <option key={iso} value={iso}>
              {iso} +{d}
            </option>
          ))}
        </select>
        <input className="field" type="tel" placeholder="Phone number" value={num} onChange={(e) => setNum(e.target.value)} />
      </div>
      <button
        className="pill solid block lg"
        disabled={num.replace(/\D/g, '').length < 6}
        onClick={() =>
          run(async () => {
            await inviteByPhone(toE164(dial, num))
            setNum('')
          }, 'Invite sent')
        }
      >
        Send invite
      </button>
    </Sheet>
  )
}

