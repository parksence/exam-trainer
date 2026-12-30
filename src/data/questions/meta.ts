import type { CategoryId, QuestionMeta, QuestionType, Subcategory } from '../../types/exam.ts'
import { CATEGORIES } from '../categories.ts'
import { INDEX } from './indexData.ts'

const TYPES: Record<string, QuestionType> = {
  t: 'code-trace',
  b: 'code-blank',
  s: 'sql-output',
  c: 'calculation',
  a: 'short-answer',
  e: 'essay',
}

const CATEGORY_OF = Object.fromEntries(
  CATEGORIES.flatMap((c) => c.subcategories.map((s) => [s, c.id])),
) as Record<Subcategory, CategoryId>

/** 지문과 해설을 뺀 내장 문제 목록. 첫 화면은 전체 문제를 받기 전에 이것만으로 그린다. */
export const QUESTION_META: readonly QuestionMeta[] = INDEX.flatMap(([subcategory, rows]) =>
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
