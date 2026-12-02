import type { DiffResult } from './types'

const MAX_LINES_PER_SIDE = 400
const MAX_OUTPUT_LINES = 600

function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
}

/**
 * 基于最长公共子序列的行级 diff。
 * 对超大文件按 400 行截断，避免 MV3 中的长任务。
 */
export function diffLines(before: string, after: string): DiffResult {
  const leftAll = splitLines(before)
  const rightAll = splitLines(after)
  const left = leftAll.slice(0, MAX_LINES_PER_SIDE)
  const right = rightAll.slice(0, MAX_LINES_PER_SIDE)

  const n = left.length
  const m = right.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  const lines: DiffResult['lines'] = []
  let i = 0
  let j = 0
  let added = 0
  let removed = 0

  while (i < n && j < m) {
    if (left[i] === right[j]) {
      lines.push({ kind: 'same', text: left[i], left: i + 1, right: j + 1 })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ kind: 'del', text: left[i], left: i + 1 })
      removed++
      i++
    } else {
      lines.push({ kind: 'add', text: right[j], right: j + 1 })
      added++
      j++
    }
  }
  while (i < n) {
    lines.push({ kind: 'del', text: left[i], left: i + 1 })
    removed++
    i++
  }
  while (j < m) {
    lines.push({ kind: 'add', text: right[j], right: j + 1 })
    added++
    j++
  }

  const truncated =
    leftAll.length > MAX_LINES_PER_SIDE || rightAll.length > MAX_LINES_PER_SIDE || lines.length > MAX_OUTPUT_LINES

  return {
    lines: lines.slice(0, MAX_OUTPUT_LINES),
    added,
    removed,
    truncated,
  }
}
