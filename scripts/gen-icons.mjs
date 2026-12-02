#!/usr/bin/env node
/**
 * 品牌图标生成器：以 assets/brand/skymonkey.png 为唯一视觉源，
 * 解码 → 裁边 → 面积重采样 → 叠加状态标记 → 输出 5 种状态 × 4 种尺寸 PNG。
 * 内置 PNG 解码/编码，不引入 sharp 等原生依赖。
 */
import { deflateSync, inflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SOURCE = path.join(ROOT, 'assets', 'brand', 'skymonkey.png')
const OUT_DIR = path.join(ROOT, 'dist', 'icons')
const SIZES = [16, 32, 48, 128]
const STATES = ['normal', 'gray', 'paused', 'blocked', 'intercept']

/* ---------------------------------- PNG 编码 -------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

function encodePng(width, height, rgba) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const idat = deflateSync(raw, { level: 9 })
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* ---------------------------------- PNG 解码 -------------------------------- */

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

/** 解码为统一的 8 位 RGBA；仅支持非隔行的 8 位 PNG */
function decodePng(buf) {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('不是合法的 PNG 文件')

  let pos = 8
  let width = 0
  let height = 0
  let depth = 0
  let colorType = 0
  let interlace = 0
  let palette = null
  let trns = null
  const idat = []

  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      depth = data[8]
      colorType = data[9]
      interlace = data[12]
    } else if (type === 'PLTE') palette = data
    else if (type === 'tRNS') trns = data
    else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    pos += 12 + len
  }

  if (!width || !height) throw new Error('PNG 缺少 IHDR')
  if (depth !== 8) throw new Error(`暂不支持 ${depth} 位深 PNG，请导出 8 位`)
  if (interlace !== 0) throw new Error('暂不支持隔行扫描 PNG')

  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType]
  if (!channels) throw new Error(`不支持的 PNG 颜色类型 ${colorType}`)

  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const cur = Buffer.alloc(stride)
  const prev = Buffer.alloc(stride)
  const out = Buffer.alloc(width * height * 4)
  let rp = 0

  for (let y = 0; y < height; y++) {
    const filter = raw[rp++]
    raw.copy(cur, 0, rp, rp + stride)
    rp += stride

    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? cur[i - channels] : 0
      const b = prev[i]
      const c = i >= channels ? prev[i - channels] : 0
      let v = cur[i]
      if (filter === 1) v += a
      else if (filter === 2) v += b
      else if (filter === 3) v += (a + b) >> 1
      else if (filter === 4) v += paeth(a, b, c)
      cur[i] = v & 0xff
    }

    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      if (colorType === 6) {
        const i = x * 4
        out[o] = cur[i]
        out[o + 1] = cur[i + 1]
        out[o + 2] = cur[i + 2]
        out[o + 3] = cur[i + 3]
      } else if (colorType === 2) {
        const i = x * 3
        out[o] = cur[i]
        out[o + 1] = cur[i + 1]
        out[o + 2] = cur[i + 2]
        out[o + 3] = 255
      } else if (colorType === 0) {
        const v = cur[x]
        out[o] = v
        out[o + 1] = v
        out[o + 2] = v
        out[o + 3] = 255
      } else if (colorType === 4) {
        const v = cur[x * 2]
        out[o] = v
        out[o + 1] = v
        out[o + 2] = v
        out[o + 3] = cur[x * 2 + 1]
      } else {
        const idx = cur[x]
        if (!palette) throw new Error('索引色 PNG 缺少 PLTE')
        out[o] = palette[idx * 3]
        out[o + 1] = palette[idx * 3 + 1]
        out[o + 2] = palette[idx * 3 + 2]
        out[o + 3] = trns && idx < trns.length ? trns[idx] : 255
      }
    }

    prev.set(cur)
  }

  return { width, height, data: out }
}

/** 把与画布边缘连通的纯白背景挖成透明，保留图标内部的白色细节 */
function clearOuterWhite(img) {
  const { width, height, data } = img
  const seen = new Uint8Array(width * height)
  const stack = []

  const push = (x, y) => {
    const p = y * width + x
    if (seen[p]) return
    seen[p] = 1
    const i = p * 4
    if (data[i + 3] < 8) return
    if (data[i] < 238 || data[i + 1] < 238 || data[i + 2] < 238) return
    stack.push(p)
  }

  for (let x = 0; x < width; x++) {
    push(x, 0)
    push(x, height - 1)
  }
  for (let y = 0; y < height; y++) {
    push(0, y)
    push(width - 1, y)
  }

  while (stack.length > 0) {
    const p = stack.pop()
    const x = p % width
    const y = (p - x) / width
    data[p * 4 + 3] = 0
    if (x > 0) push(x - 1, y)
    if (x < width - 1) push(x + 1, y)
    if (y > 0) push(x, y - 1)
    if (y < height - 1) push(x, y + 1)
  }

  return img
}

/** 裁掉透明或纯白的边距，并按居中正方形补齐，保证图标撑满画布 */
function cropToContent(img) {
  const { width, height, data } = img
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (data[i + 3] < 8) continue
      if (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }

  if (maxX < 0) return img

  const side = Math.max(maxX - minX + 1, maxY - minY + 1)
  let x0 = Math.round((minX + maxX + 1 - side) / 2)
  let y0 = Math.round((minY + maxY + 1 - side) / 2)
  x0 = Math.max(0, Math.min(width - 1, x0))
  y0 = Math.max(0, Math.min(height - 1, y0))

  const out = Buffer.alloc(side * side * 4)
  for (let y = 0; y < side; y++) {
    const sy = y0 + y
    if (sy < 0 || sy >= height) continue
    for (let x = 0; x < side; x++) {
      const sx = x0 + x
      if (sx < 0 || sx >= width) continue
      const si = (sy * width + sx) * 4
      const di = (y * side + x) * 4
      out[di] = data[si]
      out[di + 1] = data[si + 1]
      out[di + 2] = data[si + 2]
      out[di + 3] = data[si + 3]
    }
  }
  return { width: side, height: side, data: out }
}

/** 面积平均缩放（alpha 预乘，避免边缘发黑） */
function resize(img, dw, dh) {
  const { width: sw, height: sh, data } = img
  const out = Buffer.alloc(dw * dh * 4)
  const scaleX = sw / dw
  const scaleY = sh / dh

  for (let y = 0; y < dh; y++) {
    const sy0 = y * scaleY
    const sy1 = (y + 1) * scaleY
    for (let x = 0; x < dw; x++) {
      const sx0 = x * scaleX
      const sx1 = (x + 1) * scaleX
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let weight = 0

      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0)
        if (wy <= 0) continue
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0)
          if (wx <= 0) continue
          const w = wx * wy
          const i = (sy * sw + sx) * 4
          const alpha = data[i + 3] / 255
          r += data[i] * alpha * w
          g += data[i + 1] * alpha * w
          b += data[i + 2] * alpha * w
          a += alpha * w
          weight += w
        }
      }

      const o = (y * dw + x) * 4
      if (weight > 0 && a > 0) {
        out[o] = Math.round(r / a)
        out[o + 1] = Math.round(g / a)
        out[o + 2] = Math.round(b / a)
        out[o + 3] = Math.round((a / weight) * 255)
      }
    }
  }
  return { width: dw, height: dh, data: out }
}

/* -------------------------------- 状态叠加 -------------------------------- */

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

function inRoundRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false
  const dx = Math.max(x0 + r - x, 0, x - (x1 - r))
  const dy = Math.max(y0 + r - y, 0, y - (y1 - r))
  return dx * dx + dy * dy <= r * r
}

function distToSegment(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len2 = dx * dx + dy * dy || 1
  let t = ((x - x0) * dx + (y - y0) * dy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy))
}

/** 以 4×4 超采样把形状覆盖色叠加到画布上（坐标为 0..1 归一化） */
function paint(img, shape, color, alpha = 1) {
  const { width, height, data } = img
  const ss = 4
  const total = ss * ss

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let hits = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          if (shape((x + (sx + 0.5) / ss) / width, (y + (sy + 0.5) / ss) / height)) hits++
        }
      }
      if (!hits) continue
      const cov = (hits / total) * alpha
      const i = (y * width + x) * 4
      data[i] = Math.round(data[i] + (color[0] - data[i]) * cov)
      data[i + 1] = Math.round(data[i + 1] + (color[1] - data[i + 1]) * cov)
      data[i + 2] = Math.round(data[i + 2] + (color[2] - data[i + 2]) * cov)
      data[i + 3] = Math.max(data[i + 3], Math.round(255 * cov))
    }
  }
}

const ring = (cx, cy, r, w) => (nx, ny) => Math.abs(Math.hypot(nx - cx, ny - cy) - r) <= w / 2
const slash = (w) => (nx, ny) => distToSegment(nx, ny, 0.2, 0.8, 0.8, 0.2) <= w / 2
const disc = (cx, cy, r) => (nx, ny) => Math.hypot(nx - cx, ny - cy) <= r
const rect = (x0, y0, x1, y1, r) => (nx, ny) => inRoundRect(nx, ny, x0, y0, x1, y1, r)

function applyState(img, state) {
  if (state === 'gray') {
    const { data } = img
    for (let i = 0; i < data.length; i += 4) {
      const l = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) * 0.82
      const v = Math.round(Math.min(255, l))
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
    }
    return img
  }

  if (state === 'paused') {
    paint(img, rect(0.28, 0.22, 0.72, 0.78, 0.12), hex('#0E0B1A'), 0.8)
    paint(img, rect(0.4, 0.33, 0.465, 0.67, 0.03), hex('#FFFFFF'), 0.96)
    paint(img, rect(0.535, 0.33, 0.6, 0.67, 0.03), hex('#FFFFFF'), 0.96)
    return img
  }

  if (state === 'blocked') {
    paint(img, disc(0.5, 0.5, 0.44), hex('#0E0B1A'), 0.42)
    paint(img, ring(0.5, 0.5, 0.36, 0.07), hex('#FF4D5E'), 0.95)
    paint(img, slash(0.07), hex('#FF4D5E'), 0.95)
    return img
  }

  if (state === 'intercept') {
    paint(img, disc(0.5, 0.5, 0.44), hex('#0E0B1A'), 0.42)
    paint(img, ring(0.5, 0.5, 0.36, 0.07), hex('#4D9BFF'), 0.95)
    paint(img, rect(0.478, 0.24, 0.522, 0.53, 0.022), hex('#FFFFFF'), 0.98)
    paint(img, disc(0.5, 0.64, 0.036), hex('#FFFFFF'), 0.98)
    return img
  }

  return img
}

/* --------------------------------- 入口 ---------------------------------- */

let sourceBytes
try {
  sourceBytes = readFileSync(SOURCE)
} catch {
  console.error('[icons] 缺少品牌源图：', SOURCE)
  process.exit(1)
}

const base = cropToContent(clearOuterWhite(decodePng(sourceBytes)))
mkdirSync(OUT_DIR, { recursive: true })

let count = 0
for (const state of STATES) {
  for (const size of SIZES) {
    const img = applyState(resize(base, size, size), state)
    writeFileSync(path.join(OUT_DIR, `icon-${state}-${size}.png`), encodePng(size, size, img.data))
    count++
  }
}

console.log(`[icons] 已从 ${path.relative(ROOT, SOURCE)} 生成 ${count} 个 PNG → dist/icons`)
