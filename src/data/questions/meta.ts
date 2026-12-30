import type { CategoryId, QuestionMeta, QuestionType, Subcategory } from '../../types/exam.ts'
import { ALL_CATEGORIES } from '../categories.ts'
import { INDEX } from './indexData.ts'

const TYPES: Record<string, QuestionType> = {
  t: 'code-trace',
  b: 'code-blank',
  s: 'sql-output',
  c: 'calculation',
  a: 'short-answer',
  e: 'essay',
  m: 'multiple-choice',
  k: 'cli-command',
  y: 'yaml-blank',
}

const CATEGORY_OF = Object.fromEntries(
  ALL_CATEGORIES.flatMap((c) => c.subcategories.map((s) => [s, c.id])),
) as Record<Subcategory, CategoryId>

/** 세부 과목마다 묶은 "id|유형 난이도|제목|태그" 줄을 목록 정보로 푼다. */
export type QuestionIndex = ReadonlyArray<readonly [Subcategory, string]>
export const decodeIndex = (index: QuestionIndex): readonly QuestionMeta[] => index.flatMap(([subcategory, rows]) =>
  rows.split('\n').map((row): QuestionMeta => {
    const [id, kind, title, tags] = row.split('|') as [string, string, string, string]
    return {
      id,
      category: CATEGORY_OF[subcategory],
      subcategory,
      type: TYPES[kind[0]!]!,
      difficulty: Number(kind[1]) as QuestionMeta['difficulty'],
      title,
      tags: tags.split(','),
      source: 'builtin',
    }
  }),
)

/** 지문과 해설을 뺀 정보처리기사 실기의 내장 문제 목록. 첫 화면은 전체 문제를 받기 전에 이것만으로 그린다. */
export const QUESTION_META: readonly QuestionMeta[] = decodeIndex(INDEX)
