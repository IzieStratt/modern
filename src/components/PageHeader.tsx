import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from './Icon'

/** Big serif page title like the app's "Week 27" / "isareyes" headers. */
export function PageHeader({
  title,
  subtitle,
  actions,
  back,
  sticky,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  back?: boolean | string
  sticky?: boolean
}) {
  const navigate = useNavigate()
  return (
    <header className={`page-head ${sticky ? 'sticky' : ''}`}>
      {back && (
        <button
          className="icon-btn page-back"
          aria-label="Back"
          onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
        >
          <Icon name="back" size={24} stroke={2} />
        </button>
      )}
      <div className="page-head-text">
        <motion.h1
          className="page-title display"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {title}
        </motion.h1>
        {subtitle && <div className="page-sub">{subtitle}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}
