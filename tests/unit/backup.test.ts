import { describe, expect, it } from 'vitest'
import { parseBackup } from '@/shared/backup'

describe('parseBackup', () => {
  it('识别 SkyMonkey 备份', () => {
    const payload = parseBackup(
      JSON.stringify({
        format: 'skymonkey-backup',
        schemaVersion: 1,
        settings: { theme: 'light' },
        scripts: [{ source: '// ==UserScript==\n// @name a\n// ==/UserScript==', enabled: true }],
      }),
    )
    expect(payload).not.toBeNull()
    expect(payload!.scripts).toHaveLength(1)
    expect(payload!.scripts[0].enabled).toBe(true)
    expect(payload!.settings?.theme).toBe('light')
  })

  it('忽略非法条目', () => {
    const payload = parseBackup(
      JSON.stringify({
        format: 'skymonkey-backup',
        scripts: [{ source: '' }, { source: 'ok' }, null],
      }),
    )
    expect(payload!.scripts).toHaveLength(1)
  })

  it('非备份格式返回 null', () => {
    expect(parseBackup('// ==UserScript==\n// @name a\n// ==/UserScript==')).toBeNull()
    expect(parseBackup('{"format":"other","scripts":[]}')).toBeNull()
    expect(parseBackup('not json')).toBeNull()
  })

  it('导出后可完整往返解析', () => {
    const exported = {
      format: 'skymonkey-backup',
      schemaVersion: 2,
      appVersion: '1.0.0',
      exportedAt: 1_700_000_000_000,
      settings: { theme: 'system', advanced: { trashRetentionDays: 90 } },
      scripts: [
        {
          source: '// ==UserScript==\n// @name 往返\n// ==/UserScript==',
          enabled: false,
          order: 7,
          sourceUrl: 'roundtrip.user.js',
        },
      ],
    }
    const parsed = parseBackup(JSON.stringify(exported))
    expect(parsed).not.toBeNull()
    expect(parsed!.schemaVersion).toBe(2)
    expect(parsed!.appVersion).toBe('1.0.0')
    expect(parsed!.settings).toEqual(exported.settings)
    expect(parsed!.scripts[0]).toMatchObject({
      source: exported.scripts[0].source,
      enabled: false,
      order: 7,
      sourceUrl: 'roundtrip.user.js',
    })
  })
})
