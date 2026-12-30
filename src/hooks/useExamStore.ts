import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadedQuestions, loadQuestions } from '../data/questions/loader.ts'
import { QUESTION_META } from '../data/questions/meta.ts'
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
  loadStateWithReport,
  saveState,
  STORAGE_KEY,
  updateCustomQuestion,
} from '../lib/storage.ts'
import type {
  AttemptResult,
  CardStatus,
  Question,
  QuestionMeta,
  QuestionProgress,
  StudyPlan,
} from '../types/exam.ts'

/** 학습 상태의 단일 출처. 모든 변경은 commit을 거쳐 즉시 저장된다. */
export function useExamStore() {
  const [initial] = useState(() => loadStateWithReport())
  const [state, setState] = useState<AppState>(initial.state)
  const [recovery, setRecovery] = useState(initial.report)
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
      if (event.key !== null && event.key !== STORAGE_KEY && event.key !== BACKUP_KEY) return
      const loaded = loadStateWithReport()
      latest.current = loaded.state
      setState(loaded.state)
      setRecovery(loaded.report)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const actions = useMemo(() => {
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
        const builtin = loadedQuestions()
        if (!builtin) return
        const byId = new Map([...builtin, ...current.customQuestions].map((q) => [q.id, q]))
        const { record, progress } = gradeSession(
          session,
          byId,
          current.progress,
          new Date(),
          examDate(),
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
        commit(addCustomQuestion(latest.current, draft).state),
      updateQuestion: (id: string, draft: CustomQuestionDraft) =>
        commit(updateCustomQuestion(latest.current, id, draft)),
      deleteQuestion: (id: string) => commit(deleteCustomQuestion(latest.current, id)),

      replaceAll: (next: AppState) => commit(next),
      /** 손상된 원본을 지운다. 저장소에 손상된 데이터가 남지 않도록 되살린 상태를 먼저 저장한다. */
      dismissRecovery: () => {
        commit(latest.current)
        clearRecovery()
        setRecovery(null)
      },
      /** 직접 만든 문제를 남길 때는 기록이 아닌 학습 계획과 고정한 치트시트도 함께 남긴다. */
      reset: (keepCustomQuestions: boolean) => {
        const { customQuestions, studyPlan, pinnedSheets } = latest.current
        clearLegacyCards()
        commit({
          ...emptyState(),
          ...(keepCustomQuestions ? { customQuestions, studyPlan, pinnedSheets } : {}),
        })
      },
    }
  }, [commit])

  // 목록 정보만으로 첫 화면을 그리고, 지문과 해설은 문제를 풀 때 받아 온다.
  const questions = useMemo(
    (): QuestionMeta[] => [...QUESTION_META, ...state.customQuestions],
    [state.customQuestions],
  )
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions])

  const [builtin, setBuiltin] = useState(loadedQuestions)
  const [bankFailed, setBankFailed] = useState(false)
  const loadBank = useCallback(() => {
    setBankFailed(false)
    loadQuestions().then(setBuiltin, () => setBankFailed(true))
  }, [])
  /** 전체 문제. 아직 받지 못했으면 null */
  const bank = useMemo((): QuestionBank | null => {
    if (!builtin) return null
    const all = [...builtin, ...state.customQuestions]
    return { questions: all, byId: new Map(all.map((q) => [q.id, q])) }
  }, [builtin, state.customQuestions])

  return { state, questions, byId, bank, bankFailed, loadBank, saveFailed, recovery, ...actions }
}

export interface QuestionBank {
  questions: Question[]
  byId: ReadonlyMap<string, Question>
}

export type ExamStore = ReturnType<typeof useExamStore>
/** 전체 문제를 받은 뒤의 학습 상태. 문제를 풀거나 채점하는 화면이 쓴다. */
export type LoadedStore = Omit<ExamStore, 'questions' | 'byId'> & QuestionBank
