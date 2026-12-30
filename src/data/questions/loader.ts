import type { Question } from '../../types/exam.ts'

let loaded: readonly Question[] | null = null
let pending: Promise<readonly Question[]> | null = null

/** 이미 받은 전체 문제. 아직 받지 않았으면 null. */
export const loadedQuestions = (): readonly Question[] | null => loaded

/** 전체 문제를 한 번만 받는다. 실패하면 다음 호출에서 다시 시도한다. */
export function loadQuestions(): Promise<readonly Question[]> {
  pending ??= import('./index.ts').then(
    (m) => (loaded = m.QUESTIONS),
    (error: unknown) => {
      pending = null
      throw error
    },
  )
  return pending
}
