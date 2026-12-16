/**
 * Whether a CMS image is a drawing (dark lines on a white ground: a diagram,
 * ASCII art, a sketch) rather than a photo (16 Dec 2026). The site's duotone
 * is a photographic negative (main.css, app.vue's #duotone-silver): on a
 * drawing it turns the white ground into its darkest grey and the lines into
 * faint near-white ones, a dull grey block. A drawing takes a positive grey
 * instead (img.is-line-art, main.css).
 *
 * Measured in the browser from the image's own pixels, read through
 * /api/cms-media (the CMS sends no CORS headers): a drawing is mostly near-white,
 * with nearly nothing in the mid-tones. Until it's known (and on the server),
 * false: the usual duotone. One measure per URL, shared.
 */
const cache = new Map<string, Promise<boolean>>()

// Of the pixels, at least this share near-white (luma above PAPER)…
const PAPER = 0.88
const PAPER_SHARE = 0.6
// …and at most this share in the mid-tones (a photo's skies and walls).
const MID = [0.25, 0.75] as const
const MID_SHARE = 0.12

function measure(url: string): Promise<boolean> {
  return (async () => {
    const src = new URL(url, window.location.href)
    const same = src.origin === window.location.origin
    const response = await fetch(same ? src.href : `/api/cms-media?src=${encodeURIComponent(src.href)}`)
    if (!response.ok) return false
    const bitmap = await createImageBitmap(await response.blob())
    const w = 120
    const h = Math.max(1, Math.round((w * bitmap.height) / bitmap.width))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false
    // Transparent pixels count as paper.
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bitmap, 0, 0, w, h)
    bitmap.close()
    const d = ctx.getImageData(0, 0, w, h).data
    let paper = 0
    let mid = 0
    const total = w * h
    for (let i = 0; i < d.length; i += 4) {
      const v = (0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!) / 255
      if (v > PAPER) paper++
      else if (v > MID[0] && v < MID[1]) mid++
    }
    return paper / total >= PAPER_SHARE && mid / total <= MID_SHARE
  })().catch(() => false)
}

export function useLineArt(url: () => string | null | undefined) {
  const lineArt = ref(false)
  if (import.meta.server) return lineArt
  watch(url, (value) => {
    lineArt.value = false
    if (!value) return
    let pending = cache.get(value)
    if (!pending) {
      pending = measure(value)
      cache.set(value, pending)
    }
    pending.then((result) => {
      if (url() === value) lineArt.value = result
    })
  }, { immediate: true })
  return lineArt
}
