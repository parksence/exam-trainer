export interface DiffSegment {
  text: string
  kind: 'same' | 'added' | 'removed'
}

export interface LineDiffRow {
  lineNumber: number
  userLine: string
  expectedLine: string
  same: boolean
}

/**
 * 명령어·단답 비교용 토큰 Diff (LCS 기반).
 * 사용자 답안 기준으로 일치(same), 불필요/오류(removed), 누락(added) 토큰을 뽑는다.
 */
export function diffTokens(userText: string, expectedText: string): {
  userSegments: DiffSegment[]
  expectedSegments: DiffSegment[]
} {
  const a = userText.trim().split(/\s+/).filter(Boolean)
  const b = expectedText.trim().split(/\s+/).filter(Boolean)
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0))

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
    }
  }

  const userSegments: DiffSegment[] = []
  const expectedSegments: DiffSegment[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      userSegments.push({ text: a[i]!, kind: 'same' })
      expectedSegments.push({ text: b[j]!, kind: 'same' })
      i++
      j++
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      userSegments.push({ text: a[i]!, kind: 'removed' })
      i++
    } else {
      expectedSegments.push({ text: b[j]!, kind: 'added' })
      j++
    }
  }
  while (i < n) userSegments.push({ text: a[i++]!, kind: 'removed' })
  while (j < m) expectedSegments.push({ text: b[j++]!, kind: 'added' })

  return { userSegments, expectedSegments }
}

/** 줄 단위 비교 (YAML 빈칸, 다중 줄 출력). */
export function diffLines(userText: string, expectedText: string): LineDiffRow[] {
  const u = userText.replace(/\r\n?/g, '\n').split('\n')
  const e = expectedText.replace(/\r\n?/g, '\n').split('\n')
  const len = Math.max(u.length, e.length)
  return Array.from({ length: len }, (_, i) => {
    const userLine = u[i] ?? ''
    const expectedLine = e[i] ?? ''
    return {
      lineNumber: i + 1,
      userLine,
      expectedLine,
      same: userLine.trim() === expectedLine.trim(),
    }
  })
}
