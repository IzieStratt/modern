import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Icon } from '../../components/Icon'
import { sendMessage, setTyping } from '../../data/api'
import type { MessageDoc } from '../../data/types'
import { errorMessage } from '../../lib/errors'
import { toast } from '../../lib/ui'
import { ReplyGlyph } from './Bubble'
import { drafts, imageFiles, replySnippet } from './data'

const TYPING_THROTTLE_MS = 3000
const TYPING_IDLE_MS = 4000

export function Composer({
  threadId,
  replyTo,
  replyName,
  onCancelReply,
  onPhotos,
  onSent,
  onArrowUp,
  inputRef,
  disabled,
}: {
  threadId: string
  replyTo: MessageDoc | null
  replyName: string
  onCancelReply: () => void
  onPhotos: (files: File[]) => void
  onSent: () => void
  onArrowUp: () => void
  inputRef: RefObject<HTMLTextAreaElement | null>
  disabled?: boolean
}) {
  const [text, setText] = useState(() => drafts.get(threadId) ?? '')
  const fileRef = useRef<HTMLInputElement>(null)
  const typingSentAt = useRef(0)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Remember drafts per thread.
  useEffect(() => {
    if (text) drafts.set(threadId, text)
    else drafts.delete(threadId)
  }, [text, threadId])

  // Auto-grow.
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [text, inputRef])

  const stopTyping = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = null
    if (typingSentAt.current) {
      typingSentAt.current = 0
      setTyping(threadId, false).catch(() => {})
    }
  }

  // Clear our typing flag when leaving the thread.
  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current)
      if (typingSentAt.current) setTyping(threadId, false).catch(() => {})
    },
    [threadId],
  )

  const onChange = (v: string) => {
    setText(v)
    if (!v.trim()) return stopTyping()
    const now = Date.now()
    if (now - typingSentAt.current > TYPING_THROTTLE_MS) {
      typingSentAt.current = now
      setTyping(threadId, true).catch(() => {})
    }
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS)
  }

  const send = () => {
    const body = text.trim()
    if (!body || disabled) return
    const reply = replyTo?.id
    setText('')
    onCancelReply()
    stopTyping()
    onSent()
    sendMessage(threadId, { type: 'text', text: body, replyToMessageId: reply }).catch((e) => {
      toast(errorMessage(e, "Couldn't send message."), 'error')
      setText((cur) => (cur ? cur : body))
    })
  }

  return (
    <div className="msg-composer-wrap">
      <AnimatePresence initial={false}>
        {replyTo && (
          <motion.div
            className="msg-reply-chip"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
          >
            <div className="msg-reply-chip-inner">
              <ReplyGlyph size={16} />
              <span className="msg-reply-chip-text">
                <b>Replying to {replyName}</b>
                <span>{replySnippet(replyTo)}</span>
              </span>
              <button className="icon-btn sm" onClick={onCancelReply} aria-label="Cancel reply" title="Cancel (Esc)">
                <Icon name="close" size={15} stroke={2.2} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <form
        className="msg-composer"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <button
          type="button"
          className="icon-btn msg-attach"
          onClick={() => fileRef.current?.click()}
          aria-label="Send photos"
          title="Send photos"
          disabled={disabled}
        >
          <Icon name="image" size={22} />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = imageFiles(e.target.files)
            e.target.value = ''
            if (files.length) onPhotos(files)
          }}
        />
        <textarea
          ref={inputRef}
          className="msg-input"
          rows={1}
          placeholder={disabled ? "You can't send messages here" : 'Message…'}
          value={text}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            const files = imageFiles(e.clipboardData?.files)
            if (files.length) {
              e.preventDefault()
              onPhotos(files)
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            } else if (e.key === 'Escape' && replyTo) {
              e.preventDefault()
              onCancelReply()
            } else if (e.key === 'ArrowUp' && !text) {
              e.preventDefault()
              onArrowUp()
            }
          }}
        />
        <motion.button
          type="submit"
          className="msg-send"
          aria-label="Send"
          disabled={!text.trim() || disabled}
          animate={{ scale: text.trim() ? 1 : 0.86, opacity: text.trim() ? 1 : 0.35 }}
          whileTap={{ scale: 0.85 }}
          transition={{ type: 'spring', stiffness: 600, damping: 28 }}
        >
          <Icon name="send" size={19} stroke={2} />
        </motion.button>
      </form>
    </div>
  )
}
