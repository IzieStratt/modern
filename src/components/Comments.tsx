import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  deleteComment,
  like,
  likeComment,
  mediaRefOf,
  postComment,
  replyPrivately,
  unlike,
  unlikeComment,
} from '../data/api'
import { useCommentLikes, useComments, useMediaLikes, useMyLike, useUid, useUser } from '../data/hooks'
import type { CommentDoc, MediaDoc } from '../data/types'
import { errorMessage } from '../lib/errors'
import { toast, useUI } from '../lib/ui'
import { shortAgo } from '../lib/weeks'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import './comments.css'

export function useLikeToggle(item: MediaDoc | undefined) {
  const uid = useUid()
  const ref = useMemo(() => (item ? mediaRefOf(item) : null), [item])
  const { data } = useMyLike(ref, uid)
  const [optimistic, setOptimistic] = useState<boolean | null>(null)
  useEffect(() => setOptimistic(null), [data, item?.id])
  const liked = optimistic ?? !!data
  const isMine = !!item && item.creatorId === uid
  return {
    liked,
    isMine,
    async toggle() {
      if (!ref || !item) return
      const next = !liked
      setOptimistic(next)
      try {
        if (next) await like(ref, item)
        else await unlike(ref)
      } catch (err) {
        setOptimistic(null)
        toast(errorMessage(err, "Couldn't update your like."), 'error')
      }
    },
  }
}

export function LikeButton({ state }: { state: ReturnType<typeof useLikeToggle> }) {
  return (
    <motion.button
      className={`icon-btn glass like-btn ${state.liked ? 'liked' : ''}`}
      onClick={state.toggle}
      whileTap={{ scale: 0.8 }}
      aria-label={state.liked ? 'Unlike' : 'Like'}
      aria-pressed={state.liked}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(state.liked)}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 22 }}
          style={{ display: 'grid' }}
        >
          <Icon name={state.liked ? 'heart-fill' : 'heart'} size={24} />
        </motion.span>
      </AnimatePresence>
    </motion.button>
  )
}

/** The post's caption (stored as a comment referenced by captionCommentId). */
export function Caption({ item }: { item: MediaDoc }) {
  const ref = useMemo(() => mediaRefOf(item), [item])
  const { data } = useComments(item.captionCommentId ? ref : null)
  const caption = data?.find((c) => c.id === item.captionCommentId)
  if (!caption) return null
  return <p className="viewer-caption">{caption.text}</p>
}

export function Comments({ item }: { item: MediaDoc }) {
  const uid = useUid()
  const ref = useMemo(() => mediaRefOf(item), [item])
  const { data: comments, loading, error } = useComments(ref)
  const { data: commentLikes } = useCommentLikes(ref)
  const isOwner = item.creatorId === uid
  const { data: likes } = useMediaLikes(ref, isOwner)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [mode, setMode] = useState<'comment' | 'caption' | 'private'>('comment')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const close = useUI((s) => s.closeViewer)

  const visible = (comments ?? []).filter((c) => c.id !== item.captionCommentId)
  const likesByComment = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const l of commentLikes ?? []) m.set(l.targetCommentId, [...(m.get(l.targetCommentId) ?? []), l.uid])
    return m
  }, [commentLikes])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [visible.length])

  useEffect(() => setMode('comment'), [item.id])

  async function submit() {
    const t = text.trim()
    if (!t || sending) return
    setSending(true)
    try {
      if (mode === 'private') {
        await replyPrivately(ref, item.creatorId, t)
        toast('Sent privately')
      } else {
        await postComment(ref, t, item, mode === 'caption')
      }
      setText('')
      setMode('comment')
    } catch (err) {
      toast(errorMessage(err, "Couldn't send that."), 'error')
    } finally {
      setSending(false)
    }
  }

  const placeholder =
    mode === 'caption' ? 'Write a caption…' : mode === 'private' ? 'Reply privately…' : 'Add a comment…'

  return (
    <div className="comments">
      {isOwner && (likes?.length ?? 0) > 0 && <Likers uids={likes!.map((l) => l.uid)} />}
      <div className="comments-list scroll-y" ref={listRef}>
        {loading && <p className="comments-empty">Loading…</p>}
        {!loading && error && <p className="comments-empty">Comments aren't available for this photo.</p>}
        {!loading && !error && visible.length === 0 && (
          <div className="comments-empty">
            <Icon name="comment" size={30} stroke={1.4} />
            <p>No comments yet</p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {visible.map((c) => (
            <CommentRow
              key={c.id}
              c={c}
              canDelete={c.uid === uid || isOwner}
              likedBy={likesByComment.get(c.id) ?? []}
              me={uid}
              onReply={(username) => {
                setText((t) => (t.startsWith(`@${username}`) ? t : `@${username} ${t}`))
                inputRef.current?.focus()
              }}
              onDelete={() => deleteComment(ref, c.id).catch((e) => toast(errorMessage(e), 'error'))}
              onLike={(liked) =>
                (liked ? unlikeComment(ref, c.id) : likeComment(ref, c.id)).catch((e) => toast(errorMessage(e), 'error'))
              }
              onNavigate={close}
            />
          ))}
        </AnimatePresence>
      </div>
      <div className="comments-modes">
        {isOwner && !item.captionCommentId && (
          <button className={mode === 'caption' ? 'on' : ''} onClick={() => setMode(mode === 'caption' ? 'comment' : 'caption')}>
            <Icon name="pencil" size={14} /> Caption
          </button>
        )}
        {!isOwner && (
          <button className={mode === 'private' ? 'on' : ''} onClick={() => setMode(mode === 'private' ? 'comment' : 'private')}>
            <Icon name="lock" size={14} /> Reply privately
          </button>
        )}
      </div>
      <form
        className="comments-input"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void submit()
            }
            if (e.key === 'Escape') (e.target as HTMLElement).blur()
          }}
        />
        <motion.button
          className="comments-send"
          disabled={!text.trim() || sending}
          whileTap={{ scale: 0.85 }}
          aria-label="Send"
        >
          <Icon name="send" size={19} stroke={2} />
        </motion.button>
      </form>
    </div>
  )
}

function Likers({ uids }: { uids: string[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="likers">
      <button className="likers-row" onClick={() => setOpen((o) => !o)}>
        <span className="likers-stack">
          {uids.slice(0, 4).map((u) => (
            <LikerAvatar key={u} uid={u} />
          ))}
        </span>
        <span>
          Liked by <b>{uids.length}</b> {uids.length === 1 ? 'friend' : 'friends'} · only you can see this
        </span>
        <Icon name="chevron-down" size={16} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="likers-list"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            {uids.map((u) => (
              <LikerRow key={u} uid={u} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function LikerAvatar({ uid }: { uid: string }) {
  const { data } = useUser(uid)
  return <Avatar user={data} size={24} />
}

function LikerRow({ uid }: { uid: string }) {
  const { data } = useUser(uid)
  const close = useUI((s) => s.closeViewer)
  return (
    <Link to={`/u/${uid}`} className="liker-row" onClick={close}>
      <Avatar user={data} size={30} />
      <b>{data?.username}</b>
      <span className="muted">{data?.fullName}</span>
      <Icon name="heart-fill" size={16} style={{ marginLeft: 'auto', color: 'var(--red)' }} />
    </Link>
  )
}

function CommentRow({
  c,
  canDelete,
  likedBy,
  me,
  onReply,
  onDelete,
  onLike,
  onNavigate,
}: {
  c: CommentDoc
  canDelete: boolean
  likedBy: string[]
  me: string | null
  onReply: (username: string) => void
  onDelete: () => void
  onLike: (liked: boolean) => void
  onNavigate: () => void
}) {
  const { data: author } = useUser(c.uid)
  const liked = !!me && likedBy.includes(me)
  return (
    <motion.div
      className="comment"
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.25 }}
    >
      <Link to={`/u/${c.uid}`} onClick={onNavigate}>
        <Avatar user={author} size={32} />
      </Link>
      <div className="comment-body">
        <div className="comment-head">
          <Link to={`/u/${c.uid}`} onClick={onNavigate}>
            <b>{author?.username ?? '…'}</b>
          </Link>
          <span className="muted">{shortAgo(c.createdAt)}</span>
        </div>
        {c.text && <p className="comment-text">{renderMentions(c.text)}</p>}
        {c.commentMedia?.photoURL && <img className="comment-media" src={c.commentMedia.photoURL} alt="" loading="lazy" />}
        <div className="comment-actions">
          {author?.username && <button onClick={() => onReply(author.username!)}>Reply</button>}
          {canDelete && <button onClick={onDelete}>Delete</button>}
        </div>
      </div>
      <motion.button
        className={`comment-like ${liked ? 'on' : ''}`}
        whileTap={{ scale: 0.75 }}
        onClick={() => onLike(liked)}
        aria-label={liked ? 'Unlike comment' : 'Like comment'}
      >
        <Icon name={liked ? 'heart-fill' : 'heart'} size={15} />
        {likedBy.length > 0 && <span>{likedBy.length}</span>}
      </motion.button>
    </motion.div>
  )
}

function renderMentions(text: string) {
  return text.split(/(@[\w.]+)/g).map((part, i) =>
    part.startsWith('@') ? (
      <b key={i} className="mention">
        {part}
      </b>
    ) : (
      part
    ),
  )
}
