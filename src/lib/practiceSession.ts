import { NCS_BY_ID } from '../data/ncsDomains.ts'
import type { CategoryId } from '../types/exam.ts'
import { DEFAULT_FILTERS, type PracticeFilters } from './practice.ts'
import { type StorageLike, SUBCATEGORIES_BY_CATEGORY } from './storage.ts'

export const PRACTICE_KEY = 'exam-trainer:practice-drafts'

/** 이어 풀기 위한 연습 화면의 상태. 학습 기록이 아니므로 백업에는 넣지 않는다. */
export interface PracticeSession {
  /** 문제 id별로 아직 제출하지 않은 답안 */
  drafts: Record<string, string>
  filters: PracticeFilters
  questionId?: string
}

const MODES = ['srs', 'all', 'wrong', 'bookmark', 'custom']

function parseFilters(value: unknown): PracticeFilters {
  if (typeof value !== 'object' || value === null) return DEFAULT_FILTERS
  const f = value as PracticeFilters
  const categories = Object.keys(SUBCATEGORIES_BY_CATEGORY) as CategoryId[]
  const subcategories = categories
    .filter((id) => f.category === 'all' || f.category === id)
    .flatMap((id) => SUBCATEGORIES_BY_CATEGORY[id])
  const valid =
    MODES.includes(f.mode) &&
    (f.category === 'all' || categories.includes(f.category)) &&
    (f.subcategory === 'all' || subcategories.includes(f.subcategory)) &&
    [0, 1, 2, 3].includes(f.difficulty) &&
    (f.tag === undefined || (typeof f.tag === 'string' && f.tag.trim() !== '')) &&
    (f.ncsDomain === undefined || NCS_BY_ID.has(f.ncsDomain))
  return valid
    ? {
        mode: f.mode,
        category: f.category,
        subcategory: f.subcategory,
        difficulty: f.difficulty,
        ...(f.tag === undefined ? {} : { tag: f.tag }),
        ...(f.ncsDomain === undefined ? {} : { ncsDomain: f.ncsDomain }),
      }
    : DEFAULT_FILTERS
}

export function parsePracticeSession(raw: string | null): PracticeSession {
  try {
    const data: unknown = JSON.parse(raw ?? 'null')
    if (typeof data === 'object' && data !== null) {
      const { drafts, filters, questionId } = data as Record<string, unknown>
      return {
        drafts: Object.fromEntries(
          Object.entries(drafts ?? {}).filter(([, v]) => typeof v === 'string' && v !== ''),
        ),
        filters: parseFilters(filters),
        ...(typeof questionId === 'string' ? { questionId } : {}),
      }
    }
  } catch {
    // 읽을 수 없는 값이면 처음부터 시작한다.
  }
  return { drafts: {}, filters: DEFAULT_FILTERS }
}

export function loadPracticeSession(storage?: StorageLike): PracticeSession {
  try {
    return parsePracticeSession((storage ?? localStorage).getItem(PRACTICE_KEY))
  } catch {
    return parsePracticeSession(null)
  }
}

/** 다른 탭에서 쓰던 답안을 덮어쓰지 않도록 저장할 때마다 최신 값을 읽어 필요한 부분만 바꾼다. */
function update(change: (s: PracticeSession) => PracticeSession, storage?: StorageLike): void {
  try {
    const store = storage ?? localStorage
    store.setItem(PRACTICE_KEY, JSON.stringify(change(loadPracticeSession(store))))
  } catch {
    // 임시 답안은 저장하지 못해도 풀이에는 지장이 없다.
  }
}

/** 빈 문자열을 넘기면 임시 답안을 지운다. */
export function saveDraft(id: string, answer: string, storage?: StorageLike): void {
  update((s) => {
    const { [id]: _old, ...drafts } = s.drafts
    return { ...s, drafts: answer === '' ? drafts : { ...drafts, [id]: answer } }
  }, storage)
}

export function savePosition(
  filters: PracticeFilters,
  questionId: string | undefined,
  storage?: StorageLike,
): void {
  update(({ drafts }) => ({ drafts, filters, ...(questionId ? { questionId } : {}) }), storage)
}

export function clearPracticeSession(storage?: StorageLike): void {
  try {
    ;(storage ?? localStorage).removeItem(PRACTICE_KEY)
  } catch {
    // 저장소가 막혀 있으면 지울 것도 없다.
  }
}
