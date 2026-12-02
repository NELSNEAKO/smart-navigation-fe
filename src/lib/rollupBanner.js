// Tall TCC banner (any portrait size: 36 × 72 in, 80 × 200 cm…) in the TCC style: blue top with a gold-edged diagonal, the logo,
// a campus map tile with a route, "New on campus?", three steps, and a blue bottom band with the QR.
// Drawn on a canvas in an 800 × 2000 design space, scaled to the output size, so every size matches.
import { BRAND } from './brand'
import { drawQr, roundRect, toBlob } from './qrPoster'

const BLUE = BRAND.logoBlue
const GOLD = BRAND.gold
const NAVY = '#0d2b4e' // headline navy
const TINT = '#e3f1fb'
const BLOCK = '#c4e1f5'
const BODY = '#334155'
const FONT = 'Inter, Arial, Helvetica, sans-serif'

// Lucide icons (ISC), 24-unit grid
const ICON = {
  camera: ['M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z', 'M15 13a3 3 0 1 1-6 0a3 3 0 0 1 6 0z'],
  scan: ['M3 7V5a2 2 0 0 1 2-2h2', 'M17 3h2a2 2 0 0 1 2 2v2', 'M21 17v2a2 2 0 0 1-2 2h-2', 'M7 21H5a2 2 0 0 1-2-2v-2', 'M9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'],
  search: ['M18 11a7 7 0 1 1-14 0a7 7 0 0 1 14 0z', 'm20 20-3.5-3.5'],
  pin: ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z', 'M15 10a3 3 0 1 1-6 0a3 3 0 0 1 6 0z'],
}

function icon(ctx, name, cx, cy, size, color) {
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const d of ICON[name]) ctx.stroke(new Path2D(d))
  ctx.restore()
}

function poly(ctx, pts, color) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function circle(ctx, x, y, r, color) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function text(ctx, str, x, y, { size, weight = 400, color = NAVY, spacing = 0, align = 'left' }) {
  ctx.font = `${weight} ${size}px ${FONT}`
  ctx.fillStyle = color
  ctx.textAlign = align
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size}px`
  ctx.fillText(str, x, y)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
}

/** A diamond (square turned 45°) centred at cx, cy with side `side`. */
function diamondPath(ctx, cx, cy, side, r) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(Math.PI / 4)
  roundRect(ctx, -side / 2, -side / 2, side, side, r)
  ctx.restore()
}

/** The campus map tile: axis-aligned blocks and streets inside a diamond, a dotted route to a pin. */
function mapTile(ctx, cx, cy) {
  const side = 247
  diamondPath(ctx, cx, cy, side, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.save()
  diamondPath(ctx, cx, cy, side - 16, 13)
  ctx.clip()
  ctx.fillStyle = TINT
  ctx.fillRect(cx - 200, cy - 200, 400, 400)
  // the tile's 350 × 350 bounding box, origin at its top-left
  const ox = cx - 175
  const oy = cy - 175
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(ox + 115, oy, 20, 350)
  ctx.fillRect(ox + 230, oy, 20, 350)
  ctx.fillRect(ox, oy + 128, 350, 15)
  ctx.fillRect(ox, oy + 238, 350, 15)
  ctx.fillStyle = BLOCK
  for (const [x, y, w, h] of [[138, 79, 79, 40], [257, 88, 53, 32], [42, 160, 64, 61], [143, 160, 34, 61], [185, 160, 37, 61], [259, 160, 69, 61], [138, 262, 79, 53]]) {
    roundRect(ctx, ox + x, oy + y, w, h, 6)
    ctx.fill()
  }
  // dotted route
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.setLineDash([0.1, 9])
  ctx.beginPath()
  ctx.moveTo(ox + 125, oy + 232)
  ctx.lineTo(ox + 125, oy + 135)
  ctx.lineTo(ox + 240, oy + 135)
  ctx.lineTo(ox + 240, oy + 70)
  ctx.stroke()
  ctx.setLineDash([])
  // start dot and destination pin
  circle(ctx, ox + 123, oy + 235, 13, '#ffffff')
  circle(ctx, ox + 123, oy + 235, 9.5, '#64748b')
  circle(ctx, ox + 240, oy + 70, 25, NAVY)
  circle(ctx, ox + 240, oy + 70, 8.5, '#ffffff')
  ctx.restore()
}

/** Splits a title into two lines: everything but the last word, then the last word. */
function titleLines(title) {
  const words = String(title || 'New on campus?').trim().split(/\s+/)
  return words.length > 1 ? [words.slice(0, -1).join(' '), words.at(-1)] : [words[0], '']
}


// ---------------------------------------------------------------- sizes

/** Ready-made print sizes. `unit` is 'in' or 'cm'. 36 × 72 in (3 × 6 ft) is the default tarpaulin. */
export const BANNER_PRESETS = [
  { id: '36x72in', label: '36 × 72 in (3 × 6 ft tarpaulin)', w: 36, h: 72, unit: 'in' },
  { id: '80x200cm', label: '80 × 200 cm (roll-up stand)', w: 80, h: 200, unit: 'cm' },
  { id: '85x200cm', label: '85 × 200 cm (wide roll-up)', w: 85, h: 200, unit: 'cm' },
  { id: '24x48in', label: '24 × 48 in (2 × 4 ft)', w: 24, h: 48, unit: 'in' },
  { id: '24x36in', label: '24 × 36 in (2 × 3 ft poster)', w: 24, h: 36, unit: 'in' },
]
export const DEFAULT_BANNER_SIZE = { preset: '36x72in', w: 36, h: 72, unit: 'in', dpi: 100 }
const MAX_PIXELS = 40e6 // keep downloads within what desktop browsers can draw
const CM_PER_IN = 2.54

/**
 * Pixel size for a print size: { w, h, unit: 'in'|'cm', dpi } → { width, height, dpi, note }.
 * Lowers the resolution if the image would be too big for the browser, and says so in `note`.
 */
export function bannerPixels({ w, h, unit = 'in', dpi = 100 }) {
  const inW = unit === 'cm' ? w / CM_PER_IN : w
  const inH = unit === 'cm' ? h / CM_PER_IN : h
  let d = dpi
  let note = ''
  if (inW * d * inH * d > MAX_PIXELS) {
    d = Math.floor(Math.sqrt(MAX_PIXELS / (inW * inH)))
    note = `Lowered to ${d} dpi so your browser can make it. Banners are read from metres away, so that's still sharp.`
  }
  return { width: Math.round(inW * d), height: Math.round(inH * d), dpi: d, note }
}

/** A problem with a size, in plain words, or '' when it's fine. */
export function bannerSizeProblem({ w, h }) {
  if (!(w > 0) || !(h > 0)) return 'Enter a width and a height.'
  if (h < w * 1.2) return 'This layout is for tall banners: make the height at least 1.2 × the width.'
  if (h > w * 4) return 'Too narrow: make the height at most 4 × the width.'
  return ''
}

// ---------------------------------------------------------------- drawing

/**
 * The TCC banner as a PNG at `size` = { width, height } pixels (any tall shape).
 * Drawn in an 800-wide design space; the reference layout is 800 × 2000 (80 × 200 cm).
 * Other shapes adapt: the top artwork stretches with the height (v); the message and the
 * QR band keep their size unless the banner is too short for them (then they shrink by c);
 * the message sits under the top artwork and the QR band stays at the bottom.
 */
export async function rollupPng({ url, title, subtitle, footer, shortUrl }, size = { width: 3024, height: 7560 }, logo = null) {
  if (typeof size === 'number') size = { width: size, height: Math.round(size * 2.5) }
  await Promise.all(['500', '700', '800'].map((w) => document.fonts?.load(`${w} 40px Inter`).catch(() => {})))
  const W = size.width
  const H = size.height
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  if (!ctx) throw new Error('This device could not create such a large image. Try on a computer.')
  const s = W / 800
  const Hd = H / s // design height
  const v = Hd / 2000 // how much the top artwork stretches
  // Shrink the message and QR band only if they wouldn't fit between the top artwork and the band.
  const c = Math.min(1, (Hd - 734 * v - 15) / (666 + 570))
  const midTop = 734 * v // the message block starts under the top artwork
  const botY = (y) => Hd - (2000 - y) * c // QR band, anchored to the bottom

  ctx.scale(s, s)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 800, Hd)

  // Top blue with a gold edge (stretches with the height)
  poly(ctx, [[0, 0], [800, 0], [800, 364 * v], [0, 734 * v]], GOLD)
  poly(ctx, [[0, 0], [800, 0], [800, 350 * v], [0, 720 * v]], BLUE)
  // Bottom band with a gold edge
  poly(ctx, [[0, botY(1516)], [800, botY(1401)], [800, Hd], [0, Hd]], GOLD)
  poly(ctx, [[0, botY(1530)], [800, botY(1415)], [800, Hd], [0, Hd]], BLUE)

  // Logo + school (top-left)
  ctx.save()
  ctx.scale(c, c)
  circle(ctx, 125, 125, 72.5, 'rgba(255,255,255,0.3)')
  circle(ctx, 125, 125, 65, '#ffffff')
  if (logo) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(125, 125, 62, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(logo, 63, 63, 124, 124)
    ctx.restore()
  }
  text(ctx, 'TALISAY', 210, 105, { size: 30, weight: 800, color: '#ffffff', spacing: 0.01 })
  text(ctx, 'CITY COLLEGE', 210, 136, { size: 30, weight: 800, color: '#ffffff', spacing: 0.01 })
  text(ctx, 'SMART CAMPUS MAP', 210, 166, { size: 18, weight: 500, color: '#ffffff', spacing: 0.1 })
  ctx.restore()

  // Map tile, gold pin diamond, outline diamond: positions follow the stretch, sizes follow c
  const at = (x, y, draw) => {
    ctx.save()
    ctx.translate(x, y * v)
    ctx.scale(c, c)
    draw()
    ctx.restore()
  }
  at(530, 380, () => mapTile(ctx, 0, 0))
  at(265, 595, () => {
    diamondPath(ctx, 0, 0, 134, 15)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    diamondPath(ctx, 0, 0, 120, 11)
    ctx.fillStyle = GOLD
    ctx.fill()
    icon(ctx, 'pin', 0, -2, 56, '#ffffff')
  })
  at(728, 622, () => {
    diamondPath(ctx, 0, 0, 92, 11)
    ctx.fillStyle = TINT
    ctx.fill()
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 6.4
    ctx.stroke()
  })

  // Message + steps (reference coordinates, placed under the artwork, scaled from the left margin)
  ctx.save()
  ctx.translate(60 * (1 - c), midTop - 734 * c)
  ctx.scale(c, c)
  const [line1, line2] = titleLines(title)
  text(ctx, 'CAMPUS MAP', 60, 766, { size: 26, weight: 700, color: BLUE, spacing: 0.1 })
  text(ctx, line1, 56, 878, { size: 122, weight: 800, color: NAVY, spacing: -0.045 })
  text(ctx, line2, 56, 983, { size: 122, weight: 800, color: BLUE, spacing: -0.045 })
  roundRect(ctx, 60, 1020, 110, 10, 5)
  ctx.fillStyle = GOLD
  ctx.fill()
  text(ctx, subtitle || 'Scan to find any building, office or room', 60, 1083, { size: 32, weight: 500, color: NAVY })
  const steps = [
    ['camera', '1', 'Open camera', 'Point your phone at the QR code below'],
    ['scan', '2', 'Scan the code', 'The campus map opens in your browser'],
    ['search', '3', 'Search & go', 'Pick a building or room and follow the route'],
  ]
  steps.forEach(([ic, n, head, desc], i) => {
    const y = 1193 + i * 85
    circle(ctx, 93, y, 34, TINT)
    icon(ctx, ic, 93, y, 30, BLUE)
    text(ctx, n, 148, y - 2, { size: 32, weight: 700, color: BLUE })
    ctx.font = `700 32px ${FONT}`
    text(ctx, head, 148 + ctx.measureText(n + ' ').width, y - 2, { size: 32, weight: 700, color: NAVY })
    text(ctx, desc, 148, y + 29, { size: 21, weight: 400, color: BODY })
  })
  ctx.restore()

  // QR band (reference coordinates, anchored to the bottom, scaled from the left margin)
  const bx = 58 * (1 - c)
  const by = Hd - 2000 * c
  ctx.save()
  ctx.translate(bx, by)
  ctx.scale(c, c)
  roundRect(ctx, 58, 1578, 265, 265, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  text(ctx, 'Scan me', 360, 1648, { size: 46, weight: 800, color: '#ffffff', spacing: -0.02 })
  text(ctx, 'or open', 360, 1688, { size: 20, weight: 400, color: '#ffffff' })
  ctx.font = `700 21px ${FONT}`
  const addr = shortUrl || url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  let lines = [addr]
  if (ctx.measureText(addr).width > 400 && addr.lastIndexOf('.') > 0) lines = [addr.slice(0, addr.lastIndexOf('.')), addr.slice(addr.lastIndexOf('.'))]
  lines.forEach((l, i) => text(ctx, l, 360, 1715 + i * 27, { size: 21, weight: 700, color: '#ffffff' }))
  roundRect(ctx, 360, 1733 + (lines.length - 1) * 27, 80, 8, 4)
  ctx.fillStyle = GOLD
  ctx.fill()
  text(ctx, footer || 'Talisay City College', 360, 1778 + (lines.length - 1) * 27, { size: 27, weight: 700, color: '#ffffff' })
  ctx.restore()

  // The QR itself on whole device pixels, so every module stays sharp
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  drawQr(ctx, url, Math.round((bx + 70 * c) * s), Math.round((by + 1590 * c) * s), Math.round(241 * c * s))

  return toBlob(cv)
}
