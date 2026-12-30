import type {
  CategoryId,
  MockExamAnswer,
  MockExamRecord,
  ProgressMap,
  Question,
  QuestionProgress,
} from '../types/exam.ts'
import { gradeAnswer } from './grading.ts'
import { type ExamRules, judge, nextReviewTime, recordAttempt, summarizeMockExam } from './srs.ts'

/** 응시 중인 모의고사. 새로고침해도 이어서 풀 수 있도록 그대로 저장한다. */
export interface MockSession {
  id: string
  startedAt: string
  /** 제한 시간(초). null이면 시간 제한 없음 */
  limitSec: number | null
  questionIds: string[]
  answers: Record<string, string>
  flags: string[]
  current: number
  /** 문항별로 화면에 띄워 둔 시간(초) */
  timeSpentSec?: Record<string, number>
  /** 고정 모의고사로 응시 중이면 회차 id (예: set-1) */
  setId?: string
}

export interface ExamSection {
  category: CategoryId
  /** 전체 시험에서 이 과목의 첫 문항 순번(0부터) */
  start: number
  questionIds: string[]
}

/** 과목끼리 모아 낸 시험을 과목별로 나눈다. 과목이 섞여 있거나 하나뿐이면 null. */
export function examSections(
  questionIds: readonly string[],
  categoryOf: (id: string) => CategoryId | undefined,
): ExamSection[] | null {
  const sections: ExamSection[] = []
  for (const [i, id] of questionIds.entries()) {
    const category = categoryOf(id)
    if (category === undefined) return null
    const last = sections.at(-1)
    if (last?.category === category) last.questionIds.push(id)
    else if (sections.some((s) => s.category === category)) return null
    else sections.push({ category, start: i, questionIds: [id] })
  }
  return sections.length > 1 ? sections : null
}

export function deadlineOf(session: MockSession): number | null {
  return session.limitSec === null ? null : Date.parse(session.startedAt) + session.limitSec * 1000
}

export const isAnswered = (session: MockSession, id: string): boolean =>
  (session.answers[id] ?? '').trim() !== ''

/**
 * 응시하는 동안 삭제된 문제를 시험에서 뺀다. 빠진 것이 없으면 같은 객체를 돌려준다.
 * 남은 문제가 없으면 null.
 */
export function pruneSession(
  session: MockSession,
  known: { has(id: string): boolean },
): MockSession | null {
  if (session.questionIds.every((id) => known.has(id))) return session
  const questionIds = session.questionIds.filter((id) => known.has(id))
  if (questionIds.length === 0) return null
  const passed = session.questionIds.slice(0, session.current).filter((id) => known.has(id)).length
  return {
    ...session,
    questionIds,
    flags: session.flags.filter((id) => known.has(id)),
    current: Math.min(passed, questionIds.length - 1),
  }
}

/** 한 번에 더할 수 있는 시간. 절전이나 멈춤 뒤에 밀린 시간이 한꺼번에 더해지지 않게 한다. */
const MAX_TICK_SEC = 2

export function addTimeSpent(session: MockSession, id: string, seconds: number): MockSession {
  const before = session.timeSpentSec?.[id] ?? 0
  return { ...session, timeSpentSec: { ...session.timeSpentSec, [id]: before + seconds } }
}

/** 마지막 확인 뒤로 이 문항에 쓴 시간(초). 화면이 가려져 있었으면 세지 않는다. */
export const elapsedTick = (lastMs: number, nowMs: number, visible: boolean): number =>
  visible ? Math.min(Math.max(0, nowMs - lastMs) / 1000, MAX_TICK_SEC) : 0

export const TIME_ALERTS_SEC = [300, 600] as const

/** 남은 시간이 기준 아래로 막 내려갔으면 그 기준을 돌려준다. 둘을 한꺼번에 지났으면 더 급한 쪽만 알린다. */
export const crossedAlert = (previousLeft: number, left: number): number | undefined =>
  left > 0 ? TIME_ALERTS_SEC.find((limit) => previousLeft > limit && left <= limit) : undefined

/** knownIds를 넘기면 모르는 문제가 하나라도 있는 세션을 버린다. */
export function parseSession(raw: string | null, knownIds?: ReadonlySet<string>): MockSession | null {
  if (raw === null) return null
  try {
    const s = JSON.parse(raw) as Partial<MockSession> | null
    const valid =
      s !== null &&
      typeof s.id === 'string' &&
      typeof s.startedAt === 'string' &&
      !Number.isNaN(Date.parse(s.startedAt)) &&
      (s.limitSec === null || (typeof s.limitSec === 'number' && s.limitSec > 0)) &&
      Array.isArray(s.questionIds) &&
      s.questionIds.length > 0 &&
      s.questionIds.every((id) => typeof id === 'string' && (knownIds?.has(id) ?? true)) &&
      typeof s.answers === 'object' &&
      s.answers !== null &&
      Object.values(s.answers).every((a) => typeof a === 'string') &&
      Array.isArray(s.flags) &&
      Number.isInteger(s.current) &&
      s.current! >= 0 &&
      s.current! < s.questionIds.length
    if (!valid) return null
    const { timeSpentSec, setId, ...rest } = s as MockSession
    const session: MockSession = typeof setId === 'string' && /^[\w-]+$/.test(setId) ? { ...rest, setId } : rest
    const times = Object.entries(timeSpentSec ?? {}).filter(
      ([, sec]) => typeof sec === 'number' && Number.isFinite(sec) && sec >= 0,
    )
    return times.length > 0 ? { ...session, timeSpentSec: Object.fromEntries(times) } : session
  } catch {
    return null
  }
}

/** 응시를 채점해 기록과 갱신된 진도를 만든다. 제한 시간을 넘긴 제출은 마감 시각으로 기록한다. */
export function gradeSession(
  session: MockSession,
  byId: ReadonlyMap<string, Question>,
  progress: ProgressMap,
  now: Date = new Date(),
  examDate?: string,
  rules?: ExamRules,
): { record: MockExamRecord; progress: ProgressMap } {
  const deadline = deadlineOf(session)
  const completedAt = new Date(deadline === null ? now.getTime() : Math.min(now.getTime(), deadline))
  const questions = session.questionIds.flatMap((id) => byId.get(id) ?? [])
  const answers = questions.map((q): MockExamAnswer => {
    const userAnswer = session.answers[q.id] ?? ''
    const seconds = session.timeSpentSec?.[q.id]
    return {
      questionId: q.id,
      userAnswer,
      isCorrect: gradeAnswer(userAnswer, q).isCorrect,
      ...(seconds === undefined ? {} : { timeSpentSec: Math.round(seconds) }),
    }
  })
  const next = { ...progress }
  for (const a of answers) {
    next[a.questionId] = recordAttempt(
      next[a.questionId],
      a.questionId,
      a.isCorrect ? 'correct' : 'wrong',
      completedAt,
      examDate,
    )
  }
  const record = summarizeMockExam({
    id: session.id,
    startedAt: new Date(session.startedAt),
    completedAt,
    questions,
    answers,
  }, rules)
  return {
    record: session.setId === undefined ? record : { ...record, setId: session.setId },
    progress: next,
  }
}

export interface SetStats {
  attempts: number
  best: number
  passed: boolean
}

/** 고정 회차마다 응시 횟수와 최고 점수를 모은다. 응시하지 않은 회차는 없다. */
export function setStats(records: readonly MockExamRecord[]): Map<string, SetStats> {
  const stats = new Map<string, SetStats>()
  for (const { setId, score, passed } of records) {
    if (setId === undefined) continue
    const s = stats.get(setId) ?? { attempts: 0, best: 0, passed: false }
    stats.set(setId, {
      attempts: s.attempts + 1,
      best: Math.max(s.best, score),
      passed: s.passed || passed,
    })
  }
  return stats
}

/** 오답을 자가 정답으로 바꾸거나 되돌리고 점수를 다시 계산한다. 자동 채점 정답은 바꾸지 않는다. */
export function toggleSelfOverride(
  record: MockExamRecord,
  questionId: string,
  category: CategoryId,
  rules?: ExamRules,
): MockExamRecord {
  const target = record.answers.find((a) => a.questionId === questionId)
  if (!target || (target.isCorrect && !target.selfOverridden)) return record
  const isCorrect = !target.isCorrect
  const answers = record.answers.map((a) =>
    a === target ? { ...a, isCorrect, selfOverridden: isCorrect } : a,
  )
  const bucket = record.categoryScores[category]
  if (!bucket) return record
  const categoryScores = {
    ...record.categoryScores,
    [category]: { ...bucket, correct: bucket.correct + (isCorrect ? 1 : -1) },
  }
  // 과락이 풀렸을 때 예전 과락 목록이 남지 않게 빼고 다시 판정한다.
  const { failedCategories: _old, ...rest } = record
  return { ...rest, answers, categoryScores, ...judge(categoryScores, rules) }
}

/** 이미 기록된 마지막 시도의 판정만 바꾼다. 시도 횟수는 늘리지 않는다. */
export function reviseLastAttempt(
  p: QuestionProgress,
  result: 'self-correct' | 'wrong',
  examDate?: string,
): QuestionProgress {
  if (p.lastResult === result) return p
  const box = result === 'wrong' ? 0 : Math.max(p.box, 1)
  return {
    ...p,
    box,
    lastResult: result,
    correctCount: p.correctCount + (result === 'wrong' ? -1 : 1),
    streak: result === 'wrong' ? 0 : 1,
    nextReviewAt: nextReviewTime(box, new Date(p.lastAttemptAt), examDate),
  }
}
