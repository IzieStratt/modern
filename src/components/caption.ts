import { useMemo } from 'react'
import { create } from 'zustand'
import { mediaRefOf } from '../data/api'
import { useCommentsWithSource } from '../data/hooks'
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

/**
 * The post's caption comment, if it has one, and its id. `ready` is false while the post
 * names a caption that hasn't loaded yet (a cached answer may simply not have it).
 */
export function useCaption(item: MediaDoc, enabled = true) {
  const ref = useMemo(() => mediaRefOf(item), [item])
  const captionId = useCaptionId(item)
  const { data, loading, error } = useCommentsWithSource(enabled && captionId ? ref : null)
  const caption = data?.items.find((c) => c.id === captionId)
  // Only a fresh, successful answer without the comment means the caption is really gone.
  return { id: captionId, caption, ready: !captionId || !!caption || (!!data && !data.fromCache && !loading && !error) }
}

