import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { updatePrivateSettings } from '../../data/api'
import { usePrivateSettings } from '../../data/hooks'
import type { PrivateSettings } from '../../data/types'
import { errorMessage } from '../../lib/errors'
import { toast } from '../../lib/ui'

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  )
}

/** Current time in ms, refreshed every `everyMs`. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

/**
 * Optimistic local overrides. `run` shows `value` immediately, performs the write,
 * then drops the override (the live doc has caught up by then). On error it reverts
 * and shows a toast.
 */
export function useOptimistic() {
  const [over, setOver] = useState<Record<string, unknown>>({})
  const run = useCallback(async (key: string, value: unknown, write: () => Promise<unknown>) => {
    setOver((o) => ({ ...o, [key]: value }))
    try {
      await write()
      return true
    } catch (err) {
      toast(errorMessage(err, "Couldn't save that setting."), 'error')
      return false
    } finally {
      setOver((o) => {
        const next = { ...o }
        delete next[key]
        return next
      })
    }
  }, [])
  const pick = useCallback(<T,>(key: string, actual: T): T => (key in over ? (over[key] as T) : actual), [over])
  return { run, pick }
}

type BoolKey = {
  [K in keyof PrivateSettings]-?: NonNullable<PrivateSettings[K]> extends boolean ? K : never
}[keyof PrivateSettings]

export type EmailKey = keyof NonNullable<PrivateSettings['notificationEmailDisabledFor']>

/**
 * `users/{uid}/settings/private`, with optimistic toggles. A missing doc (or a read
 * error) is treated as all defaults.
 */
export function usePrivateFlags() {
  const { data, loading, error } = usePrivateSettings()
  const { run, pick } = useOptimistic()
  const s: PrivateSettings = data ?? {}

  /**
   * A switch bound to a boolean field. `invert` for `…Disabled` fields, where the
   * switch shows "enabled". `fallback` is the switch state when the field is unset.
   */
  const flag = (key: BoolKey, opts: { invert?: boolean; fallback?: boolean } = {}) => {
    const { invert = false, fallback = true } = opts
    const stored = s[key]
    const actual = stored === undefined ? fallback : invert ? !stored : stored
    return {
      on: pick(key, actual),
      onChange: (next: boolean) => void run(key, next, () => updatePrivateSettings({ [key]: invert ? !next : next })),
    }
  }

  /** Email opt-outs live in a map; a nested merge write leaves the other keys alone. */
  const emailFlag = (key: EmailKey) => {
    const actual = !s.notificationEmailDisabledFor?.[key]
    return {
      on: pick(`email.${key}`, actual),
      onChange: (next: boolean) =>
        void run(`email.${key}`, next, () => updatePrivateSettings({ notificationEmailDisabledFor: { [key]: !next } })),
    }
  }

  return { s, loading: loading && !data, error, flag, emailFlag, run, pick }
}
