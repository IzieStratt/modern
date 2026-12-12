import { useMemo } from 'react'
import { create } from 'zustand'
import { mediaRefOf } from '../data/api'
import { useComments } from '../data/hooks'
import type { MediaDoc } from '../data/types'

/**
 * Captions written this session, by media id. The viewer holds a snapshot of the
 * media doc, so its captionCommentId doesn't update when the owner adds one.
 */
const usePostedCaptions = create<{
  /** The caption comment id, or null once the caption was deleted. */
  ids: Record<string, string | null>
  set: (mediaId: string, commentId: string | null) => void
}>()((set) => ({ ids: {}, set: (mediaId, commentId) => set((s) => ({ ids: { ...s.ids, [mediaId]: commentId } })) }))

/** The id of the comment that holds the post's caption, if it has one. */
export function useCaptionId(item: MediaDoc) {
  const posted = usePostedCaptions((s) => s.ids[item.id])
  return posted !== undefined ? posted : (item.captionCommentId ?? null)
}

/** Records a caption written or removed here, so views of this post's snapshot pick it up. */
export const rememberCaption = (mediaId: string, commentId: string | null) => usePostedCaptions.getState().set(mediaId, commentId)

/** The post's caption comment, if it has one, and its id. */
export function useCaption(item: MediaDoc, enabled = true) {
  const ref = useMemo(() => mediaRefOf(item), [item])
  const captionId = useCaptionId(item)
  const { data } = useComments(enabled && captionId ? ref : null)
  return { id: captionId, caption: data?.find((c) => c.id === captionId) }
}

