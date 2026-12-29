import { useCallback, useEffect, useRef, useState } from 'react'
import { QUESTIONS } from '../data/questions/index.ts'
import { deadlineOf, type MockSession, parseSession } from '../lib/mock.ts'
import { generateMockExam } from '../lib/srs.ts'

const SESSION_KEY = 'exam-trainer:mock-session'
const KNOWN_IDS = new Set(QUESTIONS.map((q) => q.id))

function load(): MockSession | null {
  try {
    return parseSession(localStorage.getItem(SESSION_KEY), KNOWN_IDS)
  } catch {
    return null
  }
}

/** 응시 중인 모의고사. 다른 탭 화면으로 이동해도 시간이 흐르고, 마감되면 자동 제출한다. */
export function useMockSession(onSubmit: (session: MockSession, expired: boolean) => void) {
  const [session, setSession] = useState<MockSession | null>(load)
  const [saveFailed, setSaveFailed] = useState(false)
  const latest = useRef(session)
  const submitRef = useRef(onSubmit)
  useEffect(() => {
    submitRef.current = onSubmit
  })

  const set = useCallback((next: MockSession | null) => {
    latest.current = next
    setSession(next)
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      else localStorage.removeItem(SESSION_KEY)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [])

  const start = useCallback(
    (limitSec: number | null) =>
      set({
        id: `exam-${crypto.randomUUID()}`,
        startedAt: new Date().toISOString(),
        limitSec,
        questionIds: generateMockExam(QUESTIONS).map((q) => q.id),
        answers: {},
        flags: [],
        current: 0,
      }),
    [set],
  )

  const update = useCallback(
    (change: (s: MockSession) => Partial<MockSession>) => {
      if (latest.current) set({ ...latest.current, ...change(latest.current) })
    },
    [set],
  )

  const submit = useCallback(
    (expired = false) => {
      const current = latest.current
      if (!current) return
      set(null)
      submitRef.current(current, expired)
    },
    [set],
  )

  const discard = useCallback(() => set(null), [set])

  const deadline = session ? deadlineOf(session) : null
  useEffect(() => {
    if (deadline === null) return
    const check = () => {
      if (Date.now() >= deadline) submit(true)
    }
    check()
    // 절전 등으로 타이머가 밀려도 실제 시각과 비교하므로 마감을 놓치지 않는다.
    const timer = setInterval(check, 500)
    return () => clearInterval(timer)
  }, [deadline, submit])

  return { session, saveFailed, start, update, submit, discard }
}

export type MockSessionStore = ReturnType<typeof useMockSession>
