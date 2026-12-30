/** 가로로 충분히 밀었을 때만 방향을 돌려준다. 세로 스크롤과 짧은 떨림은 무시한다. */
export function swipeDirection(dx: number, dy: number): 'left' | 'right' | null {
  if (Math.abs(dx) <= 60 || Math.abs(dy) >= 40) return null
  return dx < 0 ? 'left' : 'right'
}

/**
 * 화면 전체 단축키로 처리해도 되는 입력인지 확인한다.
 * 글자를 입력하는 곳, 보조키 조합, 한글 조합 중, 대화상자가 열린 동안에는 처리하지 않는다.
 */
export function isShortcut(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return false
  if (document.querySelector('dialog[open]')) return false
  return !(e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]'))
}
