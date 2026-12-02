#!/usr/bin/env node
/**
 * 构建流水线：
 * 1. 清空 dist
 * 2. Vite 构建 UI（弹窗 / 控制台 / 安装页）
 * 3. esbuild 并行构建内核 Service Worker（ESM）与内容脚本（IIFE）
 * 4. 生成品牌图标与 manifest.json
 * 5. 产物压缩混淆（可通过 SKIP_OBFUSCATE=1 跳过，便于排查问题）
 */
import { rmSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { build as esbuild } from 'esbuild'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = path.join(ROOT, 'dist')
const START = Date.now()

const step = (msg) => console.log(`\n▶ ${msg}`)

rmSync(DIST, { recursive: true, force: true })
mkdirSync(DIST, { recursive: true })

step('构建 UI 页面（Vite）')
execFileSync(
  process.execPath,
  [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', 'vite.config.ts'],
  { cwd: ROOT, stdio: 'inherit' },
)

/** 压缩 + 混淆：去空白/注释、缩短语法、局部标识符重命名（不改变对外属性名） */
const shared = {
  bundle: true,
  platform: 'browser',
  target: ['chrome120'],
  legalComments: 'none',
  charset: 'utf8',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  drop: ['debugger'],
  sourcemap: false,
}

step('构建内核 Service Worker（ESM）与内容脚本（IIFE）')
await Promise.all([
  esbuild({
    ...shared,
    entryPoints: [path.join(ROOT, 'src/kernel/index.ts')],
    outfile: path.join(DIST, 'kernel/index.js'),
    format: 'esm',
  }),
  esbuild({
    ...shared,
    entryPoints: [path.join(ROOT, 'src/runtime/content.ts')],
    outfile: path.join(DIST, 'runtime/content.js'),
    format: 'iife',
  }),
])

step('生成品牌图标')
await import('./gen-icons.mjs')

step('生成 manifest')
await import('./gen-manifest.mjs')

if (process.env.SKIP_OBFUSCATE === '1') {
  step('跳过产物混淆（SKIP_OBFUSCATE=1）')
} else {
  step('产物压缩混淆')
  const { obfuscateDist } = await import('./obfuscate.mjs')
  await obfuscateDist(DIST)
}

console.log(`\n✅ 构建完成 → ${DIST}（耗时 ${((Date.now() - START) / 1000).toFixed(1)}s）`)