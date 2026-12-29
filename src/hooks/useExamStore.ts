import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QUESTIONS } from '../data/questions/index.ts'
import { gradeSession, type MockSession, reviseLastAttempt, toggleSelfOverride } from '../lib/mock.ts'
import { recordAttempt } from '../lib/srs.ts'
import {
  addCustomQuestion,
  type AppState,
  type CustomQuestionDraft,
  deleteCustomQuestion,
  emptyState,
  loadState,
  saveState,
  STORAGE_KEY,
  updateCustomQuestion,
} from '../lib/storage.ts'
import type { AttemptResult, Question, QuestionProgress } from '../types/exam.ts'

/** 풀기 전에 북마크만 한 문제의 진도. 병합할 때 실제 풀이 기록에 밀리도록 가장 오래된 시각을 쓴다. */
const untouched = (questionId: string): QuestionProgress => ({
  questionId,
  attempts: 0,
  correctCount: 0,
  streak: 0,
  box: 0,
  nextReviewAt: new Date(0).toISOString(),
  lastAttemptAt: new Date(0).toISOString(),
  lastResult: 'wrong',
  bookmarked: false,
})

/** 학습 상태의 단일 출처. 모든 변경은 commit을 거쳐 즉시 저장된다. */
export function useExamStore() {
  const [state, setState] = useState<AppState>(() => loadState())
  const [saveFailed, setSaveFailed] = useState(false)
  const latest = useRef(state)

  const commit = useCallback((next: AppState) => {
    latest.current = next
    setState(next)
    setSaveFailed(!saveState(next))
  }, [])

  // 다른 탭에서 저장한 내용을 받아 온다. 서로 덮어쓰지 않도록 여기에서는 저장하지 않는다.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY) return
      latest.current = loadState()
      setState(latest.current)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const actions = useMemo(() => {
    const patchProgress = (id: string, change: (p: QuestionProgress) => QuestionProgress) => {
      const { progress } = latest.current
      commit({
        ...latest.current,
        progress: { ...progress, [id]: change(progress[id] ?? untouched(id)) },
      })
    }

    return {
      record: (id: string, result: AttemptResult) =>
        patchProgress(id, (p) => recordAttempt(p, id, result)),

      /** 방금 틀린 시도를 자가 정답으로 바꾼다. 시도 전 진도에서 다시 계산해 박스와 횟수를 보존한다. */
      acceptLastAttempt: (id: string, before: QuestionProgress | undefined) =>
        patchProgress(id, (p) => ({
          ...recordAttempt(before, id, 'self-correct'),
          bookmarked: p.bookmarked,
          ...(p.note === undefined ? {} : { note: p.note }),
        })),

      toggleBookmark: (id: string) =>
        patchProgress(id, (p) => ({ ...p, bookmarked: !p.bookmarked })),

      setNote: (id: string, note: string) =>
        patchProgress(id, ({ note: _old, ...p }) => (note.trim() ? { ...p, note: note.trim() } : p)),

      submitExam: (session: MockSession) => {
        const current = latest.current
        // 다른 탭에서 이미 제출한 시험이면 다시 기록하지 않는다.
        if (current.mockExams.some((m) => m.id === session.id)) return
        const byId = new Map(QUESTIONS.map((q) => [q.id, q]))
        const { record, progress } = gradeSession(session, byId, current.progress)
        commit({ ...current, progress, mockExams: [...current.mockExams, record] })
      },

      toggleExamOverride: (recordId: string, question: Question) => {
        const current = latest.current
        const before = current.mockExams.find((m) => m.id === recordId)
        if (!before) return
        const after = toggleSelfOverride(before, question.id, question.category)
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
                  [question.id]: reviseLastAttempt(p, accepted ? 'self-correct' : 'wrong'),
                }
              : current.progress,
        })
      },

      addQuestion: (draft: CustomQuestionDraft) =>
        commit(addCustomQuestion(latest.current, draft).state),
      updateQuestion: (id: string, draft: CustomQuestionDraft) =>
        commit(updateCustomQuestion(latest.current, id, draft)),
      deleteQuestion: (id: string) => commit(deleteCustomQuestion(latest.current, id)),

      replaceAll: (next: AppState) => commit(next),
      reset: (keepCustomQuestions: boolean) =>
        commit({
          ...emptyState(),
          customQuestions: keepCustomQuestions ? latest.current.customQuestions : [],
        }),
    }
  }, [commit])

  const questions = useMemo(() => [...QUESTIONS, ...state.customQuestions], [state.customQuestions])
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions])

  return { state, questions, byId, saveFailed, ...actions }
}

export type ExamStore = ReturnType<typeof useExamStore>
