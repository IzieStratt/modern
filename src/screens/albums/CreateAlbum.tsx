import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { FriendPicker } from '../../components/FriendPicker'
import { Icon } from '../../components/Icon'
import { Sheet } from '../../components/Sheet'
import { COVER_GRADIENTS, createJournal } from '../../data/api'
import type { CoverFont } from '../../data/types'
import { errorMessage } from '../../lib/errors'
import { toast } from '../../lib/ui'
import { BookCover, FontPicker, GradientPicker } from './Cover'
import { plural } from './albumUtils'

const TEMPLATES: { id: string; placeholder: string }[] = [
  { id: 'Couple', placeholder: 'Us two' },
  { id: 'Event', placeholder: "Maya's 30th" },
  { id: 'Friends', placeholder: 'The group chat' },
  { id: 'Hobbies', placeholder: 'Sunday climbs' },
  { id: 'Kids', placeholder: 'Little ones' },
  { id: 'Other', placeholder: 'Album name' },
]

export function CreateAlbumSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [template, setTemplate] = useState('Other')
  const [font, setFont] = useState<CoverFont>('roslindale')
  const [gradient, setGradient] = useState<string>(COVER_GRADIENTS[1])
  const [members, setMembers] = useState<string[]>([])
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)

  const placeholder = TEMPLATES.find((t) => t.id === template)?.placeholder ?? 'Album name'
  const trimmed = name.trim()

  const reset = () => {
    setName('')
    setTemplate('Other')
    setFont('roslindale')
    setGradient(COVER_GRADIENTS[1])
    setMembers([])
    setPicking(false)
  }

  const submit = async () => {
    if (!trimmed || busy) return
    setBusy(true)
    try {
      const id = await createJournal({ name: trimmed, coverFont: font, coverGradientVariant: gradient, members })
      onClose()
      reset()
      navigate(`/albums/${id}`)
    } catch (err) {
      toast(errorMessage(err, "Couldn't create the album."), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New album"
      width={760}
      footer={
        <div className="alb-sheet-foot">
          <span className="muted">{members.length ? plural(members.length, 'friend') + ' added' : 'Just you for now'}</span>
          <button className="pill solid" disabled={!trimmed || busy} onClick={submit}>
            {busy ? 'Creating…' : 'Create album'}
          </button>
        </div>
      }
    >
      <div className="alb-create">
        <div className="alb-create-preview">
          <BookCover tilt look={{ name: trimmed || placeholder, coverFont: font, coverGradientVariant: gradient }} />
        </div>
        <form
          className="alb-create-form"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <div className="alb-label">What's it for?</div>
          <div className="chips">
            {TEMPLATES.map((t) => (
              <button type="button" key={t.id} className={`chip ${template === t.id ? 'on' : ''}`} onClick={() => setTemplate(t.id)}>
                {t.id}
              </button>
            ))}
          </div>

          <label className="alb-label" htmlFor="alb-new-name">
            Name
          </label>
          <input
            id="alb-new-name"
            className="field"
            value={name}
            maxLength={60}
            placeholder={placeholder}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />

          <div className="alb-label">Font</div>
          <FontPicker value={font} onChange={setFont} />

          <div className="alb-label">Colour</div>
          <GradientPicker value={gradient} onChange={setGradient} />

          <button type="button" className="alb-disclosure" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>
            <Icon name="user-plus" size={19} />
            <span>Add members</span>
            <small className="muted">{members.length ? plural(members.length, 'selected', 'selected') : 'Optional'}</small>
            <motion.span animate={{ rotate: picking ? 180 : 0 }} className="alb-disclosure-chev">
              <Icon name="chevron-down" size={18} />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {picking && (
              <motion.div
                className="alb-collapse"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
              >
                <FriendPicker selected={members} onChange={setMembers} />
              </motion.div>
            )}
          </AnimatePresence>
        </form>
      </div>
    </Sheet>
  )
}
