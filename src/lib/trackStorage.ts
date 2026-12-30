import type { ExamTrackId } from '../types/exam.ts'
import type { StorageLike } from './storage.ts'

/** 트랙이 생기기 전부터 쓰던 키는 정보처리기사 실기가 그대로 쓴다. 풀던 답안과 시험이 이어진다. */
export const trackKey = (key: string, track: ExamTrackId): string =>
  track === 'eip-practical' ? key : `${key}:${track}`

/** 임시 답안과 진행 중인 시험을 트랙마다 따로 두는 저장소 */
export const trackStorage = (track: ExamTrackId, base?: StorageLike): StorageLike => ({
  getItem: (key) => (base ?? localStorage).getItem(trackKey(key, track)),
  setItem: (key, value) => (base ?? localStorage).setItem(trackKey(key, track), value),
  removeItem: (key) => (base ?? localStorage).removeItem(trackKey(key, track)),
})
