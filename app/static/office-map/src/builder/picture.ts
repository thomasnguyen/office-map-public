// A floor plan file as a picture the reader can take: PNG, JPEG, or the first page of a one-page PDF (drawn
// with pdf.js, loaded only when a PDF is picked). It is flattened onto white and shrunk until it fits the
// backend's limit (shared/planTrace.js MAX_IMAGE_CHARS), and kept sharper for the faint copy under the grid.
import { MAX_IMAGE_CHARS } from '../../../../shared/planTrace.js'

export interface Picture {
  /** what is sent: a JPEG data: URL under MAX_IMAGE_CHARS */
  dataUrl: string
  width: number
  height: number
  /** the sharper copy shown under the grid */
  underlay: string
}

const TYPES = ['image/png', 'image/jpeg', 'application/pdf']
export const ACCEPT = '.png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf'

async function pdfCanvas(file: File): Promise<HTMLCanvasElement> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  if (doc.numPages !== 1) throw new Error(`That PDF has ${doc.numPages} pages. Upload a one-page PDF, or a picture of the one floor.`)
  const page = await doc.getPage(1)
  const base = page.getViewport({ scale: 1 })
  const scale = 2000 / Math.max(base.width, base.height)
  const vp = page.getViewport({ scale })
  const c = document.createElement('canvas')
  c.width = Math.round(vp.width)
  c.height = Math.round(vp.height)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise
  return c
}

async function imageSource(file: File): Promise<{ src: CanvasImageSource; w: number; h: number }> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const c = await pdfCanvas(file)
    return { src: c, w: c.width, h: c.height }
  }
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error("That picture couldn't be opened. Use a PNG, JPEG or one-page PDF.")
  })
  return { src: bmp, w: bmp.width, h: bmp.height }
}

function draw(src: CanvasImageSource, w: number, h: number, long: number, quality: number) {
  const k = Math.min(1, long / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * k))
  c.height = Math.max(1, Math.round(h * k))
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(src, 0, 0, c.width, c.height)
  return { url: c.toDataURL('image/jpeg', quality), width: c.width, height: c.height }
}

export async function readPicture(file: File): Promise<Picture> {
  if (!TYPES.includes(file.type) && !/\.(png|jpe?g|pdf)$/i.test(file.name)) throw new Error('Upload a PNG, JPEG or one-page PDF.')
  if (file.size > 25 * 1024 * 1024) throw new Error('That file is over 25 MB. Try a smaller export of the plan.')
  const { src, w, h } = await imageSource(file)
  if (w < 64 || h < 64) throw new Error('That picture is too small to read.')
  const underlay = draw(src, w, h, 1800, 0.82).url
  for (const [long, q] of [
    [1600, 0.8],
    [1400, 0.75],
    [1200, 0.72],
    [1024, 0.7],
    [880, 0.66],
    [760, 0.6],
    [640, 0.55],
    [560, 0.5],
  ] as const) {
    const d = draw(src, w, h, long, q)
    if (d.url.length <= MAX_IMAGE_CHARS) return { dataUrl: d.url, width: d.width, height: d.height, underlay }
  }
  throw new Error('That picture is too detailed to send. Crop it to the one floor and try again.')
}
