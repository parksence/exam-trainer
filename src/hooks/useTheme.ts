import { useCallback, useEffect, useRef, useState } from 'react'
import { resolveDark, THEME_COLORS, THEME_KEY } from '../lib/theme.ts'

function readStored(): string | null {
  try {
    return localStorage.getItem(THEME_KEY)
  } catch {
    return null
  }
}

/** 초기 클래스는 index.html의 인라인 스크립트가 붙인다. */
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  // 저장이 막힌 브라우저에서도 이번 실행 동안에는 직접 고른 테마를 지킨다.
  const chosen = useRef<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    // 기기 설정과 다른 테마를 골랐을 때도 주소창 색이 화면과 맞도록 두 태그를 함께 바꾼다.
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light)
    }
  }, [dark])

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setDark(resolveDark(chosen.current ?? readStored(), system.matches))
    // 첫 화면을 그리는 사이에 설정이 바뀌었을 수 있으므로 구독하면서 한 번 맞춘다.
    onChange()
    system.addEventListener('change', onChange)
    return () => system.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    const next = !dark
    chosen.current = next ? 'dark' : 'light'
    setDark(next)
    try {
      localStorage.setItem(THEME_KEY, chosen.current)
    } catch {
      // 저장하지 못해도 현재 화면의 테마는 바뀐다.
    }
  }, [dark])

  return { dark, toggle }
}
