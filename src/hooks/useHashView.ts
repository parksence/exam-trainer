import { useCallback, useEffect, useState } from 'react'

export const VIEW_IDS = ['dashboard', 'practice', 'mock', 'study', 'manage'] as const
export type ViewId = (typeof VIEW_IDS)[number]

const read = (): ViewId => VIEW_IDS.find((id) => `#${id}` === location.hash) ?? 'dashboard'

/** 현재 화면을 URL 해시에 두어 뒤로 가기와 새로고침이 자연스럽게 동작하게 한다. */
export function useHashView() {
  const [view, setView] = useState<ViewId>(read)

  useEffect(() => {
    const onChange = () => {
      setView(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const go = useCallback((next: ViewId) => {
    if (read() === next) window.scrollTo(0, 0)
    else location.hash = next
  }, [])

  return { view, go }
}
