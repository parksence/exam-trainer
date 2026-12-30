import type { MatchMode, QuestionType } from '../types/exam.ts'

export const TYPE_LABELS: Record<QuestionType, string> = {
  'code-trace': '코드 실행 결과',
  'code-blank': '코드 빈칸',
  'sql-output': 'SQL 실행 결과',
  calculation: '계산',
  'short-answer': '단답',
  essay: '약술형',
  'multiple-choice': '4지선다',
  'cli-command': 'kubectl 명령',
  'yaml-blank': 'YAML 빈칸',
}

export const MATCH_MODE_LABELS: Record<MatchMode, string> = {
  'exact-multiline': '줄바꿈·대소문자까지 일치',
  'normalized-text': '띄어쓰기·구두점 무시',
  'case-insensitive': '대소문자만 무시',
  'keyword-all': '모든 키워드 포함',
  'choice-index': '보기 번호 일치',
  'cli-equivalent': '같은 동작의 명령이면 정답',
}

/** 고정 모의고사의 회차 이름. */
export const examSetLabel = (setId: string): string => `고정 ${setId.replace(/^(?:cka-)?set-/, '')}회`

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

/** 2026-12-30 09:20처럼 자릿수가 고정된 현지 시각. */
export function formatStamp(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function recoveryMessage(r: {
  recovered: number
  quarantined: number
  unreadable: boolean
}): string {
  return r.unreadable
    ? '저장 데이터를 읽지 못해 새로 시작했습니다. 원본은 지우지 않고 따로 두었습니다.'
    : `일부 저장 데이터가 손상되어 ${r.recovered}건을 복구하고 ${r.quarantined}건을 격리했습니다.`
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `exam-trainer-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`
}
