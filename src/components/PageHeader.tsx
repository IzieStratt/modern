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
        <h1 className="page-title display">{title}</h1>
        {subtitle && <div className="page-sub">{subtitle}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}
