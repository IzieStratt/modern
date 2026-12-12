import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Lets mouse users swipe a horizontal scroller (touch already works natively).
 * Adds momentum, suppresses the click that ends a drag, and reports whether
 * there's more content to either side so arrow buttons can be shown.
 */
export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    const start = el.scrollLeft <= 2
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let down = false
    let moved = false
    let startX = 0
    let startLeft = 0
    let lastX = 0
    let lastT = 0
    let vel = 0
    let raf = 0

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      down = true
      moved = false
      startX = lastX = e.clientX
      startLeft = el.scrollLeft
      lastT = performance.now()
      vel = 0
      cancelAnimationFrame(raf)
      el.style.scrollSnapType = ''
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      const dx = e.clientX - startX
      if (!moved && Math.abs(dx) > 5) {
        moved = true
        el.style.scrollSnapType = 'none'
        el.style.cursor = 'grabbing'
        el.setPointerCapture(e.pointerId)
      }
      if (moved) {
        el.scrollLeft = startLeft - dx
        const now = performance.now()
        vel = (e.clientX - lastX) / Math.max(1, now - lastT)
        lastX = e.clientX
        lastT = now
      }
    }
    const onUp = (e: PointerEvent) => {
      if (!down) return
      down = false
      el.style.cursor = ''
      if (!moved) return
      try {
        el.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      if (performance.now() - lastT > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.style.scrollSnapType = ''
        return
      }
      let v = -vel * 16
      const step = () => {
        v *= 0.92
        el.scrollLeft += v
        if (Math.abs(v) > 0.5) raf = requestAnimationFrame(step)
        else el.style.scrollSnapType = ''
      }
      raf = requestAnimationFrame(step)
    }
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault()
        e.stopPropagation()
        moved = false
      }
    }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    el.addEventListener('click', onClick, true)
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    update()
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.removeEventListener('click', onClick, true)
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [update])

  const scrollBy = useCallback((dir: 1 | -1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [])

  return { ref, edges, scrollBy, update }
}
