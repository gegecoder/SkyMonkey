import { javascriptLanguage } from '@codemirror/lang-javascript'
import { parseMetadata } from './metadata'

export interface SyntaxIssue {
  from: number
  to: number
  message: string
}

/** 用 Lezer 语法树定位无法解析的片段（只解析不执行，MV3 下安全） */
export function collectSyntaxIssues(text: string): SyntaxIssue[] {
  const tree = javascriptLanguage.parser.parse(text)
  const issues: SyntaxIssue[] = []
  const seen = new Set<string>()
  tree.iterate({
    enter(node) {
      if (!node.type.isError) return
      const key = `${node.from}:${node.to}`
      if (seen.has(key)) return
      seen.add(key)
      issues.push({
        from: node.from,
        to: Math.max(node.to, node.from + 1),
        message: '语法错误：此处无法解析',
      })
    },
  })
  return issues.slice(0, 40)
}

export function countSyntaxIssues(text: string): number {
  return collectSyntaxIssues(text).length
}

/** 元数据诊断：在 parseMetadata 警告之外补充 @include 正则性能提示 */
export function analyzeMetadataIssues(source: string): string[] {
  const meta = parseMetadata(source)
  const issues = [...meta.warnings]

  if (meta.includes.length > 20) {
    issues.push(`@include 数量较多（${meta.includes.length} 条），可能影响匹配性能`)
  }
  for (const include of meta.includes) {
    if (include.length > 200) {
      issues.push('@include 正则过长，可能影响匹配性能')
      break
    }
    const wildcards = (include.match(/\.\*/g) ?? []).length
    if (wildcards >= 2) {
      issues.push(`@include 正则过宽（${include.slice(0, 40)}…），可能匹配过多页面`)
      break
    }
  }
  if (meta.matches.some((match) => match === '<all_urls>' || match === '*://*/*')) {
    issues.push('匹配规则覆盖全部站点，建议收窄 @match')
  }
  return [...new Set(issues)]
}
