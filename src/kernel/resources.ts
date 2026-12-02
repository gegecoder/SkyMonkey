import { getDb, resourceId } from './db'
import type { ResourceEntry } from './db'

const CACHE_TTL = 7 * 24 * 60 * 60 * 1000

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

async function computeSri(algo: 'sha256' | 'sha384' | 'sha512', bytes: ArrayBuffer): Promise<string> {
  const map = { sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512' } as const
  const digest = await crypto.subtle.digest(map[algo], bytes)
  return `${algo}-${bytesToBase64(new Uint8Array(digest))}`
}

function guessMime(contentType: string | null, url: string): string {
  if (contentType) return contentType.split(';')[0].trim()
  if (/\.css(\?|$)/i.test(url)) return 'text/css'
  if (/\.json(\?|$)/i.test(url)) return 'application/json'
  if (/\.(png)(\?|$)/i.test(url)) return 'image/png'
  if (/\.(jpe?g)(\?|$)/i.test(url)) return 'image/jpeg'
  if (/\.(gif)(\?|$)/i.test(url)) return 'image/gif'
  if (/\.(svg)(\?|$)/i.test(url)) return 'image/svg+xml'
  return 'text/plain'
}

/** 获取 @require 代码：优先命中缓存，SRI 不匹配则拒绝使用 */
export async function getRequireText(uuid: string, url: string, sri?: string): Promise<string> {
  const db = await getDb()
  const id = resourceId(uuid, url)
  const cached = await db.get('resources', id)
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
    if (!sri) return cached.text
    const algo = /^(sha256|sha384|sha512)-/.exec(sri)?.[1] as 'sha256' | 'sha384' | 'sha512' | undefined
    if (algo) {
      const actual = await computeSri(algo, new TextEncoder().encode(cached.text).buffer as ArrayBuffer)
      if (actual === sri) return cached.text
    }
  }

  const res = await fetch(url, { credentials: 'omit' })
  if (!res.ok) throw new Error(`@require 下载失败（${res.status}）：${url}`)
  const text = await res.text()

  let sha256: string | undefined
  if (sri) {
    const algo = /^(sha256|sha384|sha512)-/.exec(sri)?.[1] as 'sha256' | 'sha384' | 'sha512' | undefined
    if (algo) {
      const actual = await computeSri(algo, new TextEncoder().encode(text).buffer as ArrayBuffer)
      if (actual !== sri) throw new Error(`@require SRI 校验失败：${url}`)
      sha256 = algo === 'sha256' ? actual : undefined
    }
  }

  const entry: ResourceEntry = {
    id,
    uuid,
    url,
    text,
    fetchedAt: Date.now(),
    sha256,
  }
  await db.put('resources', entry)
  return text
}

export interface ResourcePayload {
  url: string
  mime: string
  dataUrl: string
  text: string
}

/** 获取 @resource 内容，同时提供 data URL 与文本（二进制资源文本为空） */
export async function getResourceData(uuid: string, name: string, url: string): Promise<ResourcePayload> {
  const db = await getDb()
  const id = resourceId(uuid, url)
  const cached = await db.get('resources', id)
  if (cached && cached.dataUrl && Date.now() - cached.fetchedAt < CACHE_TTL) {
    return {
      url,
      mime: cached.mime ?? 'application/octet-stream',
      dataUrl: cached.dataUrl,
      text: cached.text,
    }
  }

  const res = await fetch(url, { credentials: 'omit' })
  if (!res.ok) throw new Error(`@resource 下载失败（${res.status}）：${url}`)
  const buffer = await res.arrayBuffer()
  const mime = guessMime(res.headers.get('content-type'), url)
  const base64 = bytesToBase64(new Uint8Array(buffer))
  const dataUrl = `data:${mime};base64,${base64}`
  const isText = /^(text\/|application\/(json|javascript|xml))/.test(mime)
  const text = isText ? new TextDecoder().decode(buffer) : ''

  await db.put('resources', {
    id,
    uuid,
    url,
    name,
    mime,
    text,
    dataUrl,
    fetchedAt: Date.now(),
  } satisfies ResourceEntry)

  return { url, mime, dataUrl, text }
}
