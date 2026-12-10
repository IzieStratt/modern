import { useState } from 'react'
import { useNavigate } from 'react-router'
import { FriendPicker } from '../../components/FriendPicker'
import { Sheet } from '../../components/Sheet'
import { createThread, getDirectThread, renameThread } from '../../data/api'
import { errorMessage } from '../../lib/errors'

export function NewMessageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<string[]>([])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    if (busy) return
    onClose()
    setSelected([])
    setName('')
    setError(null)
  }

  const start = async () => {
    if (!selected.length || busy) return
    setBusy(true)
    setError(null)
    try {
      let id: string
      if (selected.length === 1) {
        id = await getDirectThread(selected[0])
      } else {
        id = await createThread(selected)
        if (name.trim()) await renameThread(id, name).catch(() => {})
      }
      setBusy(false)
      onClose()
      setSelected([])
      setName('')
      navigate(`/messages/${id}`)
    } catch (e) {
      setBusy(false)
      setError(errorMessage(e, "Couldn't start that conversation."))
    }
  }

  const group = selected.length > 1
  return (
    <Sheet
      open={open}
      onClose={close}
      title="New message"
      footer={
        <div className="msg-new-foot">
          {error && <p className="msg-inline-error">{error}</p>}
          {group && (
            <input
              className="field msg-new-name"
              placeholder="Group name (optional)"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
          )}
          <button className="pill solid block lg" disabled={!selected.length || busy} onClick={start}>
            {busy ? 'Starting…' : group ? `Create group · ${selected.length}` : 'Chat'}
          </button>
        </div>
      }
    >
      <FriendPicker selected={selected} onChange={setSelected} />
    </Sheet>
  )
}
