import type { ExamTrackId } from '../../types/exam.ts'
import { loadQuestions } from '../questions/loader.ts'
import type { TrackContent } from './content.ts'

const LOADERS: Record<ExamTrackId, () => Promise<TrackContent>> = {
  'eip-practical': async () => {
    const [questions, { FLASHCARDS }, { CHEATSHEETS }, { MOCK_SETS }] = await Promise.all([
      loadQuestions(),
      import('../flashcards.ts'),
      import('../cheatsheets.ts'),
      import('../mockSets.ts'),
    ])
    return { questions, flashcards: FLASHCARDS, cheatsheets: CHEATSHEETS, mockSets: MOCK_SETS }
  },
  'eip-written': async () => (await import('./eipWritten/index.ts')).EIP_WRITTEN,
  cka: async () => (await import('./cka/index.ts')).CKA,
}

const loaded: Partial<Record<ExamTrackId, TrackContent>> = {}
const pending: Partial<Record<ExamTrackId, Promise<TrackContent>>> = {}

/** 이미 받은 학습 자료. 아직 받지 않았으면 undefined. */
export const loadedTrack = (id: ExamTrackId): TrackContent | undefined => loaded[id]

/** 트랙의 학습 자료를 한 번만 받는다. 실패하면 다음 호출에서 다시 시도한다. */
export function loadTrack(id: ExamTrackId): Promise<TrackContent> {
  return (pending[id] ??= LOADERS[id]().then(
    (content) => (loaded[id] = content),
    (error: unknown) => {
      delete pending[id]
      throw error
    },
  ))
}
