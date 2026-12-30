import { Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { crossedAlert, deadlineOf, type MockSession } from '../lib/mock.ts'

const VISIBLE_MS = 10_000

/** 남은 시간이 10분과 5분이 될 때 한 번씩 알린다. 시험 중 다른 화면을 보고 있어도 알 수 있게 앱 전체에 둔다. */
export function ExamTimeAlert({ session }: { session: MockSession }) {
  const [minutes, setMinutes] = useState<number>()
  const deadline = deadlineOf(session)

  useEffect(() => {
    if (deadline === null) return
    const secondsLeft = () => (deadline - Date.now()) / 1000
    let previous = secondsLeft()
    let hide: ReturnType<typeof setTimeout> | undefined
    const timer = setInterval(() => {
      const left = secondsLeft()
      const limit = crossedAlert(previous, left)
      previous = left
      if (limit === undefined) return
      setMinutes(limit / 60)
      clearTimeout(hide)
      hide = setTimeout(() => setMinutes(undefined), VISIBLE_MS)
    }, 1000)
    return () => {
      clearInterval(timer)
      clearTimeout(hide)
    }
  }, [deadline])

  return (
    <div
      aria-live="assertive"
      className="pointer-events-none fixed inset-x-0 top-32 z-30 flex justify-center px-3"
    >
      {minutes !== undefined && (
        <p className="flex items-center gap-2 rounded-full border border-warn-fill/40 bg-warn-soft px-4 py-2.5 text-sm font-bold text-warn shadow-pop">
          <Timer size={18} aria-hidden />
          시험 종료까지 {minutes}분 남았습니다
        </p>
      )}
    </div>
  )
}
