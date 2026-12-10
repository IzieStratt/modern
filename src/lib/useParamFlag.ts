import { useEffect } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Opens a sheet when the URL carries `?name=1` (used by the command palette and
 * deep links), then strips the flag so Back doesn't reopen it.
 */
export function useParamFlag(name: string, open: () => void) {
  const [params, setParams] = useSearchParams()
  const on = params.has(name)
  useEffect(() => {
    if (!on) return
    open()
    setParams(
      (p) => {
        p.delete(name)
        return p
      },
      { replace: true },
    )
  }, [on, name, open, setParams])
}
