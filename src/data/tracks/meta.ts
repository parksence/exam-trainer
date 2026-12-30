import type { ExamTrackId, QuestionMeta } from '../../types/exam.ts'
import { decodeIndex, QUESTION_META } from '../questions/meta.ts'
import { CKA_INDEX, WRITTEN_INDEX } from './indexData.ts'

/** 트랙별 내장 문제의 목록 정보. 학습 자료를 받기 전에도 예상 점수를 계산할 수 있다. */
export const TRACK_META: Record<ExamTrackId, readonly QuestionMeta[]> = {
  'eip-practical': QUESTION_META,
  'eip-written': decodeIndex(WRITTEN_INDEX),
  cka: decodeIndex(CKA_INDEX),
}
