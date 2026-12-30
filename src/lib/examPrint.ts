import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/categories.ts'
import { NCS_BY_ID } from '../data/ncsDomains.ts'
import type { ExamTrackId, Question } from '../types/exam.ts'
import { blankLabels, isBlankType, splitBlanks } from './blanks.ts'
import type { PracticeFilters, PracticeMode } from './practice.ts'
import { TREND_TAG } from './tags.ts'

/** 한 번에 인쇄할 수 있는 문항 수 */
export const MAX_PRINT_QUESTIONS = 40
export const POINTS_PER_QUESTION = 5

/** 시험지로 인쇄할 대상. 없으면 치트시트 등 화면의 기본 인쇄를 쓴다. */
export interface PrintExam {
  title: string
  questions: Question[]
  /** 제한을 넘어 뺀 문항 수 */
  omitted: number
}

/** 같은 문항은 한 번만 넣고, 제한을 넘으면 뒤쪽을 뺀다. 인쇄할 문항이 없으면 null. */
export function toPrintExam(title: string, questions: readonly Question[]): PrintExam | null {
  const unique = [...new Map(questions.map((q) => [q.id, q])).values()]
  if (unique.length === 0) return null
  return {
    title: title.trim() || '모의 시험지',
    questions: unique.slice(0, MAX_PRINT_QUESTIONS),
    omitted: Math.max(0, unique.length - MAX_PRINT_QUESTIONS),
  }
}

const MODE_TITLES: Record<PracticeMode, string> = {
  srs: '복습 문제',
  all: '전체 문제',
  wrong: '오답 문제',
  bookmark: '북마크한 문제',
  custom: '내 문제',
}

/** 고른 조건을 시험지 제목으로 만든다. */
export function practicePrintTitle(filters: PracticeFilters): string {
  const parts = [
    MODE_TITLES[filters.mode],
    filters.subcategory !== 'all'
      ? SUBCATEGORY_LABELS[filters.subcategory]
      : filters.category !== 'all' && CATEGORY_BY_ID[filters.category].label,
    filters.ncsDomain !== undefined && NCS_BY_ID.get(filters.ncsDomain)?.label,
    filters.tag === TREND_TAG ? '최신 경향' : filters.tag,
    filters.difficulty !== 0 && `난이도 ${filters.difficulty}`,
  ]
  return parts.filter(Boolean).join(' · ')
}

/** 문항당 배점. 실기는 20문항 100점 기준의 5점이고, 다른 시험은 고른 문항으로 100점을 고르게 나눈다. */
export const printPoints = (track: ExamTrackId, count: number): number =>
  track === 'eip-practical' ? POINTS_PER_QUESTION : Math.round(1000 / count) / 10

export type AnswerSpace = { kind: 'blanks'; labels: string[] } | { kind: 'lines'; lines: number }

/** 답을 적을 칸의 모양. 출력 줄 수가 힌트가 되지 않도록 유형마다 크기를 똑같이 둔다. */
export function answerSpace(q: Question): AnswerSpace {
  if (isBlankType(q.type)) return { kind: 'blanks', labels: blankLabels(q.code?.content) }
  if (q.type === 'essay') return { kind: 'lines', lines: 4 }
  return { kind: 'lines', lines: q.matchMode === 'exact-multiline' ? 3 : 1 }
}

/** 해설지에 적을 대표 정답. 코드 빈칸은 칸의 기호를 붙인다. */
export function printedAnswer(q: Question): string {
  if (q.type === 'multiple-choice') return `${q.answers[0]}. ${q.choices?.[Number(q.answers[0]) - 1] ?? ''}`
  const labels = isBlankType(q.type) ? blankLabels(q.code?.content) : []
  if (labels.length === 0) return q.answers[0]!
  return splitBlanks(q.answers[0]!, labels.length)
    .map((cell, i) => `${labels[i]} ${cell.trim()}`)
    .join('   ')
}
