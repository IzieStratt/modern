import { AnimatePresence, motion } from 'motion/react'
import { memo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { Thumb } from '../../components/Thumb'
import { useJournal, useUser } from '../../data/hooks'
import type { MessageDoc, UserDoc } from '../../data/types'
import { toast, useUI } from '../../lib/ui'
import { displayName, fullTime, isEmojiOnly, msgTime, QUICK_REACTIONS, replySnippet, usePostMedia } from './data'

export type ReactionSummary = { emoji: string; uids: string[] }


export function SystemLine({ m, me, users }: { m: MessageDoc; me: string | null; users: Map<string, UserDoc> }) {
  const who = m.senderId === me ? 'You' : displayName(users.get(m.senderId))
  let text: ReactNode
  switch (m.type) {
    case 'became_friends':
      text = 'You became friends 🎉'
      break
    case 'user_left':
      text = `${who} left the chat`
      break
    case 'users_added': {
      const names = (m.users ?? []).map((u) => (u === me ? 'you' : displayName(users.get(u))))
      text = names.length ? `${who} added ${listJoin(names)}` : `${who} added people`
      break
    }
    default:
      text = m.text || 'Update'
  }
  return (
    <div className="msg-system" title={fullTime(msgTime(m))}>
      {text}
    </div>
  )
}

function listJoin(names: string[]) {
  if (names.length <= 2) return names.join(' and ')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

type Props = {
  m: MessageDoc
  mine: boolean
  group: boolean
  first: boolean
  last: boolean
  sender: UserDoc | undefined
  replyTo: MessageDoc | undefined
  replyToName: string
  reactions: ReactionSummary[]
  myReaction: string | undefined
  me: string | null
  users: Map<string, UserDoc>
  status: ReactNode
  fresh: boolean
  highlight: boolean
  onReact: (id: string, emoji: string | null) => void
  onReply: (m: MessageDoc) => void
  onJump: (id: string) => void
  onOpenPhoto: (src: string) => void
}

export const MessageItem = memo(function MessageItem(p: Props) {
  const { m, mine, group, first, last } = p
  const unsupported = m.type === 'video' || !KNOWN.has(m.type)
  const bigEmoji = m.type === 'text' && !m.link && isEmojiOnly(m.text)
  const time = msgTime(m)
  const toggleHeart = () => {
    window.getSelection()?.removeAllRanges()
    p.onReact(m.id, p.myReaction === '❤️' ? null : '❤️')
  }

  const copy = () => {
    const text = m.text ?? m.link?.url ?? ''
    if (!text) return
    navigator.clipboard?.writeText(text).then(
      () => toast('Copied'),
      () => toast("Couldn't copy", 'error'),
    )
  }

  const cls = [
    'msg-item',
    mine ? 'is-mine' : 'is-theirs',
    first ? 'is-first' : '',
    last ? 'is-last' : '',
    m.pending ? 'is-pending' : '',
    p.highlight ? 'is-highlight' : '',
  ].join(' ')

  return (
    <motion.div
      className={cls}
      data-mid={m.id}
      initial={p.fresh ? { opacity: 0, y: 14, scale: 0.94 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.8 }}
      style={{ transformOrigin: mine ? 'bottom right' : 'bottom left' }}
    >
      {group && !mine && first && <div className="msg-sender">{displayName(p.sender)}</div>}
      <div className="msg-line">
        {group && !mine && (
          <span className="msg-avatar-slot">
            {last && (
              <Link to={`/u/${m.senderId}`} aria-label={displayName(p.sender)}>
                <Avatar user={p.sender} size={28} />
              </Link>
            )}
          </span>
        )}
        <div className="msg-stack-col">
          {m.replyToMessageId && (
            <button className="msg-quote" onClick={() => p.onJump(m.replyToMessageId!)} title="Show original">
              <b>{p.replyToName}</b>
              <span>{replySnippet(p.replyTo)}</span>
            </button>
          )}
          <div
            className="msg-bubble-wrap"
            // Focusable so a tap on touch screens reveals the action toolbar (:focus-within).
            tabIndex={m.type === 'deleted' || unsupported ? undefined : 0}
            onDoubleClick={m.type === 'deleted' || unsupported ? undefined : toggleHeart}>
            {renderBody(m, { bigEmoji, unsupported, onOpenPhoto: p.onOpenPhoto, time })}
            {m.type !== 'deleted' && !unsupported && (
              <div className="msg-hover" role="toolbar" aria-label="Message actions">
                {QUICK_REACTIONS.map((e) => (
                  <button
                    key={e}
                    className={`msg-hover-emoji ${p.myReaction === e ? 'on' : ''}`}
                    onClick={() => p.onReact(m.id, p.myReaction === e ? null : e)}
                    aria-label={`React ${e}`}
                  >
                    {e}
                  </button>
                ))}
                <span className="msg-hover-sep" />
                <button className="msg-hover-btn" onClick={() => p.onReply(m)} aria-label="Reply" title="Reply">
                  <ReplyGlyph />
                </button>
                {(m.text || m.link?.url) && (
                  <button className="msg-hover-btn" onClick={copy} aria-label="Copy" title="Copy">
                    <CopyGlyph />
                  </button>
                )}
              </div>
            )}
          </div>
          <AnimatePresence initial={false}>
            {p.reactions.length > 0 && (
              <motion.div
                className="msg-reactions"
                initial={{ opacity: 0, scale: 0.6, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ type: 'spring', stiffness: 600, damping: 30 }}
              >
                {p.reactions.map((r) => {
                  const minePill = !!p.me && r.uids.includes(p.me)
                  const names = r.uids.map((u) => (u === p.me ? 'You' : displayName(p.users.get(u)))).join(', ')
                  return (
                    <motion.button
                      layout
                      key={r.emoji}
                      className={`msg-reaction ${minePill ? 'on' : ''}`}
                      onClick={() => p.onReact(m.id, minePill ? null : r.emoji)}
                      title={names}
                      whileTap={{ scale: 0.85 }}
                    >
                      <span>{r.emoji}</span>
                      {r.uids.length > 1 && <small>{r.uids.length}</small>}
                    </motion.button>
                  )
                })}
              </motion.div>
            )}
          </AnimatePresence>
          {p.status && <div className="msg-status">{p.status}</div>}
        </div>
      </div>
    </motion.div>
  )
})

const KNOWN = new Set(['text', 'photo', 'post', 'journal', 'profile', 'deleted', 'video'])

function renderBody(
  m: MessageDoc,
  o: { bigEmoji: boolean; unsupported: boolean; onOpenPhoto: (src: string) => void; time: number },
) {
  const title = fullTime(o.time)
  if (o.unsupported) {
    return (
      <div className="msg-bubble msg-muted-bubble" title={title}>
        Unsupported message
      </div>
    )
  }
  switch (m.type) {
    case 'deleted':
      return (
        <div className="msg-bubble msg-muted-bubble" title={title}>
          Message deleted
        </div>
      )
    case 'photo':
      return <PhotoBubble m={m} title={title} onOpen={o.onOpenPhoto} />
    case 'post':
      return (
        <>
          <PostCard m={m} title={title} />
          {m.text && (
            <div className="msg-bubble msg-attached-text" title={title}>
              <RichText text={m.text} />
            </div>
          )}
        </>
      )
    case 'journal':
      return <JournalCard id={m.journalId} title={title} />
    case 'profile':
      return <ProfileCard uid={m.profileUserId} title={title} />
    default:
      if (o.bigEmoji) {
        return (
          <div className="msg-emoji" title={title}>
            {m.text}
          </div>
        )
      }
      return (
        <div className={`msg-bubble ${m.link ? 'has-link' : ''}`} title={title}>
          {m.text && <RichText text={m.text} />}
          {m.link && <LinkPreview link={m.link} />}
        </div>
      )
  }
}

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g

function RichText({ text }: { text: string }) {
  const parts = text.split(URL_RE)
  return (
    <span className="msg-text">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </span>
  )
}

function LinkPreview({ link }: { link: NonNullable<MessageDoc['link']> }) {
  if (!link.url) return null
  let host = ''
  try {
    host = new URL(link.url).hostname.replace(/^www\./, '')
  } catch {
    host = link.url
  }
  return (
    <a className="msg-link" href={link.url} target="_blank" rel="noopener noreferrer">
      {link.imageURL && <Thumb src={link.imageURL} className="msg-link-img" />}
      <span className="msg-link-text">
        {link.title && <b>{link.title}</b>}
        {link.description && <span>{link.description}</span>}
        <small>{host}</small>
      </span>
    </a>
  )
}

function fitBox(w?: number, h?: number, maxW = 280, maxH = 340) {
  if (!w || !h) return { width: 240, height: 240 }
  const s = Math.min(maxW / w, maxH / h)
  return { width: Math.max(80, Math.round(w * s)), height: Math.max(60, Math.round(h * s)) }
}

function PhotoBubble({ m, title, onOpen }: { m: MessageDoc; title: string; onOpen: (src: string) => void }) {
  const src = m.photoURL || m.clientPhotoURL
  const box = fitBox(m.photoWidthPx, m.photoHeightPx)
  return (
    <button
      className="msg-photo"
      style={box}
      title={title}
      onClick={() => src && onOpen(src)}
      disabled={!src}
      aria-label="Open photo"
    >
      {src ? <Thumb src={src} /> : <span className="msg-photo-missing">Photo unavailable</span>}
    </button>
  )
}

function PostCard({ m, title }: { m: MessageDoc; title: string }) {
  const { data: media, isLoading } = usePostMedia(m)
  const { data: owner } = useUser(m.postOwnerId)
  const openViewer = useUI((s) => s.openViewer)
  if (isLoading) return <div className="msg-card msg-post msg-post-loading skel" style={{ width: 220, height: 280 }} />
  if (!media) {
    return (
      <div className="msg-card msg-unavailable" title={title}>
        <Icon name="eye-off" size={20} />
        <span>Photo unavailable</span>
      </div>
    )
  }
  const box = fitBox(media.imageWidth, media.imageHeight, 240, 320)
  return (
    <button
      className="msg-card msg-post"
      title={title}
      onClick={() => openViewer({ items: [media], index: 0 })}
      aria-label={`Open post by ${displayName(owner)}`}
    >
      <span className="msg-post-img" style={box}>
        <Thumb src={media.fullSizeURL} />
        {media.videoURL && (
          <span className="msg-post-play">
            <Icon name="play" size={18} />
          </span>
        )}
      </span>
      <span className="msg-post-by">
        <Avatar user={owner} size={20} />
        <b>{owner?.username ?? '…'}</b>
      </span>
    </button>
  )
}

function JournalCard({ id, title }: { id?: string; title: string }) {
  const { data: j, loading, error } = useJournal(id)
  if (!id || (!loading && (!j || error))) {
    return (
      <div className="msg-card msg-unavailable" title={title}>
        <Icon name="book" size={20} />
        <span>Album unavailable</span>
      </div>
    )
  }
  return (
    <Link to={`/albums/${id}`} className="msg-card msg-entity" title={title}>
      <span className="msg-entity-cover">
        {j?.profilePhotoURL ? <Thumb src={j.profilePhotoURL} /> : <Icon name="book" size={24} />}
      </span>
      <span className="msg-entity-text">
        <small>Album</small>
        <b className="display">{j?.name || 'Untitled album'}</b>
      </span>
      <Icon name="chevron-right" size={18} className="msg-entity-chev" />
    </Link>
  )
}

function ProfileCard({ uid, title }: { uid?: string; title: string }) {
  const { data: u, loading } = useUser(uid)
  if (!uid || (!loading && !u)) {
    return (
      <div className="msg-card msg-unavailable" title={title}>
        <Icon name="profile" size={20} />
        <span>Profile unavailable</span>
      </div>
    )
  }
  return (
    <Link to={`/u/${uid}`} className="msg-card msg-entity" title={title}>
      <Avatar user={u} size={48} />
      <span className="msg-entity-text">
        <b>{u?.username ?? '…'}</b>
        {u?.fullName && <small>{u.fullName}</small>}
      </span>
      <Icon name="chevron-right" size={18} className="msg-entity-chev" />
    </Link>
  )
}

export function ReplyGlyph({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9.5 14.5 4.5 9.5l5-5M4.5 9.5h10a5 5 0 0 1 5 5v0a5 5 0 0 1-5 5H12" />
    </svg>
  )
}

function CopyGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
    </svg>
  )
}

export function TypingBubble({ users, group }: { users: UserDoc[]; group: boolean }) {
  return (
    <motion.div
      className="msg-item is-theirs is-first is-last msg-typing-item"
      initial={{ opacity: 0, y: 10, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      style={{ transformOrigin: 'bottom left' }}
    >
      <div className="msg-line">
        {group && (
          <span className="msg-avatar-slot">
            <Avatar user={users[0]} size={28} />
          </span>
        )}
        <div className="msg-stack-col">
          <div className="msg-bubble msg-typing" aria-label={`${users.map((u) => displayName(u)).join(', ')} typing`}>
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }}
              />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
