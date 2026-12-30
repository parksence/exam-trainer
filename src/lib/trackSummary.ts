import { TRACK_META } from '../data/tracks/meta.ts'
import { TRACKS } from '../data/tracks.ts'
import type { ExamTrackId } from '../types/exam.ts'
import { estimateScore, type ScoreEstimate } from './srs.ts'
import type { TrackState } from './storage.ts'

export interface TrackSummary {
  estimate: ScoreEstimate
  /** 한 번이라도 푼 문제 수 */
  solved: number
  total: number
}

/** 트랙 전환 카드에 보여 줄 통계. 학습 자료를 받지 않고 목록 정보만으로 계산한다. */
export function summarizeTrack(id: ExamTrackId, state: TrackState, now: Date = new Date()): TrackSummary {
  const questions = [...TRACK_META[id], ...state.customQuestions]
  return {
    estimate: estimateScore(questions, state.progress, now, TRACKS[id]),
    solved: questions.filter((q) => (state.progress[q.id]?.attempts ?? 0) > 0).length,
    total: questions.length,
  }
}
