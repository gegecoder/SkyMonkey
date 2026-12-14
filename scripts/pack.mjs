#!/usr/bin/env node
/**
 * 将 dist 打包成可直接上传商店的 zip（manifest.json 位于压缩包根目录）。
 * 商店审核请先执行 `pnpm build:store`，避免包里出现压缩混淆后的代码。
 */
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = path.join(ROOT, 'dist')
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const OUT_DIR = path.join(ROOT, 'release')
const OUT = path.join(OUT_DIR, `SkyMonkey-v${pkg.version}.zip`)

if (!existsSync(path.join(DIST, 'manifest.json'))) {
  console.error('✗ 未找到 dist/manifest.json，请先执行 pnpm build:store')
  process.exit(1)
}

/** CRC32 查表 */
const CRC_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[i] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** DOS 时间格式（ZIP 头使用） */
function dosTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  return { time, day }
}

/** 收集 dist 下的文件，路径相对 dist 且统一用 / */
function collect(dir, prefix = '') {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...collect(full, rel))
    else files.push({ full, rel })
  }
  return files.sort((a, b) => (a.rel < b.rel ? -1 : 1))
}

const files = collect(DIST)
const locals = []
const centrals = []
let offset = 0

for (const file of files) {
  const data = readFileSync(file.full)
  const deflated = deflateRawSync(data, { level: 9 })
  const useDeflate = deflated.length < data.length
  const body = useDeflate ? deflated : data
  const { time, day } = dosTime(statSync(file.full).mtime)
  const name = Buffer.from(file.rel, 'utf8')
  const crc = crc32(data)

  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0x0800, 6)
  local.writeUInt16LE(useDeflate ? 8 : 0, 8)
  local.writeUInt16LE(time, 10)
  local.writeUInt16LE(day, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(body.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(name.length, 26)
  local.writeUInt16LE(0, 28)

  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0x0800, 8)
  central.writeUInt16LE(useDeflate ? 8 : 0, 10)
  central.writeUInt16LE(time, 12)
  central.writeUInt16LE(day, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(body.length, 20)
  central.writeUInt32LE(data.length, 24)
  central.writeUInt16LE(name.length, 28)
  central.writeUInt16LE(0, 30)
  central.writeUInt16LE(0, 32)
  central.writeUInt16LE(0, 34)
  central.writeUInt16LE(0, 36)
  central.writeUInt32LE(0, 38)
  central.writeUInt32LE(offset, 42)

  locals.push(local, name, body)
  centrals.push(central, name)
  offset += local.length + name.length + body.length
}

const centralSize = centrals.reduce((sum, buf) => sum + buf.length, 0)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(0, 4)
end.writeUInt16LE(0, 6)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(centralSize, 12)
end.writeUInt32LE(offset, 16)
end.writeUInt16LE(0, 20)

mkdirSync(OUT_DIR, { recursive: true })
writeFileSync(OUT, Buffer.concat([...locals, ...centrals, end]))

const kb = (n) => `${(n / 1024).toFixed(1)}KB`
console.log(`[pack] ${files.length} 个文件 → ${path.relative(ROOT, OUT)}（${kb(statSync(OUT).size)}）`)
