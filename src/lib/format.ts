import type { MatchMode, QuestionType } from '../types/exam.ts'

export const TYPE_LABELS: Record<QuestionType, string> = {
  'code-trace': '코드 실행 결과',
  'sql-output': 'SQL 실행 결과',
  calculation: '계산',
  'short-answer': '단답',
}

export const MATCH_MODE_LABELS: Record<MatchMode, string> = {
  'exact-multiline': '줄바꿈·대소문자까지 일치',
  'normalized-text': '띄어쓰기·구두점 무시',
  'case-insensitive': '대소문자만 무시',
  'keyword-all': '모든 키워드 포함',
}

export function formatDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}시간 ${m}분`
  return m > 0 ? `${m}분 ${s}초` : `${s}초`
}

export function formatClock(totalSec: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(totalSec / 3600)
  const rest = `${pad(Math.floor((totalSec % 3600) / 60))}:${pad(totalSec % 60)}`
  return h > 0 ? `${h}:${rest}` : rest
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ko-KR', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `exam-trainer-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`
}
