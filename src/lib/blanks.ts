import type { QuestionType } from '../types/exam.ts'

/** 코드의 빈칸마다 답을 하나씩 쓰는 유형인지 확인한다. 입력, 채점, 인쇄 방식이 모두 같다. */
export const isBlankType = (type: QuestionType | undefined): boolean =>
  type === 'code-blank' || type === 'yaml-blank'

/** 코드 안의 ( ㉠ ) 같은 빈칸. 같은 기호가 여러 번 나오면 같은 답이 들어간다. */
const BLANK = /\(\s*([㉠-㉭])\s*\)/g

export interface CodePart {
  text: string
  /** 빈칸이면 기호(㉠, ㉡, …) */
  blank?: string
}

/** 문자열을 일반 글자와 빈칸으로 나눈다. 이어 붙이면 원래 문자열과 같다. */
export function splitCodeBlanks(text: string): CodePart[] {
  const parts: CodePart[] = []
  let last = 0
  for (const match of text.matchAll(BLANK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ text: match[0], blank: match[1]! })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** 코드에 있는 빈칸 기호를 ㉠부터 순서대로 돌려준다. */
export const blankLabels = (code: string | undefined): string[] =>
  [...new Set([...(code ?? '').matchAll(BLANK)].map((m) => m[1]!))].sort()

/** 빈칸을 정답으로 채운 완성 코드를 만든다. */
export function fillBlanks(code: string, answers: readonly string[]): string {
  const labels = blankLabels(code)
  return code.replace(BLANK, (whole, label: string) => answers[labels.indexOf(label)] ?? whole)
}

// 답안은 쉼표로 이어 한 문자열로 저장하므로, 칸 안에 쓴 쉼표는 전각 쉼표로 바꿔 구분한다.
const INNER_COMMA = '，'

/** 빈칸별 입력을 답안 문자열 하나로 합친다. 모두 비었으면 빈 문자열이다. */
export const joinBlanks = (values: readonly string[]): string =>
  values.every((v) => v.trim() === '') ? '' : values.map((v) => v.replaceAll(',', INNER_COMMA)).join(', ')

/** joinBlanks로 합친 답안을 count개의 칸으로 되돌린다. */
export function splitBlanks(answer: string, count: number): string[] {
  const parts = answer.split(/, ?/).map((v) => v.replaceAll(INNER_COMMA, ','))
  // 칸보다 많으면 마지막 칸에 남은 것을 모두 보여 줘 입력한 내용을 잃지 않는다.
  if (parts.length > count) parts.push(parts.splice(count - 1).join(', '))
  return Array.from({ length: count }, (_, i) => parts[i] ?? '')
}

/** 코드 조각 비교용. 대소문자는 구분하고, 기호 주변의 띄어쓰기는 무시한다. */
export const normalizeCode = (text: string): string =>
  text
    .normalize('NFKC')
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/ (?=[^\p{L}\p{N}_])|(?<=[^\p{L}\p{N}_]) /gu, '')
