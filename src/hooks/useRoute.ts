import { useCallback, useEffect, useState } from 'react'
import { parseRoute, type Route, routeHash } from '../lib/route.ts'
import type { ExamTrackId } from '../types/exam.ts'

const same = (a: Route, b: Route) => a.track === b.track && a.view === b.view

/** 현재 트랙과 화면을 URL 해시에 두어 뒤로 가기와 새로고침이 자연스럽게 동작하게 한다. */
export function useRoute(lastTrack: ExamTrackId) {
  // 해시가 없는 첫 주소로 뒤로 가도 처음 열었던 트랙이 나오도록 시작할 때의 값을 계속 쓴다.
  const [fallback] = useState(lastTrack)
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash, fallback))

  useEffect(() => {
    const onChange = () => {
      const next = parseRoute(location.hash, fallback)
      setRoute((current) => (same(current, next) ? current : next))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [fallback])

  const go = useCallback(
    (next: Route) => {
      if (same(parseRoute(location.hash, fallback), next)) window.scrollTo(0, 0)
      else location.hash = routeHash(next)
    },
    [fallback],
  )

  return { route, go }
}
