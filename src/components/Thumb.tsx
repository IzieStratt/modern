import { useState } from 'react'

/** Fade in the initial image. When scrubbing, keep the same loaded image
 * visible while the browser decodes the next source. */
export function Thumb({ src, alt = '', className = '', fit = 'cover' }: { src?: string | null; alt?: string; className?: string; fit?: 'cover' | 'contain' }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState<string>()
  if (!src || failed === src) return <span className={`thumb thumb-empty ${className}`} />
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
      onError={() => setFailed(src)}
    />
  )
}
