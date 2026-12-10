import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../components/Icon'

/** Minimal full-screen photo view for chat photos (they aren't real posts). */
export function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!src) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [src, onClose])

  return createPortal(
    <AnimatePresence>
      {src && (
        <motion.div
          className="msg-lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Photo"
        >
          <motion.img
            src={src}
            alt=""
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            draggable={false}
          />
          <div className="msg-lightbox-actions">
            <a
              className="icon-btn glass"
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open original"
              title="Open original"
              onClick={(e) => e.stopPropagation()}
            >
              <Icon name="download" size={20} />
            </a>
            <button className="icon-btn glass" onClick={onClose} aria-label="Close" title="Close (Esc)">
              <Icon name="close" size={20} stroke={2} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
