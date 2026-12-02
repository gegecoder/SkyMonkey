/**
 * 产物压缩混淆（构建最后一步）。
 *
 * 约束：
 * - 内核 bundle 会通过 `skyPrelude.toString()` 序列化注入代码，因此不能把字符串
 *   提升到函数外的数组（stringArray），否则序列化后的代码引用不到外部变量。
 * - 第三方大包（Vue 运行时、CodeMirror）本身已压缩，再做混淆耗时长、收益低，
 *   且引入兼容风险，故跳过。
 * - 混淆后逐个用 esbuild 解析校验，解析失败则保留原文件并告警。
 */
import { readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import JavaScriptObfuscator from 'javascript-obfuscator'
import { transform } from 'esbuild'

/** 基础混淆：短名重命名 + 简化，体积接近压缩前，且 toString 序列化仍然自包含 */
const BASE_OPTIONS = {
  compact: true,
  identifierNamesGenerator: 'mangled',
  identifiersPrefix: '',
  renameGlobals: false,
  renameProperties: false,
  selfDefending: false,
  debugProtection: false,
  controlFlowFlattening: false,
  deadCodeInjection: false,
  transformObjectKeys: false,
  unicodeEscapeSequence: false,
  disableConsoleOutput: false,
  simplify: true,
  sourceMap: false,
  stringArray: false,
}

/** 内容脚本与 UI 产物可用字符串数组混淆（无函数序列化依赖） */
const STRING_ARRAY_OPTIONS = {
  ...BASE_OPTIONS,
  stringArray: true,
  stringArrayThreshold: 0.75,
  stringArrayEncoding: ['none'],
  rotateStringArray: true,
  stringArrayIndexShift: true,
  stringArrayWrappersCount: 1,
}

/** 第三方大包：已压缩，再次混淆耗时高、风险大 */
const SKIP_PREFIX = ['format-', 'EditorModal-']

const MIN_SIZE = 512

function collectJavaScript(dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectJavaScript(full))
    } else if (entry.name.endsWith('.js')) {
      files.push(full)
    }
  }
  return files
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)}KB`

/** 删除残留 sourcemap，避免泄露源码 */
function removeSourceMaps(dir) {
  let removed = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      removed += removeSourceMaps(full)
    } else if (entry.name.endsWith('.map')) {
      unlinkSync(full)
      removed++
    }
  }
  return removed
}

export async function obfuscateDist(distDir) {
  const maps = removeSourceMaps(distDir)
  if (maps > 0) console.log(`  已移除 ${maps} 个 sourcemap`)

  const files = collectJavaScript(distDir)
  const rows = []
  let totalBefore = 0
  let totalAfter = 0

  for (const file of files) {
    const name = path.basename(file)
    const before = statSync(file).size
    if (before < MIN_SIZE || SKIP_PREFIX.some((prefix) => name.startsWith(prefix))) {
      if (before >= MIN_SIZE) console.log(`  · 跳过第三方包 ${name}`)
      totalBefore += before
      totalAfter += before
      continue
    }

    const code = readFileSync(file, 'utf8')
    const isKernel = name === 'index.js' && path.basename(path.dirname(file)) === 'kernel'
    const options = isKernel ? BASE_OPTIONS : STRING_ARRAY_OPTIONS

    let output = code
    try {
      output = JavaScriptObfuscator.obfuscate(code, options).getObfuscatedCode()
      // 解析校验：混淆结果必须是合法 JS，否则回退原文
      await transform(output, { loader: 'js' })
    } catch (err) {
      console.warn(`  ! ${name} 混淆失败，保留原产物：${err instanceof Error ? err.message : err}`)
      output = code
    }

    if (output !== code) writeFileSync(file, output)
    const after = Buffer.byteLength(output)
    totalBefore += before
    totalAfter += after
    rows.push({ name, before, after, gzip: gzipSync(output).length, obfuscated: output !== code })
  }

  if (rows.length > 0) {
    console.log('\n  文件                              原始      混淆后    gzip')
    for (const row of rows) {
      const flag = row.obfuscated ? '' : '（保留原文）'
      console.log(
        `  ${row.name.padEnd(32)}${kb(row.before).padStart(8)}${kb(row.after).padStart(10)}${kb(row.gzip).padStart(9)}  ${flag}`,
      )
    }
    const delta = totalBefore > 0 ? ((totalAfter - totalBefore) / totalBefore) * 100 : 0
    console.log(`  合计：${kb(totalBefore)} → ${kb(totalAfter)}（${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%）`)
  }
}