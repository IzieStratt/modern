import { deleteField, doc, setDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

/** Remove the album's cover photo so it falls back to its gradient. */
export const clearJournalCoverPhoto = (journalId: string) =>
  setDoc(doc(db, 'journals', journalId), { profilePhotoURL: deleteField() }, { merge: true })

/** Shrink a picked image to a sensible cover size (JPEG). Falls back to the original file. */
export async function downscaleImage(file: File, max = 1800): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * s)
    c.height = Math.round(bmp.height * s)
    const ctx = c.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close()
    return await new Promise<Blob>((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that image.'))), 'image/jpeg', 0.88),
    )
  } catch {
    return file
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Public view link, same `{slug}_{first 7 of sharer uid}` shape as invite links. */
export const publicLinkOf = (slug: string, uid: string) => `https://retro.app/jv/${slug}_${uid.slice(0, 7)}`

export const E164 = /^\+[1-9]\d{6,14}$/
export const normalizePhone = (s: string) => s.replace(/[\s\-().]/g, '')
