import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getDirectThread } from '../../data/api'
import { errorMessage } from '../../lib/errors'
import { Conversation } from './Conversation'
import { Inbox } from './Inbox'
import { NewMessageSheet } from './NewMessageSheet'
import './messages.css'
import { useParamFlag } from '../../lib/useParamFlag'

/**
 * Messages: inbox + conversation. Routes:
 *   /messages            inbox (and an empty right pane on wide screens)
 *   /messages/:threadId  a conversation
 *   /messages/to/:uid    resolves the 1:1 thread with `uid`, then redirects
 */
export function MessagesScreen() {
  const { threadId, uid } = useParams()
  const [compose, setCompose] = useState(false)
  useParamFlag('new', useCallback(() => setCompose(true), []))
  const open = !!(threadId || uid)

  return (
    <div className={`msg-root ${open ? 'has-thread' : ''}`}>
      <aside className="msg-pane-list">
        <Inbox activeId={threadId} onCompose={() => setCompose(true)} />
      </aside>
      <section className="msg-pane-main">
        {uid && !threadId ? (
          <ResolveDirect key={uid} uid={uid} />
        ) : threadId ? (
          <Conversation key={threadId} threadId={threadId} />
        ) : (
          <div className="empty-state msg-pane-empty">
            <span className="msg-pane-empty-icon" aria-hidden>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d="M12 4c4.7 0 8.5 3.2 8.5 7.2S16.7 18.4 12 18.4c-1 0-2-.1-2.9-.4L5 20l.9-3.6C4.4 15 3.5 13.2 3.5 11.2 3.5 7.2 7.3 4 12 4z" />
              </svg>
            </span>
            <h3>Your messages</h3>
            <p>Pick a conversation, or start a new one with friends.</p>
            <button className="pill solid" onClick={() => setCompose(true)}>
              New message
            </button>
          </div>
        )}
      </section>
      <NewMessageSheet open={compose} onClose={() => setCompose(false)} />
    </div>
  )
}

function ResolveDirect({ uid }: { uid: string }) {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    getDirectThread(uid).then(
      (id) => live && navigate(`/messages/${id}`, { replace: true }),
      (e) => live && setError(errorMessage(e, "Couldn't open that conversation.")),
    )
    return () => {
      live = false
    }
  }, [uid, navigate])
  return (
    <div className="empty-state msg-pane-empty">
      {error ? (
        <>
          <h3>Can't open chat</h3>
          <p>{error}</p>
          <Link className="pill" to="/messages">
            Back to messages
          </Link>
        </>
      ) : (
        <>
          <span className="msg-spinner" aria-hidden />
          <p>Opening conversation…</p>
        </>
      )}
    </div>
  )
}
