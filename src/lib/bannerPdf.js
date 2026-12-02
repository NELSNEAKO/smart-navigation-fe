// Wraps a banner image in a one-page PDF at its exact print size, so print software opens it at
// the right size (36 × 72 in, 80 × 200 cm…). pdf-lib (MIT) is loaded only when a PDF is made.
const POINTS_PER_IN = 72
const CM_PER_IN = 2.54
export const PDF_MAX_IN = 200 // PDF readers' page limit: 14 400 pt = 200 in per side

/** Page size in points for { w, h, unit }. */
export function pdfPageSize({ w, h, unit = 'in' }) {
  const inW = unit === 'cm' ? w / CM_PER_IN : w
  const inH = unit === 'cm' ? h / CM_PER_IN : h
  return { width: inW * POINTS_PER_IN, height: inH * POINTS_PER_IN, inW, inH }
}

/** A plain-words problem if the size can't be a PDF page, else ''. */
export function pdfSizeProblem(size) {
  const { inW, inH } = pdfPageSize(size)
  return inW > PDF_MAX_IN || inH > PDF_MAX_IN ? `PDF pages can be at most ${PDF_MAX_IN} in (5 m) per side. Use the PNG for this size.` : ''
}

/** PNG Blob + print size → PDF Blob with one full-bleed page of that size. */
export async function bannerPdf(pngBlob, size, { title = 'TCC banner' } = {}) {
  const problem = pdfSizeProblem(size)
  if (problem) throw new Error(problem)
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle(title)
  doc.setCreator('TCC Campus Navigator')
  doc.setProducer('TCC Campus Navigator')
  const img = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()))
  const { width, height } = pdfPageSize(size)
  const page = doc.addPage([width, height])
  page.drawImage(img, { x: 0, y: 0, width, height })
  const bytes = await doc.save()
  return new Blob([bytes], { type: 'application/pdf' })
}
