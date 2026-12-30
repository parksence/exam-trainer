import { ALL_CATEGORIES, CATEGORIES } from '../data/categories.ts'
import { DEFAULT_PLAN, parseLocalDate, toLocalDate } from './studyPlan.ts'
import type {
  AttemptResult,
  ByCategory,
  CategoryId,
  ExamCounts,
  ExamTrackConfig,
  MockExamAnswer,
  MockExamRecord,
  ProgressMap,
  Question,
  QuestionMeta,
  QuestionProgress,
  StudyPlan,
} from '../types/exam.ts'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export const MAX_BOX = 5
/** 박스별 다음 복습까지의 간격 (0번 박스는 10분) */
export const BOX_INTERVALS_MS = [10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY] as const

export const EXAM_TOTAL = CATEGORIES.reduce((sum, c) => sum + c.examCount, 0)
export const PASS_SCORE = 60

export type { ExamCounts }

/** 점수를 매기고 합격을 판정하는 기준. 트랙 설정을 그대로 넘기면 된다. */
export type ExamRules = Pick<
  ExamTrackConfig,
  'categories' | 'passScore' | 'minCategoryScore' | 'categoryWeights'
>

/** 정보처리기사 실기의 기준. 기준을 넘기지 않으면 이것을 쓴다. */
const PRACTICAL_RULES: ExamRules = { categories: CATEGORIES, passScore: PASS_SCORE }

export interface CategoryScore {
  correct: number
  total: number
}

export interface Verdict {
  score: number
  passed: boolean
  /** 과목별 최저 점수에 못 미친 과목. 없으면 항목 자체가 없다 */
  failedCategories?: CategoryId[]
}

/** 배점 비중. 비중이 따로 없으면 문항 수에 비례한다. */
const weightOf = (rules: ExamRules, id: CategoryId, count: number): number =>
  rules.categoryWeights ? (rules.categoryWeights[id] ?? 0) : count

/**
 * 영역별 맞힌 수로 점수와 합격 여부를 정한다.
 * 비중이 있으면 출제된 영역의 비중만으로 100점을 나누고, 한 과목이라도 최저 점수에 못 미치면 불합격이다.
 */
export function judge(scores: Partial<Record<CategoryId, CategoryScore>>, rules: ExamRules = PRACTICAL_RULES): Verdict {
  const asked = rules.categories.flatMap(({ id }) => {
    const s = scores[id]
    return s && s.total > 0 ? [{ id, ...s, weight: weightOf(rules, id, s.total) }] : []
  })
  const totalWeight = asked.reduce((sum, c) => sum + c.weight, 0)
  const raw = asked.reduce((sum, c) => sum + (c.correct * c.weight) / c.total, 0)
  const score = totalWeight === 0 ? 0 : Math.round((raw / totalWeight) * 100)
  const { minCategoryScore } = rules
  const failed =
    minCategoryScore === undefined
      ? []
      : asked.filter((c) => c.correct * 100 < minCategoryScore * c.total).map((c) => c.id)
  return {
    score,
    passed: score >= rules.passScore && failed.length === 0,
    ...(failed.length > 0 ? { failedCategories: failed } : {}),
  }
}

/** 출제된 문항들 가운데 한 문항의 배점(100점 만점). */
export function questionPoints(
  asked: readonly CategoryId[],
  category: CategoryId,
  rules: ExamRules = PRACTICAL_RULES,
): number {
  const count = (id: CategoryId) => asked.filter((c) => c === id).length
  const total = [...new Set(asked)].reduce((sum, id) => sum + weightOf(rules, id, count(id)), 0)
  return total === 0 ? 0 : (weightOf(rules, category, count(category)) / count(category) / total) * 100
}

/** 과목 비율을 지키면서 전체 문항 수를 total로 맞춘다. 나누어떨어지는 규모만 받는다. */
export function scaleCounts(counts: ExamCounts, total: number): ExamCounts {
  const full = Object.values(counts).reduce((a, b) => a + b, 0)
  return Object.fromEntries(
    Object.entries(counts).map(([id, count]) => {
      const scaled = (count * total) / full
      if (!Number.isInteger(scaled)) throw new RangeError(`${total}문항을 과목 비율대로 나눌 수 없습니다`)
      return [id, scaled]
    }),
  )
}

/** 한 과목에서 이만큼은 맞혀야 과락이 아니다. */
export const minCorrect = (count: number, minCategoryScore: number): number =>
  Math.ceil((count * minCategoryScore) / 100)

/** 준비된 문제보다 많이 내지 않도록 영역별 문항 수를 줄인다. */
export const fitCounts = (counts: ExamCounts, questions: readonly QuestionMeta[]): ExamCounts =>
  Object.fromEntries(
    Object.entries(counts).map(([id, count]) => [
      id,
      Math.min(count, questions.filter((q) => q.category === id).length),
    ]),
  )

/** 모의고사의 영역별 문항 수. 합은 모두 EXAM_TOTAL이다. */
export const EXAM_PRESETS = {
  standard: {
    label: '표준',
    counts: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.examCount])) as ExamCounts,
  },
  trend: {
    label: '최신 경향',
    counts: { programming: 9, 'sql-db': 4, 'network-security': 3, 'sw-engineering': 4 } as ExamCounts,
  },
}
export type ExamPreset = keyof typeof EXAM_PRESETS

/**
 * 박스 간격에 따른 다음 복습 시각. 시험일이 남아 있으면 시험 전날 0시를 넘기지 않는다.
 * 시험이 코앞이어도 10분은 띄운다.
 */
export function nextReviewTime(box: number, from: Date, examDate?: string): string {
  const start = from.getTime()
  const planned = start + BOX_INTERVALS_MS[box]!
  const exam = examDate === undefined ? null : parseLocalDate(examDate)
  if (!exam || exam.getTime() <= start) return new Date(planned).toISOString()
  const dayBefore = new Date(exam.getFullYear(), exam.getMonth(), exam.getDate() - 1).getTime()
  return new Date(Math.max(start + BOX_INTERVALS_MS[0], Math.min(planned, dayBefore))).toISOString()
}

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
  examDate?: string,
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
    nextReviewAt: nextReviewTime(box, now, examDate),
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

/** 풀이 결과와 관계없는 항목(북마크, 메모, 각각의 변경 시각)만 뽑는다. */
export const metaOf = (p: QuestionProgress) => ({
  bookmarked: p.bookmarked,
  ...(p.bookmarkUpdatedAt === undefined ? {} : { bookmarkUpdatedAt: p.bookmarkUpdatedAt }),
  ...(p.note === undefined ? {} : { note: p.note }),
  ...(p.metaUpdatedAt === undefined ? {} : { metaUpdatedAt: p.metaUpdatedAt }),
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
  if (
    current.metaUpdatedAt === before?.metaUpdatedAt &&
    current.bookmarkUpdatedAt === before?.bookmarkUpdatedAt
  ) {
    return before
  }
  const { note: _old, ...base } = before ?? untouchedProgress(current.questionId)
  return { ...base, ...metaOf(current) }
}

export function isDue(progress: QuestionProgress, now: Date = new Date()): boolean {
  return Date.parse(progress.nextReviewAt) <= now.getTime()
}

/** 영역마다 하나씩 돌아가며 놓는다. 영역 안의 순서는 그대로 둔다. */
function interleaveCategories<T extends QuestionMeta>(questions: readonly T[]): T[] {
  const groups = ALL_CATEGORIES.map((c) => questions.filter((q) => q.category === c.id))
  const longest = Math.max(...groups.map((g) => g.length))
  return Array.from({ length: longest }, (_, i) => groups.flatMap((g) => g[i] ?? [])).flat()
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
 * 새 문제는 한 영역이 이어지지 않도록 영역을 번갈아 놓는다.
 */
export function buildReviewQueue<T extends QuestionMeta>(
  questions: readonly T[],
  progress: ProgressMap,
  { now = new Date(), limit, category, includeNew = true }: QueueOptions = {},
): T[] {
  const wrong: Array<[T, QuestionProgress]> = []
  const due: Array<[T, QuestionProgress]> = []
  const fresh: T[] = []

  for (const question of questions) {
    if (category && question.category !== category) continue
    const p = progress[question.id]
    if (!p || p.attempts === 0) fresh.push(question)
    else if (p.lastResult === 'wrong') wrong.push([question, p])
    else if (isDue(p, now)) due.push([question, p])
  }

  const byReviewTime = (a: [T, QuestionProgress], b: [T, QuestionProgress]) =>
    Date.parse(a[1].nextReviewAt) - Date.parse(b[1].nextReviewAt)
  const queue = [
    ...wrong.sort(byReviewTime).map(([q]) => q),
    ...due.sort(byReviewTime).map(([q]) => q),
    ...(includeNew ? interleaveCategories(fresh) : []),
  ]
  return limit === undefined ? queue : queue.slice(0, Math.max(0, limit))
}

export interface DailySession<T extends QuestionMeta = QuestionMeta> {
  /** 오늘 한 번이라도 푼 문제 수 */
  done: number
  /** 하루 목표. 0이면 제한 없음 */
  goal: number
  completed: boolean
  /** 목표를 채우기 위해 지금 풀 문제. 목표를 채웠으면 빈 배열 */
  today: T[]
  /** 목표와 관계없이 풀 수 있는 전체 복습 목록 */
  queue: T[]
}

/**
 * 오늘 풀 분량을 정한다. 오늘 이미 푼 문제는 다시 풀어도 목표에 세지 않으므로,
 * 복습 시점이 된 것만 앞에 덧붙이고 목표만큼은 오늘 풀지 않은 문제로 채운다.
 */
export function buildDailySession<T extends QuestionMeta>(
  questions: readonly T[],
  progress: ProgressMap,
  plan: StudyPlan = DEFAULT_PLAN,
  now: Date = new Date(),
): DailySession<T> {
  const todayKey = toLocalDate(now)
  const solvedToday = (q: T): boolean => {
    const p = progress[q.id]
    return p !== undefined && p.attempts > 0 && toLocalDate(new Date(p.lastAttemptAt)) === todayKey
  }
  const queue = buildReviewQueue(questions, progress, { now })
  const done = questions.filter(solvedToday).length
  const goal = plan.dailyLimit
  if (goal === 0) return { done, goal, completed: false, today: queue, queue }
  if (done >= goal) return { done, goal, completed: true, today: [], queue }
  const retry = queue.filter((q) => solvedToday(q) && isDue(progress[q.id]!, now))
  const rest = queue.filter((q) => !solvedToday(q)).slice(0, goal - done)
  return { done, goal, completed: false, today: [...retry, ...rest], queue }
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
  categories: ByCategory<CategoryEstimate>
  /** 예상 점수가 과목별 최저 점수에 못 미치는 과목 */
  failedCategories?: CategoryId[]
}

const RESULT_VALUE: Record<AttemptResult, number> = { correct: 1, 'self-correct': 0.8, wrong: 0 }

/** 복습 시점을 넘긴 문제는 하루에 5%씩 잊는다고 보되, 35%보다 낮추지는 않는다. */
export function retention(p: QuestionProgress, now: Date = new Date()): number {
  const overdueDays = (now.getTime() - Date.parse(p.nextReviewAt)) / DAY
  return overdueDays <= 0 ? 1 : Math.max(0.35, Math.pow(0.95, overdueDays))
}

/** 최근 결과 70%, 누적 정답률 30%에 시간 경과를 반영한 문제별 숙련도 (0~1). 풀어 본 문제에만 쓴다. */
export function mastery(p: QuestionProgress, now: Date = new Date()): number {
  return (0.7 * RESULT_VALUE[p.lastResult] + 0.3 * (p.correctCount / p.attempts)) * retention(p, now)
}

/** 표본이 적을 때 점수가 부풀지 않도록 더하는 가상 오답 수의 최댓값 */
const SHRINKAGE = 3

/**
 * 출제 비율(실기는 8:3:4:5)이나 영역별 비중으로 가중한 100점 환산 예상 점수.
 * 풀어 본 문제의 평균 숙련도를 쓰되, 아직 풀지 않은 비율만큼 가상 오답을 더해 보수적으로 잡는다.
 * 복습할 때를 넘긴 문제는 지난 날만큼 숙련도를 낮춘다. 영역의 문제를 모두 풀면 보정이 사라진다. 전혀 풀지 않은 영역은 0점이다.
 */
export function estimateScore(
  questions: readonly QuestionMeta[],
  progress: ProgressMap,
  now: Date = new Date(),
  rules: ExamRules = PRACTICAL_RULES,
): ScoreEstimate {
  const categories = {} as ByCategory<CategoryEstimate>
  const totalWeight = rules.categories.reduce((sum, c) => sum + weightOf(rules, c.id, c.examCount), 0)
  let attemptedAll = 0

  for (const { id, examCount } of rules.categories) {
    const pool = questions.filter((q) => q.category === id)
    const tried = pool.flatMap((q) => {
      const p = progress[q.id]
      return p && p.attempts > 0 ? [p] : []
    })
    const coverage = pool.length === 0 ? 0 : tried.length / pool.length
    const sum = tried.reduce((acc, p) => acc + mastery(p, now), 0)
    const rate = tried.length === 0 ? 0 : sum / (tried.length + SHRINKAGE * (1 - coverage))
    const maxPoints = (weightOf(rules, id, examCount) / totalWeight) * 100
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
  const { minCategoryScore } = rules
  // 화면에 보이는 예상 정답률과 어긋나지 않도록 반올림한 값으로 비교한다.
  const failed =
    minCategoryScore === undefined
      ? []
      : rules.categories.filter((c) => Math.round(categories[c.id]!.rate * 100) < minCategoryScore).map((c) => c.id)
  return {
    score,
    passed: score >= rules.passScore && failed.length === 0,
    ...(failed.length > 0 ? { failedCategories: failed } : {}),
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
function pickBalanced<T extends QuestionMeta>(pool: readonly T[], count: number, rng: Rng): T[] {
  const groups = new Map<string, T[]>()
  for (const q of shuffle(pool, rng)) {
    const group = groups.get(q.subcategory)
    if (group) group.push(q)
    else groups.set(q.subcategory, [q])
  }
  const order = shuffle([...groups.values()], rng)
  const picked: T[] = []
  while (picked.length < count) {
    for (const group of order) {
      const q = group.pop()
      if (q && picked.length < count) picked.push(q)
    }
  }
  return picked
}

export interface MockExamOptions {
  rng?: Rng
  /** 최근 시험에 나온 문제 id. 최근 것부터 나열한다. 다른 문제가 모자랄 때만 오래된 것부터 다시 쓴다 */
  recentQuestionIds?: Iterable<string>
  /** 영역별 문항 수. 넘기지 않으면 표준 비율(8:3:4:5)을 쓴다 */
  counts?: ExamCounts
  /** true이면 과목끼리 모아 과목 순서대로 낸다. 과목 안의 순서는 섞는다 */
  grouped?: boolean
}

/** 직전 시험들에 나온 문제 id를 최근 시험부터 모은다. */
export function recentExamQuestionIds(exams: MockExamRecord[], count = 2): string[] {
  return [...exams]
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
    .slice(0, count)
    .flatMap((exam) => exam.answers.map((a) => a.questionId))
}

/** 영역별 문항 수에 맞춰 뽑는다. 기본은 코드 8, SQL/DB 3, 네트워크/보안 4, SW공학 5로 20문항이다. */
export function generateMockExam<T extends QuestionMeta>(
  questions: readonly T[],
  options: Rng | MockExamOptions = {},
): T[] {
  const {
    rng = Math.random,
    recentQuestionIds = [],
    counts = EXAM_PRESETS.standard.counts,
    grouped = false,
  }: MockExamOptions = typeof options === 'function' ? { rng: options } : options
  // 같은 문제가 여러 번 나왔으면 가장 최근 순번을 남긴다.
  const recency = new Map<string, number>()
  for (const id of recentQuestionIds) if (!recency.has(id)) recency.set(id, recency.size)
  const picked = ALL_CATEGORIES.flatMap(({ id, label }) => {
    const examCount = counts[id]
    if (examCount === undefined) return []
    const pool = questions.filter((q) => q.category === id)
    if (pool.length < examCount) {
      throw new RangeError(`${label} 문제가 부족합니다. 필요 ${examCount}개, 현재 ${pool.length}개`)
    }
    const unused = pool.filter((q) => !recency.has(q.id))
    const picked = pickBalanced(unused, Math.min(examCount, unused.length), rng)
    const reused = pool
      .filter((q) => recency.has(q.id))
      .sort((a, b) => recency.get(b.id)! - recency.get(a.id)!)
    const chosen = [...picked, ...reused.slice(0, examCount - picked.length)]
    return grouped ? shuffle(chosen, rng) : chosen
  })
  return grouped ? picked : shuffle(picked, rng)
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
export function summarizeMockExam(input: MockExamInput, rules: ExamRules = PRACTICAL_RULES): MockExamRecord {
  const byId = new Map(input.answers.map((a) => [a.questionId, a]))
  const categoryScores = Object.fromEntries(
    rules.categories.map(({ id }) => [id, { correct: 0, total: 0 }]),
  ) as MockExamRecord['categoryScores']

  const answers = input.questions.map((q): MockExamAnswer => {
    const answer = byId.get(q.id) ?? { questionId: q.id, userAnswer: '', isCorrect: false }
    const bucket = (categoryScores[q.category] ??= { correct: 0, total: 0 })
    bucket.total += 1
    if (answer.isCorrect) bucket.correct += 1
    return answer
  })

  return {
    id: input.id,
    startedAt: input.startedAt.toISOString(),
    completedAt: input.completedAt.toISOString(),
    durationSec: Math.max(
      0,
      Math.round((input.completedAt.getTime() - input.startedAt.getTime()) / 1000),
    ),
    ...judge(categoryScores, rules),
    categoryScores,
    answers,
  }
}
