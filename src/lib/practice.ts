import { ncsDomainOf } from '../data/ncsDomains.ts'
import type { CategoryId, ProgressMap, QuestionMeta, Subcategory } from '../types/exam.ts'
import { buildReviewQueue } from './srs.ts'
import { hasTag } from './tags.ts'

export type PracticeMode = 'srs' | 'all' | 'wrong' | 'bookmark' | 'custom'

export interface PracticeFilters {
  mode: PracticeMode
  category: CategoryId | 'all'
  subcategory: Subcategory | 'all'
  /** 0은 전체 */
  difficulty: 0 | 1 | 2 | 3
  /** 이 개념의 문제만 고른다. 대표 태그의 이름을 쓴다 */
  tag?: string
  /** 이 주요항목(ncs-01~ncs-12)의 문제만 고른다 */
  ncsDomain?: string
}

export const DEFAULT_FILTERS: PracticeFilters = {
  mode: 'srs',
  category: 'all',
  subcategory: 'all',
  difficulty: 0,
}

export function buildPracticeList<T extends QuestionMeta>(
  questions: readonly T[],
  progress: ProgressMap,
  filters: PracticeFilters,
  now: Date = new Date(),
): T[] {
  const pool = questions.filter(
    (q) =>
      (filters.category === 'all' || q.category === filters.category) &&
      (filters.subcategory === 'all' || q.subcategory === filters.subcategory) &&
      (filters.difficulty === 0 || q.difficulty === filters.difficulty) &&
      (filters.tag === undefined || hasTag(q, filters.tag)) &&
      (filters.ncsDomain === undefined || ncsDomainOf(q.id) === filters.ncsDomain),
  )
  switch (filters.mode) {
    case 'srs':
      return buildReviewQueue(pool, progress, { now })
    case 'all':
      return pool
    case 'wrong':
      return pool.filter((q) => {
        const p = progress[q.id]
        return p !== undefined && p.attempts > 0 && p.lastResult === 'wrong'
      })
    case 'bookmark':
      return pool.filter((q) => progress[q.id]?.bookmarked)
    case 'custom':
      return pool.filter((q) => q.source === 'custom')
  }
}
