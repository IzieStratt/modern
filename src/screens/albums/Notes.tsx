import { motion } from 'motion/react'
import { useState } from 'react'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { ActionList, Sheet } from '../../components/Sheet'
import { addJournalNote, deleteJournalNote, pinJournalNote, updateJournalNote } from '../../data/api'
import { useUser } from '../../data/hooks'
import type { JournalNoteDoc } from '../../data/types'
import { errorMessage } from '../../lib/errors'
import { toast } from '../../lib/ui'
import { parseInputDate, secOf, todayInput } from './albumUtils'
import { useConfirm } from './useConfirm'

const noteDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export function PinGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 3h6l-1 6 4 4H6l4-4-1-6Z" />
      <path d="M12 13v8" />
    </svg>
  )
}

export function NoteBubble({
  note,
  journalId,
  uid,
  canModerate,
  showDate,
}: {
  note: JournalNoteDoc
  journalId: string
  uid: string | null
  canModerate: boolean
  showDate?: boolean
}) {
  const author = useUser(note.creatorId).data
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(note.message ?? '')
  const [busy, setBusy] = useState(false)
  const { confirm, sheet } = useConfirm()
  const mine = !!uid && note.creatorId === uid
  const canAct = mine || canModerate
  const pinned = !!note.pinnedAt

  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true)
    try {
      await fn()
      return true
    } catch (err) {
      toast(errorMessage(err, fallback), 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    const msg = draft.trim()
    if (!msg) return
    if (msg === note.message) return setEditing(false)
    if (await run(() => updateJournalNote(journalId, note.id, msg), "Couldn't save the note.")) setEditing(false)
  }

  return (
    <motion.div className={`alb-note ${pinned ? 'is-pinned' : ''}`} layout="position" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <Avatar user={author} size={32} />
      <div className="alb-note-main">
        <div className="alb-note-head">
          <b>{author?.username ?? author?.fullName ?? '…'}</b>
          {(showDate || pinned) && secOf(note.date) > 0 && <small>{noteDate.format(new Date(secOf(note.date) * 1000))}</small>}
          {pinned && (
            <span className="alb-note-pin" title="Pinned">
              <PinGlyph size={13} />
            </span>
          )}
        </div>
        {editing ? (
          <div className="alb-note-edit">
            <textarea
              className="field"
              rows={3}
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void save()
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(false)
                }
              }}
            />
            <div className="alb-note-edit-actions">
              <button className="pill sm ghost" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button className="pill sm solid" disabled={busy || !draft.trim()} onClick={save}>
                Save
              </button>
            </div>
          </div>
        ) : (
          <p className="alb-note-text">{note.message}</p>
        )}
      </div>
      {canAct && !editing && (
        <button className="icon-btn sm alb-note-more" aria-label="Note options" onClick={() => setMenu(true)}>
          <Icon name="more" size={18} />
        </button>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title="Note" width={380}>
        <ActionList
          actions={[
            // Only the author edits a note; admins can pin or delete it.
            ...(mine
              ? [
                  {
                    label: 'Edit',
                    icon: 'pencil' as const,
                    onClick: () => {
                      setMenu(false)
                      setDraft(note.message ?? '')
                      setEditing(true)
                    },
                  },
                ]
              : []),
            {
              label: pinned ? 'Unpin' : 'Pin to top',
              icon: 'sparkle',
              onClick: () => {
                setMenu(false)
                void run(() => pinJournalNote(journalId, note.id, !pinned), "Couldn't update the note.").then(
                  (ok) => ok && toast(pinned ? 'Note unpinned' : 'Note pinned'),
                )
              },
            },
            {
              label: 'Delete',
              icon: 'trash',
              danger: true,
              onClick: async () => {
                setMenu(false)
                const ok = await confirm({ title: 'Delete note?', body: 'This removes it for everyone in the album.', confirmLabel: 'Delete', danger: true })
                if (ok) void run(() => deleteJournalNote(journalId, note.id), "Couldn't delete the note.")
              },
            },
          ]}
        />
      </Sheet>
      {sheet}
    </motion.div>
  )
}

export function AddNoteSheet({ open, onClose, journalId }: { open: boolean; onClose: () => void; journalId: string }) {
  const [text, setText] = useState('')
  const [date, setDate] = useState(todayInput)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const msg = text.trim()
    if (!msg || busy) return
    setBusy(true)
    try {
      await addJournalNote(journalId, msg, parseInputDate(date))
      setText('')
      setDate(todayInput())
      onClose()
      toast('Note added')
    } catch (err) {
      toast(errorMessage(err, "Couldn't add the note."), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add a note"
      width={520}
      footer={
        <div className="alb-sheet-foot">
          <span className="muted alb-hint">⌘/Ctrl + Enter to post</span>
          <button className="pill solid" disabled={!text.trim() || busy} onClick={submit}>
            {busy ? 'Posting…' : 'Post note'}
          </button>
        </div>
      }
    >
      <div className="alb-form">
        <textarea
          className="field"
          rows={6}
          placeholder="Write something about these days…"
          value={text}
          maxLength={2000}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit()
          }}
        />
        <label className="alb-label" htmlFor="alb-note-date">
          Date
        </label>
        <input id="alb-note-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value || todayInput())} />
      </div>
    </Sheet>
  )
}
