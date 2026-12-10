import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'

type ConfirmOpts = { title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean }

/** Promise-based confirmation sheet. Render `sheet` somewhere in the tree. */
export function useConfirm() {
  const [open, setOpen] = useState(false)
  const [opts, setOpts] = useState<ConfirmOpts>({ title: '' })
  const resolver = useRef<((v: boolean) => void) | null>(null)

  const confirm = useCallback((o: ConfirmOpts) => {
    resolver.current?.(false)
    setOpts(o)
    setOpen(true)
    return new Promise<boolean>((res) => {
      resolver.current = res
    })
  }, [])

  const close = useCallback((v: boolean) => {
    resolver.current?.(v)
    resolver.current = null
    setOpen(false)
  }, [])

  const sheet = (
    <Sheet open={open} onClose={() => close(false)} title={opts.title} width={420}>
      {opts.body && <div className="alb-confirm-body">{opts.body}</div>}
      <div className="alb-confirm-actions">
        <button className="pill ghost" onClick={() => close(false)}>
          Cancel
        </button>
        <button className={`pill ${opts.danger ? 'alb-danger-solid' : 'solid'}`} onClick={() => close(true)} autoFocus>
          {opts.confirmLabel ?? 'Confirm'}
        </button>
      </div>
    </Sheet>
  )
  return { confirm, sheet }
}
