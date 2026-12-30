import { CATEGORIES, CATEGORY_BY_ID } from '../data/questions/index.ts'
import type {
  AttemptResult,
  CategoryId,
  MockExamAnswer,
  MockExamRecord,
  ProgressMap,
  Question,
  QuestionProgress,
} from '../types/exam.ts'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export const MAX_BOX = 5
/** 박스별 다음 복습까지의 간격 (0번 박스는 10분) */
export const BOX_INTERVALS_MS = [10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY] as const

export const EXAM_TOTAL = CATEGORIES.reduce((sum, c) => sum + c.examCount, 0)
export const PASS_SCORE = 60

/**
 * 풀이 결과를 반영한 새 진도를 반환한다.
 * 정답은 한 박스 위로, 오답은 0번 박스로 보낸다.
 * 자가 정답 처리는 정답으로 세지만 박스는 올리지 않는다 (최소 1번 박스).
 */
export function recordAttempt(
  previous: QuestionProgress | undefined,
  questionId: string,
  result: AttemptResult,
  now: Date = new Date(),
): QuestionProgress {
  const oldBox = previous?.box ?? 0
  const box =
    result === 'wrong'
      ? 0
      : result === 'correct'
        ? Math.min(oldBox + 1, MAX_BOX)
        : Math.max(oldBox, 1)
  const passed = result !== 'wrong'
  return {
    bookmarked: false,
    ...previous,
    questionId,
    attempts: (previous?.attempts ?? 0) + 1,
    correctCount: (previous?.correctCount ?? 0) + (passed ? 1 : 0),
    streak: passed ? (previous?.streak ?? 0) + 1 : 0,
    box,
    nextReviewAt: new Date(now.getTime() + BOX_INTERVALS_MS[box]!).toISOString(),
    lastAttemptAt: now.toISOString(),
    lastResult: result,
  }
}

/** 풀기 전에 북마크나 메모만 남긴 문제의 진도. 병합할 때 실제 풀이 기록에 밀리도록 가장 오래된 시각을 쓴다. */
export const untouchedProgress = (questionId: string): QuestionProgress => ({
  questionId,
  attempts: 0,
  correctCount: 0,
  streak: 0,
  box: 0,
  nextReviewAt: new Date(0).toISOString(),
  lastAttemptAt: new Date(0).toISOString(),
  lastResult: 'wrong',
  bookmarked: false,
})

/**
 * 방금 기록한 시도를 취소하고 시도 전 진도를 돌려준다. 기록이 없던 문제면 undefined.
 * 시도 뒤에 바꾼 북마크와 메모는 남긴다. 그사이 다른 시도가 더 기록되었으면 아무것도 되돌리지 않는다.
 */
export function undoAttempt(
  current: QuestionProgress,
  before: QuestionProgress | undefined,
): QuestionProgress | undefined {
  if (current.attempts !== (before?.attempts ?? 0) + 1) return current
  if (current.metaUpdatedAt === before?.metaUpdatedAt) return before
  const { note: _old, ...base } = before ?? untouchedProgress(current.questionId)
  return {
    ...base,
    bookmarked: current.bookmarked,
    metaUpdatedAt: current.metaUpdatedAt,
    ...(current.note === undefined ? {} : { note: current.note }),
  }
}

export function isDue(progress: QuestionProgress, now: Date = new Date()): boolean {
  return Date.parse(progress.nextReviewAt) <= now.getTime()
}

export interface QueueOptions {
  now?: Date
  limit?: number
  category?: CategoryId
  /** 아직 풀지 않은 문제를 뒤에 붙일지 여부 (기본 true) */
  includeNew?: boolean
}

/**
 * 복습 큐: 마지막에 틀린 문제 → 복습 시점이 지난 문제 → 새 문제 순서.
 * 틀린 문제는 복습 시점과 관계없이 넣고, 맞힌 문제는 시점이 지나야 넣는다.
 */
export function buildReviewQueue(
  questions: Question[],
  progress: ProgressMap,
  { now = new Date(), limit, category, includeNew = true }: QueueOptions = {},
): Question[] {
  const wrong: Array<[Question, QuestionProgress]> = []
  const due: Array<[Question, QuestionProgress]> = []
  const fresh: Question[] = []

  for (const question of questions) {
    if (category && question.category !== category) continue
    const p = progress[question.id]
    if (!p || p.attempts === 0) fresh.push(question)
    else if (p.lastResult === 'wrong') wrong.push([question, p])
    else if (isDue(p, now)) due.push([question, p])
  }

  const byReviewTime = (a: [Question, QuestionProgress], b: [Question, QuestionProgress]) =>
    Date.parse(a[1].nextReviewAt) - Date.parse(b[1].nextReviewAt)
  const queue = [
    ...wrong.sort(byReviewTime).map(([q]) => q),
    ...due.sort(byReviewTime).map(([q]) => q),
    ...(includeNew ? fresh : []),
  ]
  return limit === undefined ? queue : queue.slice(0, Math.max(0, limit))
}

export interface CategoryEstimate {
  /** 이 영역의 배점 (100점 만점 기준) */
  maxPoints: number
  points: number
  /** 예상 정답률 0~1 */
  rate: number
  attempted: number
  total: number
}

export interface ScoreEstimate {
  score: number
  passed: boolean
  /** 전체 문제 중 한 번이라도 푼 비율 0~1 */
  coverage: number
  categories: Record<CategoryId, CategoryEstimate>
}

const RESULT_VALUE: Record<AttemptResult, number> = { correct: 1, 'self-correct': 0.8, wrong: 0 }

/** 최근 결과 70%, 누적 정답률 30%로 계산한 문제별 숙련도. */
function mastery(p: QuestionProgress): number {
  return 0.7 * RESULT_VALUE[p.lastResult] + 0.3 * (p.correctCount / p.attempts)
}

/** 표본이 적을 때 점수가 부풀지 않도록 더하는 가상 오답 수의 최댓값 */
const SHRINKAGE = 3

/**
 * 출제 비율(8:3:4:5)로 가중한 100점 환산 예상 점수.
 * 풀어 본 문제의 평균 숙련도를 쓰되, 아직 풀지 않은 비율만큼 가상 오답을 더해 보수적으로 잡는다.
 * 영역의 문제를 모두 풀면 보정이 사라진다. 전혀 풀지 않은 영역은 0점이다.
 */
export function estimateScore(questions: Question[], progress: ProgressMap): ScoreEstimate {
  const categories = {} as Record<CategoryId, CategoryEstimate>
  let attemptedAll = 0

  for (const { id, examCount } of CATEGORIES) {
    const pool = questions.filter((q) => q.category === id)
    const tried = pool.flatMap((q) => {
      const p = progress[q.id]
      return p && p.attempts > 0 ? [p] : []
    })
    const coverage = pool.length === 0 ? 0 : tried.length / pool.length
    const sum = tried.reduce((acc, p) => acc + mastery(p), 0)
    const rate = tried.length === 0 ? 0 : sum / (tried.length + SHRINKAGE * (1 - coverage))
    const maxPoints = (examCount / EXAM_TOTAL) * 100
    categories[id] = {
      maxPoints,
      points: Math.round(rate * maxPoints * 10) / 10,
      rate,
      attempted: tried.length,
      total: pool.length,
    }
    attemptedAll += tried.length
  }

  const raw = Object.values(categories).reduce((acc, c) => acc + c.rate * c.maxPoints, 0)
  const score = Math.round(raw)
  return {
    score,
    passed: score >= PASS_SCORE,
    coverage: questions.length === 0 ? 0 : attemptedAll / questions.length,
    categories,
  }
}

export type Rng = () => number

/** 같은 시드로 같은 모의고사를 재현할 때 쓰는 난수 생성기 (mulberry32). */
export function createRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** 세부 과목을 번갈아 뽑아 한쪽으로 쏠리지 않게 한다. */
function pickBalanced(pool: Question[], count: number, rng: Rng): Question[] {
  const groups = new Map<string, Question[]>()
  for (const q of shuffle(pool, rng)) {
    const group = groups.get(q.subcategory)
    if (group) group.push(q)
    else groups.set(q.subcategory, [q])
  }
  const order = shuffle([...groups.values()], rng)
  const picked: Question[] = []
  while (picked.length < count) {
    for (const group of order) {
      const q = group.pop()
      if (q && picked.length < count) picked.push(q)
    }
  }
  return picked
}

/** 실제 출제 비율(코드 8, SQL/DB 3, 네트워크/보안 4, SW공학 5)로 20문항을 뽑는다. */
export function generateMockExam(questions: Question[], rng: Rng = Math.random): Question[] {
  const picked = CATEGORIES.flatMap(({ id, label, examCount }) => {
    const pool = questions.filter((q) => q.category === id)
    if (pool.length < examCount) {
      throw new RangeError(`${label} 문제가 부족합니다. 필요 ${examCount}개, 현재 ${pool.length}개`)
    }
    return pickBalanced(pool, examCount, rng)
  })
  return shuffle(picked, rng)
}

export interface MockExamInput {
  id: string
  startedAt: Date
  completedAt: Date
  questions: Question[]
  /** 문항별 채점 결과. 빠진 문항은 미응답 오답으로 처리한다 */
  answers: MockExamAnswer[]
}

/** 채점이 끝난 모의고사를 기록으로 만든다. 자가 정답 처리한 문항은 isCorrect가 true여야 한다. */
export function summarizeMockExam(input: MockExamInput): MockExamRecord {
  const byId = new Map(input.answers.map((a) => [a.questionId, a]))
  const categoryScores = Object.fromEntries(
    Object.keys(CATEGORY_BY_ID).map((id) => [id, { correct: 0, total: 0 }]),
  ) as MockExamRecord['categoryScores']

  const answers = input.questions.map((q): MockExamAnswer => {
    const answer = byId.get(q.id) ?? { questionId: q.id, userAnswer: '', isCorrect: false }
    const bucket = categoryScores[q.category]
    bucket.total += 1
    if (answer.isCorrect) bucket.correct += 1
    return answer
  })

  const correctTotal = answers.filter((a) => a.isCorrect).length
  const score = answers.length === 0 ? 0 : Math.round((correctTotal / answers.length) * 100)
  return {
    id: input.id,
    startedAt: input.startedAt.toISOString(),
    completedAt: input.completedAt.toISOString(),
    durationSec: Math.max(
      0,
      Math.round((input.completedAt.getTime() - input.startedAt.getTime()) / 1000),
    ),
    score,
    passed: score >= PASS_SCORE,
    categoryScores,
    answers,
  }
}
