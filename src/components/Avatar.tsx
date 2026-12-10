import { useState } from 'react'

type AvatarUser = { username?: string; fullName?: string; profilePhotoURL?: string | null } | null | undefined

export function Avatar({ user, size = 32, ring }: { user: AvatarUser; size?: number; ring?: boolean }) {
  const [failed, setFailed] = useState(false)
  const name = user?.fullName || user?.username || ''
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        boxShadow: ring ? '0 0 0 2px var(--bg), 0 0 0 3.5px var(--ink)' : undefined,
      }}
    >
      {user?.profilePhotoURL && !failed ? (
        <img src={user.profilePhotoURL} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  )
}
