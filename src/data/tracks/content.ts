import type { Cheatsheet, Flashcard, Question } from '../../types/exam.ts'
import type { MockSet } from '../mockSets.ts'

/** 한 트랙의 학습 자료 전체. 용량이 커서 그 트랙을 쓸 때만 받는다. */
export interface TrackContent {
  questions: readonly Question[]
  flashcards: readonly Flashcard[]
  cheatsheets: readonly Cheatsheet[]
  /** 고정 모의고사. 없으면 랜덤 출제만 한다 */
  mockSets: readonly MockSet[]
}
