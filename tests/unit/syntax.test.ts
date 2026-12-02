import { describe, expect, it } from 'vitest'
import { collectSyntaxIssues, countSyntaxIssues } from '@/shared/syntax'

const VALID = `// ==UserScript==
// @name   语法检查
// @match  *://*/*
// ==/UserScript==

(function () {
  const name = 'SkyMonkey'
  console.log(name)
})()
`

describe('collectSyntaxIssues', () => {
  it('合法脚本没有诊断', () => {
    expect(countSyntaxIssues(VALID)).toBe(0)
  })

  it('定位缺失括号等语法错误', () => {
    const issues = collectSyntaxIssues('function broken( {')
    expect(issues.length).toBeGreaterThan(0)
    expect(issues[0].to).toBeGreaterThan(issues[0].from)
  })

  it('未闭合的对象字面量会被标记', () => {
    expect(collectSyntaxIssues('const a = { b: 1').length).toBeGreaterThan(0)
  })

  it('只有元数据注释的纯头部不报错', () => {
    expect(countSyntaxIssues('// ==UserScript==\n// @name a\n// ==/UserScript==\n')).toBe(0)
  })
})
