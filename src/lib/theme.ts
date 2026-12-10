import { create } from 'zustand'

export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'retro-web:theme'

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'light' || v === 'dark' || v === 'system') return v
  } catch {
    /* storage unavailable */
  }
  return 'system'
}

function apply(pref: ThemePref) {
  const root = document.documentElement
  if (pref === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', pref)
  const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#ffffff')
}

export const useTheme = create<{ pref: ThemePref; set: (p: ThemePref) => void }>((set) => ({
  pref: read(),
  set: (pref) => {
    try {
      localStorage.setItem(KEY, pref)
    } catch {
      /* ignore */
    }
    apply(pref)
    set({ pref })
  },
}))

apply(read())
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => apply(useTheme.getState().pref))
