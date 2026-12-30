import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addTimeSpent,
  deadlineOf,
  type MockSession,
  parseSession,
  pruneSession,
} from '../lib/mock.ts'
import type { StorageLike } from '../lib/storage.ts'

export const SESSION_KEY = 'exam-trainer:mock-session'
/** 문항 시간을 저장하는 간격. 매초 저장하지 않되, 창이 갑자기 닫혀도 이만큼만 잃는다. */
const TIME_FLUSH_SEC = 5

export function loadMockSession(storage: StorageLike): MockSession | null {
  try {
    return parseSession(storage.getItem(SESSION_KEY))
  } catch {
    return null
  }
}

/** 응시 중인 모의고사. 다른 탭 화면으로 이동해도 시간이 흐르고, 마감되면 자동 제출한다. */
export function useMockSession(
  storage: StorageLike,
  questions: ReadonlyMap<string, unknown>,
  /** 채점할 문제를 받았는지 여부. 받기 전에 시간이 끝났으면 받은 뒤에 제출한다 */
  ready: boolean,
  onSubmit: (session: MockSession, expired: boolean) => void,
) {
  const [stored, setSession] = useState<MockSession | null>(() => loadMockSession(storage))
  const [saveFailed, setSaveFailed] = useState(false)
  const latest = useRef(stored)
  /** 아직 세션에 더하지 않은 문항 시간(초) */
  const pending = useRef<{ id: string; seconds: number } | null>(null)
  const submitRef = useRef(onSubmit)
  useEffect(() => {
    submitRef.current = onSubmit
  })

  const set = useCallback((next: MockSession | null) => {
    latest.current = next
    setSession(next)
    try {
      if (next) storage.setItem(SESSION_KEY, JSON.stringify(next))
      else storage.removeItem(SESSION_KEY)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [storage])

  /** 모아 둔 문항 시간을 더한 최신 세션. */
  const settle = useCallback((): MockSession | null => {
    const waiting = pending.current
    pending.current = null
    return latest.current && waiting
      ? addTimeSpent(latest.current, waiting.id, waiting.seconds)
      : latest.current
  }, [])

  // 응시하는 동안 직접 만든 문제를 지웠으면 시험에서도 뺀다.
  const session = useMemo(() => stored && pruneSession(stored, questions), [stored, questions])
  useEffect(() => {
    // 렌더링 뒤에 입력한 답을 덮지 않도록 화면의 값이 아니라 최신 세션을 고친다.
    if (session !== stored && latest.current) set(pruneSession(latest.current, questions))
  }, [session, stored, questions, set])

  const start = useCallback(
    (limitSec: number | null, questionIds: readonly string[], setId?: string) => {
      pending.current = null
      set({
        id: `exam-${crypto.randomUUID()}`,
        startedAt: new Date().toISOString(),
        limitSec,
        questionIds: [...questionIds],
        answers: {},
        flags: [],
        current: 0,
        ...(setId === undefined ? {} : { setId }),
      })
    },
    [set],
  )

  const update = useCallback(
    (change: (s: MockSession) => Partial<MockSession>) => {
      const current = settle()
      if (current) set({ ...current, ...change(current) })
    },
    [set, settle],
  )

  /** 문항을 보고 있던 시간을 더한다. */
  const addTime = useCallback(
    (id: string, seconds: number) => {
      if (!latest.current || seconds <= 0) return
      if (pending.current && pending.current.id !== id) set(settle())
      pending.current = { id, seconds: (pending.current?.seconds ?? 0) + seconds }
      if (pending.current.seconds >= TIME_FLUSH_SEC) set(settle())
    },
    [set, settle],
  )

  const submit = useCallback(
    (expired = false) => {
      const current = settle()
      if (!current) return
      set(null)
      submitRef.current(current, expired)
    },
    [set, settle],
  )

  const discard = useCallback(() => {
    pending.current = null
    set(null)
  }, [set])

  const deadline = session ? deadlineOf(session) : null
  useEffect(() => {
    if (deadline === null || !ready) return
    const check = () => {
      if (Date.now() >= deadline) submit(true)
    }
    check()
    // 절전 등으로 타이머가 밀려도 실제 시각과 비교하므로 마감을 놓치지 않는다.
    const timer = setInterval(check, 500)
    return () => clearInterval(timer)
  }, [deadline, ready, submit])

  return { session, saveFailed, start, update, addTime, submit, discard }
}

export type MockSessionStore = ReturnType<typeof useMockSession>
