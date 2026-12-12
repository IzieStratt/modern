import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Thumb } from '../../components/Thumb'
import type { MediaDoc } from '../../data/types'
import { layoutRows } from './albumUtils'

/** Rows of photos whose widths follow each image's aspect ratio. */
export function JustifiedGrid({
  items,
  onOpen,
  rowHeight = 220,
  gap = 4,
}: {
  items: MediaDoc[]
  onOpen: (m: MediaDoc) => void
  rowHeight?: number
  gap?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(Math.floor(el.clientWidth))
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0]?.contentRect.width ?? 0)
      setWidth((prev) => (prev === w ? prev : w))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const target = width && width < 560 ? Math.round(rowHeight * 0.66) : rowHeight
  const rows = useMemo(() => layoutRows(items, width, target, gap), [items, width, target, gap])

  return (
    <div ref={ref} className="alb-jgrid" style={{ gap }}>
      {rows.map((r, i) => (
        <div key={i} className="alb-jrow" style={{ height: r.h, gap }}>
          {r.tiles.map(({ m, w }) => (
            <button key={m.id} className="alb-tile" data-media-id={m.id} style={{ width: w }} onClick={() => onOpen(m)} aria-label="Open photo">
              <Thumb src={m.fullSizeURL} />
              {m.videoURL && (
                <span className="alb-tile-badge">
                  <Icon name="play" size={14} />
                </span>
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
