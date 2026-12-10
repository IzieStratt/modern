import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { Avatar } from '../../../components/Avatar'
import { Icon } from '../../../components/Icon'
import { setFullName, setHomebase, setProfilePhoto, setUsername, updatePrivateSettings } from '../../../data/api'
import { useMe, useUid, useUserInfo } from '../../../data/hooks'
import { errorMessage } from '../../../lib/errors'
import { toast } from '../../../lib/ui'
import { Group, Spinner, TextSetting } from '../controls'
import { cropSquareJpeg } from '../crop'
import { usePrivateFlags } from '../hooks'

const USERNAME_RE = /^[a-z0-9._]{3,30}$/

export function ProfileSection() {
  const uid = useUid()
  const { data: me, loading } = useMe()
  const { data: info } = useUserInfo(uid)

  return (
    <>
      <Group>
        <PhotoPicker me={me ?? null} loading={loading && !me} />
      </Group>
      <Group title="About you">
        <div className="set-fields">
          <TextSetting
            label="Full name"
            required
            value={me?.fullName ?? ''}
            placeholder="Your name"
            maxLength={60}
            autoComplete="name"
            onSave={(v) => setFullName(v)}
          />
          <UsernameField current={me?.username ?? ''} />
          <TextSetting
            label="Homebase"
            value={info?.homebase ?? ''}
            placeholder="e.g. Melbourne"
            maxLength={80}
            hint="Where you're based. Shown on your profile."
            onSave={(v) => setHomebase(v)}
          />
          <BirthdayField />
        </div>
      </Group>
    </>
  )
}

function PhotoPicker({
  me,
  loading,
}: {
  me: { username?: string; fullName?: string; profilePhotoURL?: string } | null
  loading: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)

  // Release the object URL when it's replaced or the screen unmounts.
  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview)
  }, [preview])

  const remote = me?.profilePhotoURL ?? null
  const shown = preview ?? remote
  const key = preview ? `local-${version}` : (remote ?? 'none')

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const blob = await cropSquareJpeg(file, 1024)
      setPreview(URL.createObjectURL(blob))
      setVersion((v) => v + 1)
      await setProfilePhoto(blob)
      toast('Profile photo updated')
    } catch (err) {
      setPreview(null)
      toast(errorMessage(err, "Couldn't update your photo."), 'error')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="set-photo">
      <div className="set-avatar">
        {loading ? (
          <span className="skel set-avatar-skel" />
        ) : (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={key}
              className="set-avatar-layer"
              initial={{ opacity: 0, scale: 0.82, filter: 'blur(8px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.12, filter: 'blur(4px)' }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            >
              <Avatar user={{ ...me, profilePhotoURL: shown }} size={112} />
            </motion.div>
          </AnimatePresence>
        )}
        <AnimatePresence>
          {busy && (
            <motion.div
              className="set-avatar-busy"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <Spinner size={26} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="set-photo-text">
        <b>{me?.fullName || me?.username || 'Your profile'}</b>
        {me?.username && <small>@{me.username}</small>}
        <button className="pill sm" disabled={busy || loading} onClick={() => input.current?.click()}>
          <Icon name="camera" size={17} />
          {busy ? 'Uploading…' : 'Change photo'}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
    </div>
  )
}

function UsernameField({ current }: { current: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const id = useId()
  const value = draft ?? current
  const dirty = draft !== null && draft !== current
  const valid = USERNAME_RE.test(value)

  const save = async () => {
    if (!dirty || !valid || busy) return
    setBusy(true)
    setErr(null)
    try {
      await setUsername(value)
      setDraft(null)
      toast('Username updated')
    } catch (e) {
      setErr(errorMessage(e, "Couldn't change your username. It may already be taken."))
    } finally {
      setBusy(false)
    }
  }

  const problem =
    err ??
    (dirty && !valid
      ? value.length < 3
        ? 'At least 3 characters.'
        : value.length > 30
          ? 'At most 30 characters.'
          : 'Only lowercase letters, numbers, periods and underscores.'
      : null)

  return (
    <div className="set-field">
      <label className="set-label" htmlFor={id}>
        Username
      </label>
      <form
        className="set-inline"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="set-prefixed">
          <span aria-hidden="true">@</span>
          <input
            id={id}
            className="field"
            value={value}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={30}
            onChange={(e) => {
              setDraft(e.target.value.toLowerCase().replace(/\s+/g, ''))
              setErr(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft(null)
                setErr(null)
              }
            }}
            aria-invalid={!!problem}
          />
        </div>
        <AnimatePresence initial={false}>
          {dirty && (
            <motion.button
              type="submit"
              className="pill solid"
              disabled={!valid || busy}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
            >
              {busy ? <Spinner size={16} /> : 'Save'}
            </motion.button>
          )}
        </AnimatePresence>
      </form>
      <p className={`set-hint ${problem ? 'is-error' : ''}`}>
        {problem ?? '3–30 characters: lowercase letters, numbers, periods and underscores.'}
      </p>
    </div>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')

function BirthdayField() {
  const { s } = usePrivateFlags()
  const b = s.birthday
  const stored = b?.year && b.month && b.day ? `${String(b.year).padStart(4, '0')}-${pad(b.month)}-${pad(b.day)}` : ''
  const [draft, setDraft] = useState<string | null>(null)
  const id = useId()
  const [max] = useState(() => {
    const today = new Date()
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  })

  const commit = async () => {
    if (draft === null || draft === stored) {
      setDraft(null)
      return
    }
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(draft)
    // Birthday feeds the app's age gate, so it can be changed but not removed.
    if (!m) {
      setDraft(null)
      return
    }
    try {
      await updatePrivateSettings({
        birthday: { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) },
      })
      setDraft(null)
      toast('Saved')
    } catch (err) {
      toast(errorMessage(err, "Couldn't save your birthday."), 'error')
    }
  }

  return (
    <div className="set-field">
      <label className="set-label" htmlFor={id}>
        Birthday
      </label>
      <input
        id={id}
        type="date"
        className="field set-date"
        value={draft ?? stored}
        min="1900-01-01"
        max={max}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <p className="set-hint">Saved to your private settings.</p>
    </div>
  )
}
