// Keep only photos needed by the active preview (at most 12). Changes to
// layout and aspect ratio reuse the same decoding work.
export function createBitmapCache() {
  const entries = new Map<string, { bitmap: Promise<ImageBitmap>; controller: AbortController }>()

  function retain(urls: string[]) {
    for (const [url, entry] of entries) {
      if (urls.includes(url)) continue
      entries.delete(url)
      entry.controller.abort()
      void entry.bitmap.then((bitmap) => bitmap.close(), () => {})
    }
  }

  function load(url: string) {
    const existing = entries.get(url)
    if (existing) return existing.bitmap
    const controller = new AbortController()
    const bitmap = fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Couldn't load a photo (${response.status}).`)
        return response.blob()
      })
      .then((blob) => createImageBitmap(blob))
    entries.set(url, { bitmap, controller })
    bitmap.catch(() => {
      if (entries.get(url)?.bitmap === bitmap) entries.delete(url)
    })
    return bitmap
  }

  return { load, retain }
}
