import type {
  CategoryId,
  MockExamAnswer,
  MockExamRecord,
  ProgressMap,
  Question,
  QuestionProgress,
} from '../types/exam.ts'
import { gradeAnswer } from './grading.ts'
import { BOX_INTERVALS_MS, PASS_SCORE, recordAttempt, summarizeMockExam } from './srs.ts'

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
}

export function deadlineOf(session: MockSession): number | null {
  return session.limitSec === null ? null : Date.parse(session.startedAt) + session.limitSec * 1000
}

export const isAnswered = (session: MockSession, id: string): boolean =>
  (session.answers[id] ?? '').trim() !== ''

export function parseSession(raw: string | null, knownIds: ReadonlySet<string>): MockSession | null {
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
      s.questionIds.every((id) => knownIds.has(id)) &&
      typeof s.answers === 'object' &&
      s.answers !== null &&
      Object.values(s.answers).every((a) => typeof a === 'string') &&
      Array.isArray(s.flags) &&
      Number.isInteger(s.current) &&
      s.current! >= 0 &&
      s.current! < s.questionIds.length
    return valid ? (s as MockSession) : null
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
): { record: MockExamRecord; progress: ProgressMap } {
  const deadline = deadlineOf(session)
  const completedAt = new Date(deadline === null ? now.getTime() : Math.min(now.getTime(), deadline))
  const questions = session.questionIds.flatMap((id) => byId.get(id) ?? [])
  const answers = questions.map((q): MockExamAnswer => {
    const userAnswer = session.answers[q.id] ?? ''
    return { questionId: q.id, userAnswer, isCorrect: gradeAnswer(userAnswer, q).isCorrect }
  })
  const next = { ...progress }
  for (const a of answers) {
    next[a.questionId] = recordAttempt(
      next[a.questionId],
      a.questionId,
      a.isCorrect ? 'correct' : 'wrong',
      completedAt,
    )
  }
  const record = summarizeMockExam({
    id: session.id,
    startedAt: new Date(session.startedAt),
    completedAt,
    questions,
    answers,
  })
  return { record, progress: next }
}

/** 오답을 자가 정답으로 바꾸거나 되돌리고 점수를 다시 계산한다. 자동 채점 정답은 바꾸지 않는다. */
export function toggleSelfOverride(
  record: MockExamRecord,
  questionId: string,
  category: CategoryId,
): MockExamRecord {
  const target = record.answers.find((a) => a.questionId === questionId)
  if (!target || (target.isCorrect && !target.selfOverridden)) return record
  const isCorrect = !target.isCorrect
  const answers = record.answers.map((a) =>
    a === target ? { ...a, isCorrect, selfOverridden: isCorrect } : a,
  )
  const score = Math.round((answers.filter((a) => a.isCorrect).length / answers.length) * 100)
  const bucket = record.categoryScores[category]
  return {
    ...record,
    answers,
    score,
    passed: score >= PASS_SCORE,
    categoryScores: {
      ...record.categoryScores,
      [category]: { ...bucket, correct: bucket.correct + (isCorrect ? 1 : -1) },
    },
  }
}

/** 이미 기록된 마지막 시도의 판정만 바꾼다. 시도 횟수는 늘리지 않는다. */
export function reviseLastAttempt(
  p: QuestionProgress,
  result: 'self-correct' | 'wrong',
): QuestionProgress {
  if (p.lastResult === result) return p
  const box = result === 'wrong' ? 0 : Math.max(p.box, 1)
  return {
    ...p,
    box,
    lastResult: result,
    correctCount: p.correctCount + (result === 'wrong' ? -1 : 1),
    streak: result === 'wrong' ? 0 : 1,
    nextReviewAt: new Date(Date.parse(p.lastAttemptAt) + BOX_INTERVALS_MS[box]!).toISOString(),
  }
}
