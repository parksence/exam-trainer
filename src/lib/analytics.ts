import type { ActivityLog, MockExamRecord } from '../types/exam.ts'
import { examSetLabel } from './format.ts'
import type { AppState } from './storage.ts'
import { toLocalDate } from './studyPlan.ts'

type Recorded = Pick<AppState, 'progress' | 'mockExams' | 'activityLog'>

/** 현지 날짜로 days일을 더한다. 서머타임에도 하루씩 정확히 움직인다. */
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

/**
 * 날짜별 풀이 수. 횟수를 세기 전의 날짜는 마지막 풀이 시각과 모의고사 기록으로 짐작한다.
 * 같은 문제를 여러 번 푼 흔적은 남아 있지 않으므로 그날 푼 서로 다른 문제 수가 된다.
 */
export function countActivity(state: Recorded): Map<string, number> {
  const guessed = new Map<string, Set<string>>()
  const add = (iso: string, id: string) => {
    const day = toLocalDate(new Date(iso))
    const ids = guessed.get(day)
    if (ids) ids.add(id)
    else guessed.set(day, new Set([id]))
  }
  for (const p of Object.values(state.progress)) if (p.attempts > 0) add(p.lastAttemptAt, p.questionId)
  for (const m of state.mockExams) {
    for (const a of m.answers) if (a.userAnswer.trim() !== '') add(m.completedAt, a.questionId)
  }
  return new Map([
    ...[...guessed].map(([day, ids]) => [day, ids.size] as const),
    ...Object.entries(state.activityLog ?? {}),
  ])
}

/** 그날의 풀이 수에 더한다. 그날 처음 세는 것이면 이미 남아 있던 기록에서 이어서 센다. */
export function addActivity(state: Recorded, at: Date, count: number): ActivityLog {
  const day = toLocalDate(at)
  const before = state.activityLog?.[day] ?? countActivity(state).get(day) ?? 0
  return { ...state.activityLog, [day]: Math.max(0, before + count) }
}

export type ActivityLevel = 0 | 1 | 2 | 3

export interface ActivityDay {
  /** YYYY-MM-DD */
  date: string
  count: number
  level: ActivityLevel
}

/** 기본 하루 목표(15문항)를 채운 날이 가장 진하다. */
export const activityLevel = (count: number): ActivityLevel =>
  count <= 0 ? 0 : count < 5 ? 1 : count < 15 ? 2 : 3

/** 오늘까지 days일의 풀이 수를 오래된 날부터 돌려준다. */
export function buildActivityDays(state: Recorded, days = 30, now: Date = new Date()): ActivityDay[] {
  const counts = countActivity(state)
  return Array.from({ length: days }, (_, i) => {
    const date = toLocalDate(addDays(now, i - days + 1))
    const count = counts.get(date) ?? 0
    return { date, count, level: activityLevel(count) }
  })
}

export interface Streak {
  /** 이어서 학습한 날 수. 오늘 아직 풀지 않았으면 어제까지 센다 */
  current: number
  today: boolean
  /** 최근 30일 가운데 학습한 날 수 */
  activeDays: number
}

export function computeStreak(state: Recorded, now: Date = new Date()): Streak {
  const counts = countActivity(state)
  const active = (offset: number) => (counts.get(toLocalDate(addDays(now, offset))) ?? 0) > 0
  const today = active(0)
  let current = 0
  while (active(-current - (today ? 0 : 1))) current += 1
  return {
    current,
    today,
    activeDays: Array.from({ length: 30 }, (_, i) => active(-i)).filter(Boolean).length,
  }
}

export interface ScorePoint {
  id: string
  /** 전체 응시에서 몇 번째인지 */
  round: number
  label: string
  score: number
  passed: boolean
  completedAt: string
}

/** 모의고사 점수를 응시한 순서로 돌려준다. */
export const buildScoreTrend = (mockExams: readonly MockExamRecord[]): ScorePoint[] =>
  [...mockExams]
    .sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt))
    .map(({ id, setId, score, passed, completedAt }, i) => ({
      id,
      round: i + 1,
      label: setId === undefined ? '랜덤' : examSetLabel(setId),
      score,
      passed,
      completedAt,
    }))
