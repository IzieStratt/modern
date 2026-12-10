import '@fontsource/chango'
import '@fontsource/cedarville-cursive'
import '@fontsource/silkscreen'
import '@fontsource-variable/bricolage-grotesque'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { useState, type PointerEvent, type ReactNode } from 'react'
import { COVER_GRADIENTS } from '../../data/api'
import type { CoverFont } from '../../data/types'
import { FONTS, fontOf, gradientOf, normHex, titleSize, type CoverLook } from './albumUtils'
import './albums.css'

const SPRING = { stiffness: 260, damping: 22, mass: 0.6 }
const MAX_TILT = 6

/** An album rendered as a book cover. `tilt` follows the pointer in 3D. */
export function BookCover({
  look,
  tilt = false,
  className = '',
  children,
}: {
  look: CoverLook | null | undefined
  tilt?: boolean
  className?: string
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  const live = tilt && !reduce
  const rx = useSpring(0, SPRING)
  const ry = useSpring(0, SPRING)
  const lift = useSpring(0, SPRING)
  const gx = useMotionValue(50)
  const gy = useMotionValue(20)
  const y = useTransform(lift, (v) => v * -6)
  const glare = useMotionTemplate`radial-gradient(120% 90% at ${gx}% ${gy}%, rgba(255,255,255,0.26), rgba(255,255,255,0) 55%)`
  // Remember which URL failed, so a new cover photo gets a fresh try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const photoFailed = !!look?.profilePhotoURL && failedUrl === look.profilePhotoURL

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!live || e.pointerType === 'touch') return
    const r = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    ry.set(px * MAX_TILT * 2)
    rx.set(-py * MAX_TILT * 2)
    lift.set(1)
    gx.set((px + 0.5) * 100)
    gy.set((py + 0.5) * 100)
  }
  const onLeave = () => {
    rx.set(0)
    ry.set(0)
    lift.set(0)
  }

  const font = fontOf(look?.coverFont)
  const name = look?.name?.trim() ?? ''
  const grad = gradientOf(look?.coverGradientVariant)
  const photo = look?.profilePhotoURL && !photoFailed ? look.profilePhotoURL : null

  return (
    <motion.div
      className={`alb-cover ${live ? 'is-tilt' : ''} ${photo ? 'has-photo' : ''} ${className}`}
      style={live ? { rotateX: rx, rotateY: ry, y, transformPerspective: 900 } : undefined}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div className="alb-cover-bg" style={{ background: grad }} />
      {photo && (
        <>
          <img className="alb-cover-photo" src={photo} alt="" loading="lazy" draggable={false} onError={() => setFailedUrl(photo)} />
          <div className="alb-cover-tint" style={{ background: grad }} />
        </>
      )}
      <div className="alb-cover-spine" />
      {name && !look?.hideCoverName && (
        <div
          className={`alb-cover-title font-${font.id}`}
          style={{
            fontFamily: font.family,
            fontWeight: font.weight,
            letterSpacing: font.tracking,
            fontSize: `${titleSize(font, name)}cqw`,
          }}
        >
          {name}
        </div>
      )}
      {live && <motion.div className="alb-cover-glare" style={{ background: glare, opacity: lift }} />}
      {children}
    </motion.div>
  )
}

export function FontPicker({ value, onChange, disabled }: { value?: CoverFont; onChange: (f: CoverFont) => void; disabled?: boolean }) {
  const cur = fontOf(value).id
  return (
    <div className="alb-fonts" role="radiogroup" aria-label="Cover font">
      {FONTS.map((f) => (
        <button
          key={f.id}
          type="button"
          role="radio"
          aria-checked={cur === f.id}
          aria-label={f.label}
          title={f.label}
          disabled={disabled}
          className={`alb-font ${cur === f.id ? 'on' : ''}`}
          onClick={() => onChange(f.id)}
        >
          <span style={{ fontFamily: f.family, fontWeight: f.weight }}>Aa</span>
          <small>{f.label}</small>
        </button>
      ))}
    </div>
  )
}

export function GradientPicker({ value, onChange, disabled }: { value?: string; onChange: (hex: string) => void; disabled?: boolean }) {
  const cur = normHex(value)
  return (
    <div className="alb-swatches" role="radiogroup" aria-label="Cover colour">
      {COVER_GRADIENTS.map((hex) => (
        <button
          key={hex}
          type="button"
          role="radio"
          aria-checked={cur === hex}
          aria-label={`#${hex}`}
          disabled={disabled}
          className={`alb-swatch ${cur === hex ? 'on' : ''}`}
          style={{ background: gradientOf(hex) }}
          onClick={() => onChange(hex)}
        />
      ))}
    </div>
  )
}
