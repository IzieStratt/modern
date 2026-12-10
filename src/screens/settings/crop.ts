async function decode(file: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; done: () => void }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() }
  } catch {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    try {
      await img.decode()
    } catch {
      URL.revokeObjectURL(url)
      throw new Error("Couldn't read that image. Try a JPEG or PNG.")
    }
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) }
  }
}

/** Crops the image to a centred square and scales it to `size`×`size` JPEG. */
export async function cropSquareJpeg(file: Blob, size = 1024, quality = 0.9): Promise<Blob> {
  const { src, w, h, done } = await decode(file)
  try {
    if (!w || !h) throw new Error("Couldn't read that image.")
    const side = Math.min(w, h)
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error("Your browser couldn't process that image.")
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Couldn't process that image."))),
        'image/jpeg',
        quality,
      ),
    )
  } finally {
    done()
  }
}
