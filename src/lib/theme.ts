export const THEME_KEY = 'exam-trainer:theme'

/** 브라우저 주소창 색. 헤더 배경색(--c-surface)과 같다. */
export const THEME_COLORS = { light: '#ffffff', dark: '#141922' } as const

/** 직접 고른 테마가 있으면 그것을, 없으면 기기 설정을 따른다. index.html의 인라인 스크립트와 같은 규칙이다. */
export const resolveDark = (stored: string | null, systemDark: boolean): boolean =>
  stored === 'dark' || (stored !== 'light' && systemDark)
