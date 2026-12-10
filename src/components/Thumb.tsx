import { useState } from 'react'

/** Image that fades in once decoded, over a neutral placeholder. */
export function Thumb({ src, alt = '', className = '', fit = 'cover' }: { src?: string | null; alt?: string; className?: string; fit?: 'cover' | 'contain' }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <span className={`thumb thumb-empty ${className}`} />
  return (
    <img
      className={`thumb ${loaded ? 'is-loaded' : ''} ${className}`}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{ objectFit: fit }}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  )
}
