import { describe, expect, it } from 'vitest'
import {
  compatReport,
  detectUndeclaredDomains,
  permissionRisks,
  remoteDependencies,
} from '@/shared/compat'
import type { ScriptMeta } from '@/shared/types'

function meta(patch: Partial<ScriptMeta> = {}): ScriptMeta {
  return {
    name: 'demo',
    version: '1.0.0',
    matches: ['*://example.com/*'],
    includes: [],
    excludes: [],
    requires: [],
    resources: [],
    grants: [],
    connects: [],
    runAt: 'document-end',
    noFrames: false,
    unwrap: false,
    antifeatures: [],
    tags: [],
    raw: {},
    warnings: [],
    ...patch,
  }
}

describe('permissionRisks', () => {
  it('危险权限排在前面并包含原因', () => {
    const risks = permissionRisks(meta({ grants: ['GM_addStyle', 'GM_xmlhttpRequest', 'GM_cookie'] }))
    expect(risks[0].level).toBe('danger')
    expect(risks.map((item) => item.name)).toContain('GM_cookie')
    expect(risks.find((item) => item.name === 'GM_addStyle')?.level).toBe('info')
  })

  it('@connect * 视为危险权限', () => {
    const risks = permissionRisks(meta({ connects: ['*'] }))
    expect(risks.some((item) => item.name === '@connect *' && item.level === 'danger')).toBe(true)
  })

  it('缺少 SRI 的远程依赖给出警告', () => {
    const risks = permissionRisks(meta({ requires: [{ url: 'https://cdn.example.com/a.js' }] }))
    expect(risks.some((item) => item.name.includes('cdn.example.com') && item.level === 'warn')).toBe(true)
  })
})

describe('remoteDependencies', () => {
  it('标记 require 的 SRI 状态与 resource', () => {
    const deps = remoteDependencies(
      meta({
        requires: [
          { url: 'https://a.example.com/a.js', sri: 'sha384-abc' },
          { url: 'https://b.example.com/b.js' },
        ],
        resources: [{ name: 'logo', url: 'https://c.example.com/logo.png' }],
      }),
    )
    expect(deps.find((item) => item.url.includes('a.js'))?.sri).toBe('ok')
    expect(deps.find((item) => item.url.includes('b.js'))?.sri).toBe('missing')
    expect(deps.find((item) => item.kind === 'resource')?.name).toBe('logo')
  })
})

describe('detectUndeclaredDomains', () => {
  it('未声明 @connect 时列出来源域名', () => {
    const source = 'fetch("https://api.example.com/x")'
    expect(detectUndeclaredDomains(source, meta({ grants: ['GM_xmlhttpRequest'] }))).toEqual(['api.example.com'])
  })

  it('未声明 @connect 且无来源域名时返回 *', () => {
    expect(detectUndeclaredDomains('/* no url */', meta({ grants: ['GM_xmlhttpRequest'] }))).toEqual(['*'])
  })

  it('覆盖的域名不重复提示', () => {
    const source = 'fetch("https://api.example.com/x")'
    expect(
      detectUndeclaredDomains(source, meta({ grants: ['GM_xmlhttpRequest'], connects: ['api.example.com'] })),
    ).toEqual([])
  })

  it('返回未覆盖的域名', () => {
    const source = 'fetch("https://evil.example.org/x")'
    expect(
      detectUndeclaredDomains(source, meta({ grants: ['GM_xmlhttpRequest'], connects: ['api.example.com'] })),
    ).toEqual(['evil.example.org'])
  })

  it('没有 GM_xmlhttpRequest 时不提示', () => {
    expect(detectUndeclaredDomains('https://x.example.com', meta({ grants: [] }))).toEqual([])
  })
})

describe('compatReport', () => {
  it('普通脚本为 L1', () => {
    expect(compatReport(meta({ grants: ['GM_setValue'] })).level).toBe('L1')
  })

  it('GM_webRequest 为 L3', () => {
    const report = compatReport(meta({ grants: ['GM_webRequest'] }))
    expect(report.level).toBe('L3')
    expect(report.issues.length).toBeGreaterThan(0)
  })

  it('未实现权限为 L2', () => {
    expect(compatReport(meta({ grants: ['GM_unknown'] })).level).toBe('L2')
  })

  it('缺少 SRI 或未声明 connect 降为 L2', () => {
    expect(compatReport(meta({ requires: [{ url: 'https://a.example.com/a.js' }] })).level).toBe('L2')
    expect(compatReport(meta({ grants: ['GM_xmlhttpRequest'] })).level).toBe('L2')
  })
})
