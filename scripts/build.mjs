#!/usr/bin/env node
/**
 * 构建流水线：
 * 1. 清空 dist
 * 2. Vite 构建 UI（弹窗 / 控制台 / 安装页）
 * 3. esbuild 并行构建内核 Service Worker（ESM）与内容脚本（IIFE）
 * 4. 生成品牌图标与 manifest.json
 * 5. 产物压缩混淆（可通过 SKIP_OBFUSCATE=1 跳过，便于排查问题）
 *
 * `node scripts/build.mjs --store` 为商店审核构建：全程不压缩、不混淆，
 * 输出可读源码，用于通过 Edge / Chrome 商店对「混淆代码」的审核。
 */
import { rmSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { build as esbuild } from 'esbuild'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = path.join(ROOT, 'dist')
const START = Date.now()
/** 商店审核构建：不压缩、不混淆，保证提交的代码可被人工审阅 */
const STORE = process.argv.includes('--store')

const step = (msg) => console.log(`\n▶ ${msg}`)

rmSync(DIST, { recursive: true, force: true })
mkdirSync(DIST, { recursive: true })

step('同步版本号（package.json → app.config.json / index.html）')
const { syncVersion } = await import('./sync-version.mjs')
const versionChanged = syncVersion(ROOT)
console.log(versionChanged.length > 0 ? `  已同步：${versionChanged.join('、')}` : '  版本号已是最新')

step('构建 UI 页面（Vite）')
execFileSync(
  process.execPath,
  [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', 'vite.config.ts'],
  { cwd: ROOT, stdio: 'inherit', env: { ...process.env, SKYMONKEY_STORE_BUILD: STORE ? '1' : '0' } },
)

/** 压缩 + 混淆：去空白/注释、缩短语法、局部标识符重命名（不改变对外属性名） */
const shared = {
  bundle: true,
  platform: 'browser',
  target: ['chrome120'],
  legalComments: STORE ? 'inline' : 'none',
  charset: 'utf8',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: !STORE,
  drop: STORE ? [] : ['debugger'],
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

if (STORE) {
  step('商店审核构建：跳过压缩混淆，产物为可读源码')
} else if (process.env.SKIP_OBFUSCATE === '1') {
  step('跳过产物混淆（SKIP_OBFUSCATE=1）')
} else {
  step('产物压缩混淆')
  const { obfuscateDist } = await import('./obfuscate.mjs')
  await obfuscateDist(DIST)
}

console.log(`\n✅ 构建完成 → ${DIST}（耗时 ${((Date.now() - START) / 1000).toFixed(1)}s）`)