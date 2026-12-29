import { useCallback, useState } from 'react'

const THEME_KEY = 'exam-trainer:theme'

/** 초기 클래스는 index.html의 인라인 스크립트가 붙인다. */
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  const toggle = useCallback(() => {
    const next = !document.documentElement.classList.contains('dark')
    document.documentElement.classList.toggle('dark', next)
    setDark(next)
    try {
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
    } catch {
      // 저장하지 못해도 현재 화면의 테마는 바뀐다.
    }
  }, [])

  return { dark, toggle }
}
