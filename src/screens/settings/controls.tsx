import { motion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { errorMessage } from '../../lib/errors'
import { toast } from '../../lib/ui'

export function Group({ title, note, children }: { title?: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="set-group">
      {title && <h3 className="set-group-title">{title}</h3>}
      <div className="set-card">{children}</div>
      {note && <p className="set-note">{note}</p>}
    </section>
  )
}

export function ToggleRow({
  label,
  sub,
  on,
  onChange,
  disabled,
}: {
  label: ReactNode
  sub?: ReactNode
  on: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className={`set-row set-row-click ${disabled ? 'is-disabled' : ''}`}>
      <span className="set-row-text">
        <b>{label}</b>
        {sub && <small>{sub}</small>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className={`toggle ${on ? 'on' : ''}`}
        disabled={disabled}
        onClick={() => onChange(!on)}
      />
    </label>
  )
}

export function InfoRow({
  icon,
  label,
  sub,
  children,
}: {
  icon?: IconName
  label: ReactNode
  sub?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="set-row">
      {icon && (
        <span className="set-row-icon">
          <Icon name={icon} size={20} />
        </span>
      )}
      <span className="set-row-text">
        <b>{label}</b>
        {sub && <small>{sub}</small>}
      </span>
      {children}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
  label: string
}) {
  const id = useId()
  return (
    <div className="set-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            className={`set-seg-opt ${on ? 'on' : ''}`}
            onClick={() => !on && onChange(o.value)}
          >
            {on && (
              <motion.span
                layoutId={`set-seg-${id}`}
                className="set-seg-thumb"
                transition={{ type: 'spring', stiffness: 520, damping: 40 }}
              />
            )}
            <span className="set-seg-label">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Text input bound to a stored value. Keeps a local draft while editing and saves on
 * blur or Enter (Escape discards). Shows a "Saved" toast.
 */
export function TextSetting({
  label,
  value,
  onSave,
  placeholder,
  maxLength,
  hint,
  autoComplete,
  required,
}: {
  /** Refuse to save an empty value (e.g. full name). */
  required?: boolean
  label: string
  value: string
  onSave: (v: string) => Promise<unknown>
  placeholder?: string
  maxLength?: number
  hint?: ReactNode
  autoComplete?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const id = useId()

  const commit = async () => {
    if (draft === null || busy) return
    const v = draft.trim()
    if (v === value.trim() || (required && !v)) {
      setDraft(null)
      return
    }
    setBusy(true)
    try {
      await onSave(v)
      setDraft(null)
      toast('Saved')
    } catch (err) {
      toast(errorMessage(err, "Couldn't save."), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="set-field">
      <label className="set-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field"
        value={draft ?? value}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete={autoComplete}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setDraft(null)
        }}
        aria-busy={busy}
      />
      {hint && <p className="set-hint">{hint}</p>}
    </div>
  )
}

export function SkeletonRows({ n = 4 }: { n?: number }) {
  return (
    <div className="set-card">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="set-row">
          <span className="set-row-text">
            <span className="skel set-skel-line" style={{ width: `${40 + ((i * 17) % 35)}%` }} />
          </span>
          <span className="skel set-skel-toggle" />
        </div>
      ))}
    </div>
  )
}

export function LoadError({ error }: { error: Error | null }) {
  if (!error) return null
  return (
    <div className="set-banner" role="status">
      <Icon name="eye-off" size={18} />
      <span>Couldn't load your saved settings, so defaults are shown. Changes may not save.</span>
    </div>
  )
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="set-spinner" style={{ width: size, height: size }} aria-hidden="true" />
}
