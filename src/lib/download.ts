/** 문자열을 JSON 파일로 내려받는다. */
export function downloadJson(text: string, fileName: string): void {
  downloadText(text, fileName, 'application/json')
}

/** 문자열을 지정한 형식의 파일로 내려받는다. */
export function downloadText(text: string, fileName: string, mime = 'text/markdown; charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
