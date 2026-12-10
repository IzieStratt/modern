import type { MediaDoc } from '../data/types'
import { create } from 'zustand'

export type ViewerItem = MediaDoc

export type ViewerState = {
  items: ViewerItem[]
  index: number
  /** Optional label in the header, e.g. "Week 27" or an album name */
  context?: string
  /** Called when the user advances past the last item (e.g. jump to next friend). */
  onEnd?: () => void
  /** Called when an item is shown (e.g. to mark a week as seen). */
  onShow?: (item: MediaDoc, index: number) => void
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
