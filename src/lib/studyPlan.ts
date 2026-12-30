import type { StudyPlan } from '../types/exam.ts'

export const DEFAULT_PLAN: StudyPlan = { dailyLimit: 15 }
/** 고용노동부 공고 제2026-518호의 기사 제1회 실기 필답시험일. 정보처리기사는 필답형이라 이날 치른다. */
export const NEXT_EXAM = { label: '2027년 1회 실기', date: '2027-04-18' } as const
export const DAILY_LIMITS = [5, 10, 15, 20, 0] as const

/** YYYY-MM-DD를 현지 자정으로 읽는다. 없는 날짜(2월 30일 등)는 null. */
export function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null
}

export function toLocalDate(date: Date): string {
  const pad = (n: number, size = 2) => String(n).padStart(size, '0')
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 시험일까지 남은 날 수. 당일은 0, 지난 날은 음수. */
export function daysUntil(examDate: string, now: Date = new Date()): number | null {
  const exam = parseLocalDate(examDate)
  if (!exam) return null
  // 서머타임이 있는 지역에서도 어긋나지 않도록 날짜만 UTC로 옮겨 센다.
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000
  return day(exam) - day(now)
}

export function formatDday(examDate: string | undefined, now: Date = new Date()): string {
  const days = examDate === undefined ? null : daysUntil(examDate, now)
  if (days === null) return '시험일 설정'
  if (days === 0) return '시험 D-DAY'
  return days > 0 ? `시험 D-${days}` : '시험일이 지났습니다'
}
