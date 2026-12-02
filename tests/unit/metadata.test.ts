import { describe, expect, it } from 'vitest'
import { isGrantNone, isGranted, parseMetadata } from '@/shared/metadata'

const SAMPLE = `// ==UserScript==
// @name         Bilibili 去广告
// @namespace    demo.bilibili
// @version      2.3.1
// @description  移除信息流广告
// @author       someone
// @icon         https://example.com/icon.png
// @match        *://*.bilibili.com/*
// @include      /^https:\\/\\/example\\.com\\/.*$/
// @exclude      *://*.bilibili.com/read/*
// @require      https://cdn.example.com/lib.js
// @resource     logo https://example.com/logo.png
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      api.bilibili.com
// @run-at       document-start
// @noframes
// ==/UserScript==
console.log('hello')
`

describe('parseMetadata', () => {
  it('解析完整头部', () => {
    const meta = parseMetadata(SAMPLE)
    expect(meta.name).toBe('Bilibili 去广告')
    expect(meta.namespace).toBe('demo.bilibili')
    expect(meta.version).toBe('2.3.1')
    expect(meta.description).toBe('移除信息流广告')
    expect(meta.author).toBe('someone')
    expect(meta.icon).toBe('https://example.com/icon.png')
    expect(meta.matches).toEqual(['*://*.bilibili.com/*'])
    expect(meta.includes).toEqual(['/^https:\\/\\/example\\.com\\/.*$/'])
    expect(meta.excludes).toEqual(['*://*.bilibili.com/read/*'])
    expect(meta.requires).toEqual([{ url: 'https://cdn.example.com/lib.js', sri: undefined }])
    expect(meta.resources).toEqual([{ name: 'logo', url: 'https://example.com/logo.png' }])
    expect(meta.grants).toEqual(['GM_addStyle', 'GM_xmlhttpRequest'])
    expect(meta.connects).toEqual(['api.bilibili.com'])
    expect(meta.runAt).toBe('document-start')
    expect(meta.noFrames).toBe(true)
    expect(meta.warnings).toEqual([])
    expect(meta.raw['match']).toEqual(['*://*.bilibili.com/*'])
  })

  it('缺少必填项时给出警告并回退', () => {
    const meta = parseMetadata('// ==UserScript==\n// @description only\n// ==/UserScript==\n')
    expect(meta.name).toBe('未命名脚本')
    expect(meta.version).toBe('0.0.0')
    expect(meta.runAt).toBe('document-idle')
    expect(meta.warnings.some((w) => w.includes('@name'))).toBe(true)
    expect(meta.warnings.some((w) => w.includes('@version'))).toBe(true)
    expect(meta.warnings.some((w) => w.includes('@match'))).toBe(true)
  })

  it('兼容别名键与沙箱模式', () => {
    const meta = parseMetadata(`// ==UserScript==
// @name 别名
// @version 1.0.0
// @match https://example.com/*
// @iconURL https://example.com/i.png
// @connect-src api.example.com
// @inject-into raw
// @homepageURL https://example.com/home
// ==/UserScript==`)
    expect(meta.icon).toBe('https://example.com/i.png')
    expect(meta.connects).toEqual(['api.example.com'])
    expect(meta.sandbox).toBe('raw')
    expect(meta.homepage).toBe('https://example.com/home')
  })

  it('缺少结束标记时仍可解析', () => {
    const meta = parseMetadata(`// ==UserScript==
// @name 未闭合
// @version 1.0.0
// @match https://example.com/*
console.log('body')`)
    expect(meta.name).toBe('未闭合')
    expect(meta.warnings.some((w) => w.includes('结束标记'))).toBe(true)
  })
})

describe('grant 判定', () => {
  it('未声明 @grant 时按自动授权处理', () => {
    expect(isGranted({ grants: [] }, 'GM_setValue')).toBe(true)
    expect(isGrantNone({ grants: [] })).toBe(false)
  })

  it('@grant none 表示不注入任何 API', () => {
    expect(isGranted({ grants: ['none'] }, 'GM_addStyle')).toBe(false)
    expect(isGrantNone({ grants: ['none'] })).toBe(true)
  })

  it('声明式授权按名称匹配且大小写不敏感', () => {
    expect(isGranted({ grants: ['gm_addstyle'] }, 'GM_addStyle')).toBe(true)
    expect(isGranted({ grants: ['GM_addStyle'] }, 'GM_xmlhttpRequest')).toBe(false)
  })
})
