import { create } from 'zustand'

export type ViewerItem = {
  id: string
  ownerId: string
  weekId?: string
  url: string
  videoUrl?: string | null
  width?: number
  height?: number
  createdAt?: unknown
  locationName?: string | null
  note?: string | null
  albumId?: string
  raw?: Record<string, unknown>
}

export type ViewerState = {
  items: ViewerItem[]
  index: number
  /** Optional label in the header, e.g. "Week 27" or an album name */
  context?: string
  ownerName?: string
}

type Toast = { id: number; text: string; tone?: 'default' | 'error' }

type UI = {
  viewer: ViewerState | null
  openViewer: (v: ViewerState) => void
  closeViewer: () => void
  setViewerIndex: (i: number) => void

  composer: { weekId?: string; albumId?: string } | null
  openComposer: (opts?: { weekId?: string; albumId?: string }) => void
  closeComposer: () => void

  toasts: Toast[]
  toast: (text: string, tone?: Toast['tone']) => void
  dismissToast: (id: number) => void
}

let toastId = 0

export const useUI = create<UI>((set) => ({
  viewer: null,
  openViewer: (viewer) => set({ viewer }),
  closeViewer: () => set({ viewer: null }),
  setViewerIndex: (index) => set((s) => (s.viewer ? { viewer: { ...s.viewer, index } } : s)),

  composer: null,
  openComposer: (opts) => set({ composer: opts ?? {} }),
  closeComposer: () => set({ composer: null }),

  toasts: [],
  toast: (text, tone = 'default') => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3200)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = (text: string, tone?: Toast['tone']) => useUI.getState().toast(text, tone)
