import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { useFriendGroups, useUser } from '../data/hooks'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import './picker.css'

/** Multi-select list of accepted friends with filtering. */
export function FriendPicker({
  selected,
  onChange,
  exclude = [],
  single,
}: {
  selected: string[]
  onChange: (uids: string[]) => void
  exclude?: string[]
  single?: boolean
}) {
  const { accepted, loading } = useFriendGroups()
  const [q, setQ] = useState('')
  const ids = useMemo(() => accepted.map((f) => f.id).filter((id) => !exclude.includes(id)), [accepted, exclude])
  return (
    <div className="picker">
      <label className="picker-search">
        <Icon name="search" size={18} />
        <input placeholder="Search friends" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </label>
      {loading && <p className="muted picker-empty">Loading friends…</p>}
      {!loading && ids.length === 0 && <p className="muted picker-empty">No friends to choose from yet.</p>}
      <div className="picker-list">
        {ids.map((id) => (
          <PickerRow
            key={id}
            uid={id}
            filter={q}
            checked={selected.includes(id)}
            onToggle={() =>
              single
                ? onChange([id])
                : onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
            }
          />
        ))}
      </div>
    </div>
  )
}

function PickerRow({ uid, filter, checked, onToggle }: { uid: string; filter: string; checked: boolean; onToggle: () => void }) {
  const { data } = useUser(uid)
  const f = filter.trim().toLowerCase()
  if (f && !`${data?.username ?? ''} ${data?.fullName ?? ''}`.toLowerCase().includes(f)) return null
  return (
    <button className={`picker-row ${checked ? 'on' : ''}`} onClick={onToggle} type="button">
      <Avatar user={data} size={40} />
      <span className="picker-names">
        <b>{data?.username ?? '…'}</b>
        <small>{data?.fullName}</small>
      </span>
      <motion.span className="picker-check" animate={{ scale: checked ? [1, 1.2, 1] : 1 }}>
        {checked && <Icon name="check" size={15} stroke={3} />}
      </motion.span>
    </button>
  )
}
