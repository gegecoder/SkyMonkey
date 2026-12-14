/**
 * 版本号唯一来源是 package.json。该脚本把版本同步到：
 * - app.config.json（落地页运行时读取，避免首屏文案与扩展版本不一致）
 * - index.html 的静态兜底文案与内置 APP_VERSION
 * 构建时自动执行；也可单独运行：node scripts/sync-version.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

/**
 * 只替换明确的版本占位位置，不动示意界面里演示脚本的 v1.0.0。
 * @param {string} html
 * @param {string} version
 */
export function applyHtmlVersion(html, version) {
  return html
    .replace(/(<span id="hero-version">)v[^<]*(<\/span>)/, `$1v${version}$2`)
    .replace(/(<span id="release-version">)v[^<]*(<\/span>)/, `$1v${version}$2`)
    .replace(/(<span data-i18n="foot\.copy">[^<]*?版本 )v[0-9][^<]*(<\/span>)/, `$1v${version}$2`)
    .replace(/(var APP_VERSION = ')v?[0-9][^']*(')/, `$1${version}$2`)
}

/** 同步版本号，返回被改写的文件列表（无变化时为空） */
export function syncVersion(root = ROOT) {
  const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version
  const changed = []

  const configPath = path.join(root, 'app.config.json')
  const configText = readFileSync(configPath, 'utf8')
  const config = JSON.parse(configText)
  if (config.version !== version) {
    const next = {}
    for (const [key, value] of Object.entries(config)) {
      next[key] = key === 'version' ? version : value
    }
    // 保持字段顺序，仅替换 version 值
    writeFileSync(configPath, JSON.stringify(next, null, 2) + '\n')
    changed.push('app.config.json')
  }

  const htmlPath = path.join(root, 'index.html')
  const html = readFileSync(htmlPath, 'utf8')
  const nextHtml = applyHtmlVersion(html, version)
  if (nextHtml !== html) {
    writeFileSync(htmlPath, nextHtml)
    changed.push('index.html')
  }

  return changed
}

if (process.argv[1] && fileURLToPath(new URL(import.meta.url)) === path.resolve(process.argv[1])) {
  const changed = syncVersion()
  console.log(changed.length > 0 ? `[version] 已同步 ${changed.join('、')}` : '[version] 版本号已是最新')
}
