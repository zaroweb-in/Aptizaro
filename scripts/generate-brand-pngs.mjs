import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = resolve(__dirname, '..', 'public')

const BG = [0x0b, 0x0b, 0x0b, 0xff]
const SURFACE = [0x14, 0x14, 0x14, 0xff]
const BORDER = [0x26, 0x26, 0x26, 0xff]
const TEXT = [0xf4, 0xf1, 0xea, 0xff]
const MUTED = [0x8a, 0x8a, 0x85, 0xff]
const ACCENT = [0xd4, 0xff, 0x3a, 0xff]

// Compact 5x7 pixel font for crisp brand typography inside static raster assets
const FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '|': ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
}

function makeCrcTable() {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
}

const CRC_TABLE = makeCrcTable()

function crc32(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  const combined = Buffer.concat([typeBytes, data])
  crcBuf.writeUInt32BE(crc32(combined), 0)
  return Buffer.concat([length, combined, crcBuf])
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const rowStride = width * 4 + 1
  const raw = Buffer.alloc(rowStride * height)
  for (let y = 0; y < height; y += 1) {
    const rawOffset = y * rowStride
    raw[rawOffset] = 0
    rgba.copy(raw, rawOffset + 1, y * width * 4, (y + 1) * width * 4)
  }

  const compressed = deflateSync(raw, { level: 9 })
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ])
}

function createCanvas(width, height, fillRgba) {
  const buf = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    buf[i * 4] = fillRgba[0]
    buf[i * 4 + 1] = fillRgba[1]
    buf[i * 4 + 2] = fillRgba[2]
    buf[i * 4 + 3] = fillRgba[3]
  }
  return buf
}

function blendPixel(buf, width, height, x, y, rgba, alpha = 1) {
  const ix = Math.round(x)
  const iy = Math.round(y)
  if (ix < 0 || ix >= width || iy < 0 || iy >= height) return
  const idx = (iy * width + ix) * 4
  const a = Math.max(0, Math.min(1, alpha * (rgba[3] / 255)))
  buf[idx] = Math.round(buf[idx] * (1 - a) + rgba[0] * a)
  buf[idx + 1] = Math.round(buf[idx + 1] * (1 - a) + rgba[1] * a)
  buf[idx + 2] = Math.round(buf[idx + 2] * (1 - a) + rgba[2] * a)
  buf[idx + 3] = 255
}

function fillRect(buf, width, height, x, y, w, h, rgba) {
  const x0 = Math.max(0, Math.floor(x))
  const y0 = Math.max(0, Math.floor(y))
  const x1 = Math.min(width, Math.ceil(x + w))
  const y1 = Math.min(height, Math.ceil(y + h))
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      blendPixel(buf, width, height, px, py, rgba, 1)
    }
  }
}

function strokeRect(buf, width, height, x, y, w, h, thickness, rgba) {
  fillRect(buf, width, height, x, y, w, thickness, rgba)
  fillRect(buf, width, height, x, y + h - thickness, w, thickness, rgba)
  fillRect(buf, width, height, x, y, thickness, h, rgba)
  fillRect(buf, width, height, x + w - thickness, y, thickness, h, rgba)
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(px - x1, py - y1)
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function drawCapsule(buf, width, height, x1, y1, x2, y2, radius, rgba) {
  const minX = Math.max(0, Math.floor(Math.min(x1, x2) - radius - 2))
  const maxX = Math.min(width - 1, Math.ceil(Math.max(x1, x2) + radius + 2))
  const minY = Math.max(0, Math.floor(Math.min(y1, y2) - radius - 2))
  const maxY = Math.min(height - 1, Math.ceil(Math.max(y1, y2) + radius + 2))
  for (let py = minY; py <= maxY; py += 1) {
    for (let px = minX; px <= maxX; px += 1) {
      const d = distToSegment(px, py, x1, y1, x2, y2)
      if (d <= radius + 0.75) {
        const cov = Math.max(0, Math.min(1, radius + 0.75 - d))
        blendPixel(buf, width, height, px, py, rgba, cov)
      }
    }
  }
}

function drawAzMark(buf, width, height, ox, oy, size) {
  const s = size / 64
  const r = 2.1 * s
  drawCapsule(buf, width, height, ox + 11 * s, oy + 47 * s, ox + 25 * s, oy + 17 * s, r, TEXT)
  drawCapsule(buf, width, height, ox + 25 * s, oy + 17 * s, ox + 35 * s, oy + 39 * s, r, TEXT)
  drawCapsule(buf, width, height, ox + 17 * s, oy + 36.4 * s, ox + 30 * s, oy + 36.4 * s, r, ACCENT)
  drawCapsule(buf, width, height, ox + 34 * s, oy + 23 * s, ox + 53 * s, oy + 23 * s, r, TEXT)
  drawCapsule(buf, width, height, ox + 53 * s, oy + 23 * s, ox + 35 * s, oy + 47 * s, r, TEXT)
  drawCapsule(buf, width, height, ox + 35 * s, oy + 47 * s, ox + 53 * s, oy + 47 * s, r, TEXT)
}

function drawBitmapText(buf, width, height, text, x, y, scale, rgba, letterGap = 1) {
  let cursorX = x
  for (const ch of text.toUpperCase()) {
    const glyph = FONT_5X7[ch] ?? FONT_5X7[' ']
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        if (glyph[row][col] === '1') {
          fillRect(buf, width, height, cursorX + col * scale, y + row * scale, scale, scale, rgba)
        }
      }
    }
    cursorX += (5 + letterGap) * scale
  }
}

// 1. apple-touch-icon.png (180x180)
{
  const w = 180
  const h = 180
  const canvas = createCanvas(w, h, BG)
  strokeRect(canvas, w, h, 8, 8, w - 16, h - 16, 2, BORDER)
  drawAzMark(canvas, w, h, 18, 18, 144)
  writeFileSync(resolve(publicDir, 'apple-touch-icon.png'), encodePng(w, h, canvas))
}

// 2. og-image.png (1200x630)
{
  const w = 1200
  const h = 630
  const canvas = createCanvas(w, h, BG)
  // Outer editorial frame
  fillRect(canvas, w, h, 48, 48, w - 96, h - 96, SURFACE)
  strokeRect(canvas, w, h, 48, 48, w - 96, h - 96, 2, BORDER)
  // Brand emblem top-left inside frame
  fillRect(canvas, w, h, 108, 108, 96, 96, BG)
  strokeRect(canvas, w, h, 108, 108, 96, 96, 2, BORDER)
  drawAzMark(canvas, w, h, 114, 114, 84)
  // Brand wordmark
  drawBitmapText(canvas, w, h, 'APTIZARO', 230, 128, 8, TEXT, 1.5)
  // Restrained lime rule
  fillRect(canvas, w, h, 108, 240, 120, 4, ACCENT)
  // Headline / tagline
  drawBitmapText(canvas, w, h, 'MASTER YOUR APTITUDE.', 108, 286, 7, TEXT, 1.3)
  drawBitmapText(canvas, w, h, 'ACE YOUR PLACEMENT.', 108, 362, 7, ACCENT, 1.3)
  // Subtitle bar
  drawBitmapText(canvas, w, h, 'TIMED COGNITIVE GAMES | LOGICAL REASONING', 108, 470, 3, MUTED, 1.5)
  drawBitmapText(canvas, w, h, 'APTIZARO.PAGES.DEV', 108, 520, 3, TEXT, 1.5)

  writeFileSync(resolve(publicDir, 'og-image.png'), encodePng(w, h, canvas))
}

console.log('Generated public/apple-touch-icon.png (180x180) and public/og-image.png (1200x630).')
