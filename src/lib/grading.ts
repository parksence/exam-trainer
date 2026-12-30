import type { Question } from '../types/exam.ts'
import { isBlankType, normalizeCode, splitBlanks } from './blanks.ts'
import { compareCli } from './kubectl.ts'

export type GradeHint =
  | 'empty'
  | 'line-break'
  | 'letter-case'
  | 'spacing'
  | 'order'
  | 'missing-keyword'
  | 'partial-lines'
  | 'near-miss'
  | 'subcommand'
  | 'argument'
  | 'missing-flag'
  | 'flag-value'
  | 'extra-flag'
  | 'syntax'
  | 'none'

export interface GradeResult {
  isCorrect: boolean
  /** 0~1. 가장 가까운 허용 정답과의 유사도 */
  similarity: number
  /** 정답일 때 일치한 answers 항목 */
  matchedAnswer?: string
  hint: GradeHint
  /** 사용자에게 보여 줄 한 줄 피드백. 정답 자체는 노출하지 않는다 */
  feedback: string
}

export type Gradable = Pick<Question, 'answers' | 'matchMode' | 'ordered'> & Partial<Pick<Question, 'type'>>

/** 줄 구조와 대소문자를 유지하고 의미 없는 공백 차이만 없앤다. */
export function normalizeMultiline(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0\u3000]+/g, ' ').trim())
    .join('\n')
    .replace(/^\n+|\n+$/g, '')
}

export function normalizeCaseInsensitive(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
}

/**
 * 띄어쓰기와 구두점을 없앤다. 다만 지우면 값이 달라지는 것은 남긴다.
 * - 숫자 사이의 점: 192.168.1.10과 192.168.11.0을 구분
 * - 숫자 사이의 공백과 쉼표: "1 2"와 "12"를 구분 (쉼표 하나로 통일)
 * - 음수 부호: "-1"과 "1"을 구분 ("SHA-256"의 붙임표는 제거)
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/(?<=\d)(?:\s*[,;/·]\s*|\s+)(?=-?\d)/g, (sep) => (sep.includes('/') ? '/' : '\u0001'))
    .replace(/(?<!\d)\.|\.(?!\d)/g, '')
    .replace(/(?<=\p{L})\s*-|-(?!\d)/gu, '')
    .replace(/[\s,;:!?'"`´‘’“”()[\]{}·ㆍ・•_]/g, '')
    .replaceAll('\u0001', ',')
}

function levenshtein(a: string, b: string): number {
  const s = [...a]
  const t = [...b]
  let prev = Array.from({ length: t.length + 1 }, (_, i) => i)
  for (let i = 1; i <= s.length; i++) {
    const cur = [i]
    for (let j = 1; j <= t.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (s[i - 1] === t[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[t.length]!
}

/** 정규화한 두 문자열의 편집 거리 기반 유사도 (0~1). */
export function similarity(a: string, b: string): number {
  const x = normalizeText(a).slice(0, 500)
  const y = normalizeText(b).slice(0, 500)
  const longest = Math.max([...x].length, [...y].length)
  if (longest === 0) return 0
  return 1 - levenshtein(x, y) / longest
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 글자 사이의 공백과 붙임표를 허용하고, 영문·숫자는 단어 경계를 지키는 패턴. */
function keywordPattern(keyword: string): RegExp | null {
  const chars = [...keyword.normalize('NFKC').toLowerCase().replace(/[\s_-]/g, '')]
  if (chars.length === 0) return null
  const body = chars.map(escapeRegExp).join('[\\s_-]*')
  const head = /[a-z0-9]/.test(chars[0]!) ? '(?<![a-z0-9]|\\d\\.)' : ''
  const tail = /[a-z0-9]/.test(chars.at(-1)!) ? '(?![a-z0-9]|\\.\\d)' : ''
  return new RegExp(head + body + tail, 'gu')
}

export function parseKeywordGroups(answer: string): string[][] {
  return answer
    .split(',')
    .map((group) =>
      group
        .split('|')
        .map((k) => k.trim())
        .filter(Boolean),
    )
    .filter((group) => group.length > 0)
}

interface KeywordMatch {
  /** 그룹마다 답안에 들어 있는지 여부 */
  found: boolean[]
  matched: number
  total: number
  inOrder: boolean
}

/**
 * 긴 키워드부터 찾아서 지워 나간다. 그래야 "비대칭키"만 쓴 답이
 * "대칭키"까지 맞힌 것으로 처리되지 않는다.
 */
function matchKeywords(userAnswer: string, groups: string[][]): KeywordMatch {
  let text = userAnswer.normalize('NFKC').toLowerCase()
  const positions: number[] = groups.map(() => Infinity)
  const candidates = groups
    .flatMap((group, index) => group.map((keyword) => ({ index, keyword })))
    .sort((a, b) => b.keyword.replace(/[\s_-]/g, '').length - a.keyword.replace(/[\s_-]/g, '').length)

  for (const { index, keyword } of candidates) {
    const pattern = keywordPattern(keyword)
    if (!pattern) continue
    text = text.replace(pattern, (found: string, offset: number) => {
      positions[index] = Math.min(positions[index]!, offset)
      return '\u0000'.repeat(found.length)
    })
  }

  const found = positions.map(Number.isFinite)
  return {
    found,
    matched: found.filter(Boolean).length,
    total: groups.length,
    inOrder: positions.every((p, i) => i === 0 || positions[i - 1]! < p),
  }
}

function correct(matchedAnswer: string): GradeResult {
  return { isCorrect: true, similarity: 1, matchedAnswer, hint: 'none', feedback: '정답입니다.' }
}

function wrong(hint: GradeHint, feedback: string, score: number): GradeResult {
  return { isCorrect: false, similarity: score, hint, feedback }
}

function gradeKeywords(userAnswer: string, question: Gradable): GradeResult {
  let best: KeywordMatch = { found: [], matched: 0, total: 1, inOrder: false }
  for (const answer of question.answers) {
    const groups = parseKeywordGroups(answer)
    if (groups.length === 0) continue
    const match = matchKeywords(userAnswer, groups)
    const complete = match.matched === match.total
    if (complete && (!question.ordered || match.inOrder)) return correct(answer)
    if (match.matched / match.total > best.matched / best.total) best = match
  }
  const ratio = best.matched / best.total
  if (ratio === 1) return wrong('order', '필요한 용어는 모두 썼지만 순서가 다릅니다.', 0.9)
  if (best.matched > 0) {
    return wrong('missing-keyword', `${best.total}개 중 ${best.matched}개만 맞았습니다.`, ratio)
  }
  const near = Math.max(0, ...question.answers.map((a) => similarity(userAnswer, a)))
  return nearMissOrWrong(userAnswer, near)
}

/**
 * 코드 빈칸은 칸의 위치대로 비교한다. 답이 ->나 * 같은 기호일 수 있고 코드는 대소문자를 구분하므로,
 * 답안 전체에서 키워드를 찾는 방식은 쓰지 않는다.
 */
function gradeCodeBlanks(userAnswer: string, question: Gradable): GradeResult {
  const accepted = question.answers.map((answer) => answer.split(',').map((cell) => cell.split('|').map(normalizeCode)))
  const count = accepted[0]!.length
  // 칸을 나누지 않고 한 줄로 쓴 답은 기호를 떼고 띄어쓰기로도 나눠 본다.
  const plain = userAnswer.replace(/\(?[㉠-㉭]\)?\s*[:=]?/g, ' ').trim()
  const words = plain.split(/\s+/)
  const cells =
    !userAnswer.includes(',') && words.length === count ? words : splitBlanks(plain, count)
  const user = cells.map(normalizeCode)
  const matches = (same: (a: string, b: string) => boolean) =>
    user.filter((cell, i) => cell !== '' && accepted.some((row) => row[i]?.some((a) => same(a, cell)))).length

  const matched = matches((a, b) => a === b)
  if (matched === count) return correct(question.answers[0]!)
  const ratio = matched / count
  if (matches((a, b) => a.toLowerCase() === b.toLowerCase()) === count) {
    return wrong('letter-case', '대소문자가 다릅니다. 코드는 대소문자를 구분합니다.', 0.9)
  }
  return matched > 0
    ? wrong('missing-keyword', `빈칸 ${count}개 중 ${matched}개만 맞았습니다.`, ratio)
    : wrong('none', '오답입니다.', 0)
}

/** 약술형에서 채점 기준이 되는 키워드 목록. 따로 적지 않았으면 모범 답안에서 찾는다. */
const rubricOf = (question: Pick<Question, 'answers'>): string[][] =>
  parseKeywordGroups(question.answers[1] ?? question.answers[0] ?? '')

export interface RubricItem {
  label: string
  matched: boolean
}

/** 약술형 답안에 필수 키워드가 들어 있는지 하나씩 확인한다. 문장의 뜻까지 판단하지는 않는다. */
export function evaluateRubric(
  userAnswer: string,
  question: Pick<Question, 'answers' | 'rubricKeywords'>,
): RubricItem[] {
  const groups = rubricOf(question)
  const { found } = matchKeywords(userAnswer, groups)
  return groups.map((group, i) => ({
    label: question.rubricKeywords?.[i] ?? group[0]!,
    matched: found[i]!,
  }))
}

function gradeEssay(userAnswer: string, question: Gradable): GradeResult {
  const { matched, total } = matchKeywords(userAnswer, rubricOf(question))
  if (total > 0 && matched === total) return correct(question.answers[0]!)
  return wrong(
    matched > 0 ? 'missing-keyword' : 'none',
    `필수 키워드 ${total}개 중 ${matched}개를 썼습니다. 모범 답안과 비교해 직접 판정해 보세요.`,
    total === 0 ? 0 : matched / total,
  )
}

function nearMissOrWrong(userAnswer: string, score: number): GradeResult {
  // 숫자 답은 한 글자만 달라도 다른 값이므로 오타로 안내하지 않는다.
  if (score >= 0.7 && /\p{L}/u.test(userAnswer)) {
    return wrong('near-miss', '정답과 매우 비슷합니다. 오타나 표기를 확인하세요.', score)
  }
  return wrong('none', '오답입니다.', score)
}

const collapse = (s: string) => s.replace(/\s+/g, '')

function gradeMultiline(userAnswer: string, answers: string[]): GradeResult {
  const user = normalizeMultiline(userAnswer)
  const candidates = answers.map((raw) => ({ raw, text: normalizeMultiline(raw) }))
  const hit = candidates.find((c) => c.text === user)
  if (hit) return correct(hit.raw)

  const score = Math.max(0, ...answers.map((a) => similarity(userAnswer, a)))
  const some = (same: (answer: string) => boolean) => candidates.some((c) => same(c.text))

  if (some((a) => a.replace(/\s+/g, ' ') === user.replace(/\s+/g, ' '))) {
    return wrong('line-break', '값은 맞지만 줄바꿈 위치가 다릅니다.', score)
  }
  if (some((a) => a.toLowerCase() === user.toLowerCase())) {
    return wrong('letter-case', '대소문자가 다릅니다. 출력은 대소문자를 구분합니다.', score)
  }
  if (some((a) => collapse(a) === collapse(user))) {
    return wrong('spacing', '값은 맞지만 띄어쓰기나 줄바꿈이 다릅니다.', score)
  }

  const expected = candidates[0]?.text.split('\n') ?? []
  if (expected.length > 1) {
    const userLines = user.split('\n')
    const same = expected.filter((line, i) => line === userLines[i]).length
    if (same > 0) {
      return wrong('partial-lines', `출력 ${expected.length}줄 중 ${same}줄이 맞았습니다.`, score)
    }
  }
  return wrong('none', '오답입니다.', score)
}

/** 고른 보기의 번호만 비교한다. 비슷한 정도는 뜻이 없으므로 유사도는 0이나 1이다. */
function gradeChoice(userAnswer: string, question: Gradable): GradeResult {
  const picked = userAnswer.trim()
  const hit = question.answers.find((a) => a.trim() === picked)
  return hit === undefined ? wrong('none', '정답이라고 표시된 보기를 확인하세요.', 0) : correct(hit)
}

function gradeCli(userAnswer: string, question: Gradable): GradeResult {
  const { matched, isCorrect, similarity: score, hint, feedback } = compareCli(userAnswer, question.answers)
  return isCorrect ? correct(matched!) : wrong(hint, feedback, score)
}

export function gradeAnswer(userAnswer: string, question: Gradable): GradeResult {
  if (userAnswer.trim() === '') {
    return wrong('empty', question.matchMode === 'choice-index' ? '보기를 고르세요.' : '답을 입력하세요.', 0)
  }
  if (question.type === 'essay') return gradeEssay(userAnswer, question)
  if (isBlankType(question.type)) return gradeCodeBlanks(userAnswer, question)

  switch (question.matchMode) {
    case 'exact-multiline':
      return gradeMultiline(userAnswer, question.answers)
    case 'keyword-all':
      return gradeKeywords(userAnswer, question)
    case 'choice-index':
      return gradeChoice(userAnswer, question)
    case 'cli-equivalent':
      return gradeCli(userAnswer, question)
    case 'case-insensitive':
    case 'normalized-text': {
      const normalize =
        question.matchMode === 'case-insensitive' ? normalizeCaseInsensitive : normalizeText
      const find = (text: string) => {
        const user = normalize(text)
        return user === '' ? undefined : question.answers.find((a) => normalize(a) === user)
      }
      // "합성(Composition)"처럼 병기한 답은 괄호 안팎이 모두 허용 정답일 때만 인정한다.
      const paired = /^([^()]+)\(([^()]+)\)\s*$/.exec(userAnswer.normalize('NFKC'))
      const hit =
        find(userAnswer) ?? (paired && find(paired[2]!) !== undefined ? find(paired[1]!) : undefined)
      if (hit !== undefined) return correct(hit)
      return nearMissOrWrong(
        userAnswer,
        Math.max(0, ...question.answers.map((a) => similarity(userAnswer, a))),
      )
    }
  }
}
