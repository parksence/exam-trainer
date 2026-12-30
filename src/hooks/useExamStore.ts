import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TrackContent } from '../data/tracks/content.ts'
import { loadedTrack, loadTrack } from '../data/tracks/loader.ts'
import { TRACK_META } from '../data/tracks/meta.ts'
import { DEFAULT_TRACK, TRACKS } from '../data/tracks.ts'
import { addActivity } from '../lib/analytics.ts'
import { rateFlashcard } from '../lib/flashcards.ts'
import { gradeSession, isAnswered, type MockSession, reviseLastAttempt, toggleSelfOverride } from '../lib/mock.ts'
import { metaOf, recordAttempt, undoAttempt, untouchedProgress } from '../lib/srs.ts'
import {
  addCustomQuestion,
  type AppState,
  BACKUP_KEY,
  clearLegacyCards,
  clearRecovery,
  type CustomQuestionDraft,
  deleteCustomQuestion,
  emptyState,
  loadMultiStateWithReport,
  type MultiTrackState,
  saveMultiState,
  STORAGE_KEY,
  updateCustomQuestion,
  withTrack,
} from '../lib/storage.ts'
import { trackStorage } from '../lib/trackStorage.ts'
import type {
  AttemptResult,
  CardStatus,
  ExamTrackId,
  Question,
  QuestionMeta,
  QuestionProgress,
  StudyPlan,
} from '../types/exam.ts'

/**
 * 학습 상태의 단일 출처. 저장소에는 모든 트랙이 함께 있고, state와 동작은 지금 트랙만 다룬다.
 * 모든 변경은 commit을 거쳐 즉시 저장된다.
 */
export function useExamStore(track: ExamTrackId, preloaded?: ReturnType<typeof loadMultiStateWithReport>) {
  const [initial] = useState(() => preloaded ?? loadMultiStateWithReport())
  const [multi, setMulti] = useState<MultiTrackState>(initial.state)
  const [recovery, setRecovery] = useState(initial.report)
  const [saveFailed, setSaveFailed] = useState(false)
  const latestMulti = useRef(multi)

  const commitMulti = useCallback((next: MultiTrackState) => {
    latestMulti.current = next
    setMulti(next)
    setSaveFailed(!saveMultiState(next))
  }, [])

  // 다음에 해시 없이 열어도 마지막에 쓰던 트랙이 나오게 한다.
  // 손상된 원본을 따로 보관하지 못했다면 덮어쓰지 않도록 다음 변경 때까지 기다린다.
  const originalAtRisk = recovery !== null && !recovery.kept
  useEffect(() => {
    if (latestMulti.current.activeTrack !== track && !originalAtRisk) {
      commitMulti({ ...latestMulti.current, activeTrack: track })
    }
  }, [track, originalAtRisk, commitMulti])

  // 다른 탭에서 저장한 내용을 받아 온다. 서로 덮어쓰지 않도록 여기에서는 저장하지 않는다.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY && event.key !== BACKUP_KEY) return
      const loaded = loadMultiStateWithReport()
      // 다른 탭이 보는 트랙은 이 탭과 관계없다.
      latestMulti.current = loaded.state
      setMulti(loaded.state)
      setRecovery(loaded.report)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const state = multi.tracks[track]

  const actions = useMemo(() => {
    const latest = {
      get current(): AppState {
        return latestMulti.current.tracks[track]
      },
    }
    const commit = (next: AppState) =>
      commitMulti({ ...withTrack(latestMulti.current, track, next), activeTrack: track })
    const rules = TRACKS[track]
    const patchProgress = (id: string, change: (p: QuestionProgress) => QuestionProgress) => {
      const { progress } = latest.current
      commit({
        ...latest.current,
        progress: { ...progress, [id]: change(progress[id] ?? untouchedProgress(id)) },
      })
    }

    const examDate = () => latest.current.studyPlan?.examDate

    return {
      record: (id: string, result: AttemptResult) => {
        const now = new Date()
        const current = latest.current
        commit({
          ...current,
          progress: {
            ...current.progress,
            [id]: recordAttempt(current.progress[id], id, result, now, examDate()),
          },
          activityLog: addActivity(current, now, 1),
        })
      },

      /** 방금 틀린 시도를 자가 정답으로 바꾼다. 시도 전 진도에서 다시 계산해 박스와 횟수를 보존한다. */
      acceptLastAttempt: (id: string, before: QuestionProgress | undefined) =>
        patchProgress(id, (p) => ({
          ...recordAttempt(before, id, 'self-correct', new Date(), examDate()),
          ...metaOf(p),
        })),

      /** 방금 기록한 시도를 없던 일로 하고 시도 전 진도로 되돌린다. */
      restoreProgress: (id: string, before: QuestionProgress | undefined) => {
        const { [id]: p, ...others } = latest.current.progress
        if (!p) return
        const restored = undoAttempt(p, before)
        commit({
          ...latest.current,
          progress: restored ? { ...latest.current.progress, [id]: restored } : others,
          ...(restored === p ? {} : { activityLog: addActivity(latest.current, new Date(p.lastAttemptAt), -1) }),
        })
      },

      toggleBookmark: (id: string) =>
        patchProgress(id, (p) => ({
          ...p,
          bookmarked: !p.bookmarked,
          bookmarkUpdatedAt: new Date().toISOString(),
        })),

      setNote: (id: string, note: string) =>
        patchProgress(id, ({ note: _old, ...p }) => ({
          ...p,
          metaUpdatedAt: new Date().toISOString(),
          ...(note.trim() ? { note: note.trim() } : {}),
        })),

      submitExam: (session: MockSession) => {
        const current = latest.current
        // 다른 탭에서 이미 제출한 시험이면 다시 기록하지 않는다.
        if (current.mockExams.some((m) => m.id === session.id)) return
        const content = loadedTrack(track)
        if (!content) return
        const byId = new Map([...content.questions, ...current.customQuestions].map((q) => [q.id, q]))
        const { record, progress } = gradeSession(
          session,
          byId,
          current.progress,
          new Date(),
          examDate(),
          rules,
        )
        const answered = session.questionIds.filter((id) => isAnswered(session, id)).length
        commit({
          ...current,
          progress,
          mockExams: [...current.mockExams, record],
          activityLog: addActivity(current, new Date(record.completedAt), answered),
        })
      },

      toggleExamOverride: (recordId: string, question: Question) => {
        const current = latest.current
        const before = current.mockExams.find((m) => m.id === recordId)
        if (!before) return
        const after = toggleSelfOverride(before, question.id, question.category, rules)
        if (after === before) return
        const accepted = after.answers.find((a) => a.questionId === question.id)!.isCorrect
        const p = current.progress[question.id]
        // 시험 뒤에 그 문제를 다시 풀었다면 진도는 더 최근 결과를 유지한다.
        const isLatestAttempt = p?.lastAttemptAt === before.completedAt
        commit({
          ...current,
          mockExams: current.mockExams.map((m) => (m === before ? after : m)),
          progress:
            p && isLatestAttempt
              ? {
                  ...current.progress,
                  [question.id]: reviseLastAttempt(
                    p,
                    accepted ? 'self-correct' : 'wrong',
                    examDate(),
                  ),
                }
              : current.progress,
        })
      },

      rateCard: (id: string, status: CardStatus) => {
        const { flashcards } = latest.current
        commit({
          ...latest.current,
          flashcards: {
            ...flashcards,
            [id]: rateFlashcard(flashcards[id], status, new Date(), examDate()),
          },
        })
      },

      setStudyPlan: (studyPlan: StudyPlan) => commit({ ...latest.current, studyPlan }),

      togglePin: (sheetId: string) => {
        const pinned = latest.current.pinnedSheets ?? []
        commit({
          ...latest.current,
          pinnedSheets: pinned.includes(sheetId)
            ? pinned.filter((id) => id !== sheetId)
            : [...pinned, sheetId],
        })
      },

      addQuestion: (draft: CustomQuestionDraft) =>
        commit(
          addCustomQuestion(latest.current, track === DEFAULT_TRACK ? draft : { ...draft, track }).state,
        ),
      updateQuestion: (id: string, draft: CustomQuestionDraft) =>
        commit(updateCustomQuestion(latest.current, id, draft)),
      deleteQuestion: (id: string) => commit(deleteCustomQuestion(latest.current, id)),

      /** 백업에서 가져온 상태로 모든 트랙을 바꾼다. */
      replaceAll: (next: MultiTrackState) => commitMulti({ ...next, activeTrack: track }),
      /** 손상된 원본을 지운다. 저장소에 손상된 데이터가 남지 않도록 되살린 상태를 먼저 저장한다. */
      dismissRecovery: () => {
        commit(latest.current)
        clearRecovery()
        setRecovery(null)
      },
      /** 직접 만든 문제를 남길 때는 기록이 아닌 학습 계획과 고정한 치트시트도 함께 남긴다. */
      reset: (keepCustomQuestions: boolean) => {
        const { customQuestions, studyPlan, pinnedSheets } = latest.current
        if (track === DEFAULT_TRACK) clearLegacyCards()
        commit({
          ...emptyState(),
          ...(keepCustomQuestions ? { customQuestions, studyPlan, pinnedSheets } : {}),
        })
      },
    }
  }, [commitMulti, track])

  // 목록 정보만으로 첫 화면을 그리고, 지문과 해설은 문제를 풀 때 받아 온다.
  const questions = useMemo(
    (): QuestionMeta[] => [...TRACK_META[track], ...state.customQuestions],
    [track, state.customQuestions],
  )
  const byId = useMemo((): ReadonlyMap<string, QuestionMeta> => new Map(questions.map((q) => [q.id, q])), [questions])

  // 트랙을 오가는 사이에 늦게 도착한 결과가 섞이지 않도록 트랙마다 따로 기억한다.
  const [contents, setContents] = useState<Partial<Record<ExamTrackId, TrackContent>>>(() => ({
    [track]: loadedTrack(track),
  }))
  const [failed, setFailed] = useState<Partial<Record<ExamTrackId, boolean>>>({})
  const loadBank = useCallback(() => {
    setFailed((f) => (f[track] ? { ...f, [track]: false } : f))
    loadTrack(track).then(
      (content) => setContents((c) => (c[track] ? c : { ...c, [track]: content })),
      () => setFailed((f) => ({ ...f, [track]: true })),
    )
  }, [track])
  const content = contents[track]
  /** 지문과 해설까지 담은 학습 자료. 아직 받지 못했으면 null */
  const bank = useMemo((): QuestionBank | null => {
    if (!content) return null
    const all = [...content.questions, ...state.customQuestions]
    return { ...content, questions: all, byId: new Map(all.map((q) => [q.id, q])) }
  }, [content, state.customQuestions])

  /** 답안 초안과 진행 중인 시험을 두는 트랙별 저장소 */
  const local = useMemo(() => trackStorage(track), [track])

  return {
    track: TRACKS[track],
    multi,
    state,
    local,
    questions,
    byId,
    bank,
    bankFailed: failed[track] ?? false,
    loadBank,
    saveFailed,
    recovery,
    ...actions,
  }
}

export interface QuestionBank extends TrackContent {
  questions: Question[]
  byId: ReadonlyMap<string, Question>
}

export type ExamStore = ReturnType<typeof useExamStore>
/** 전체 문제를 받은 뒤의 학습 상태. 문제를 풀거나 채점하는 화면이 쓴다. */
export type LoadedStore = Omit<ExamStore, 'questions' | 'byId'> & QuestionBank
