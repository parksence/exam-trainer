import type { CardStatus, FlashcardMap } from '../types/exam.ts'
import type { ExamStore } from './useExamStore.ts'

export interface FlashcardStore {
  progress: FlashcardMap
  rate: (id: string, status: CardStatus) => void
}

/** 암기 카드 화면이 쓰는 부분만 학습 상태에서 꺼낸다. 저장과 백업은 useExamStore가 맡는다. */
export const useFlashcards = (store: ExamStore): FlashcardStore => ({
  progress: store.state.flashcards,
  rate: store.rateCard,
})
