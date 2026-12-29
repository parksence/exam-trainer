export type PromptBlock =
  | { type: 'paragraph'; lines: string[] }
  | { type: 'list'; ordered: boolean; start: number; items: string[][] }
  | { type: 'table'; caption?: string; headers: string[]; rows: string[][] }

const isRow = (line: string | undefined): line is string => /^\s*\|.*\|\s*$/.test(line ?? '')
const isDivider = (line: string | undefined): boolean =>
  /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(line ?? '')
const ITEM = /^\s{0,3}(?:[-•]|(\d+)[.)])\s+(.*)$/

function cells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll('\\|', '|'))
}

/** 지문의 파이프 표, 목록, 문단을 블록으로 나눈다. 표 바로 위의 [이름]은 표 제목이 된다. */
export function parsePrompt(text: string): PromptBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: PromptBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]!
    if (line.trim() === '') {
      i++
      continue
    }

    const caption = /^\s*\[([^\]]+)\]\s*$/.exec(line)?.[1]
    const head = caption === undefined ? i : i + 1
    const header = lines[head]
    if (isRow(header) && isDivider(lines[head + 1])) {
      const headers = cells(header)
      const rows: string[][] = []
      for (i = head + 2; isRow(lines[i]); i++) {
        const row = cells(lines[i]!)
        rows.push(headers.map((_, c) => row[c] ?? ''))
      }
      blocks.push({ type: 'table', headers, rows, ...(caption === undefined ? {} : { caption }) })
      continue
    }

    const first = ITEM.exec(line)
    if (first) {
      const ordered = first[1] !== undefined
      const items: string[][] = []
      while (i < lines.length) {
        const current = lines[i]!
        const item = ITEM.exec(current)
        if (item && (item[1] !== undefined) === ordered) items.push([item[2]!])
        else if (!item && /^\s{2,}\S/.test(current)) items.at(-1)!.push(current.trim())
        else break
        i++
      }
      blocks.push({ type: 'list', ordered, start: Number(first[1] ?? 1), items })
      continue
    }

    const paragraph = [line.trim()]
    for (i++; i < lines.length; i++) {
      const next = lines[i]!
      if (next.trim() === '' || ITEM.test(next)) break
      if (isRow(next) && isDivider(lines[i + 1])) break
      if (/^\s*\[[^\]]+\]\s*$/.test(next) && isRow(lines[i + 1])) break
      paragraph.push(next.trim())
    }
    blocks.push({ type: 'paragraph', lines: paragraph })
  }
  return blocks
}

export type InlineToken = { type: 'text' | 'strong' | 'code'; text: string }

/** 직접 만든 문제에 섞여 들어온 굵게와 인라인 코드 표기를 기호 없이 보여 주기 위한 분리. */
export function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  let last = 0
  for (const match of text.matchAll(/\*\*(?=\S)([^*]+?)(?<=\S)\*\*|`([^`]+)`/g)) {
    if (match.index > last) tokens.push({ type: 'text', text: text.slice(last, match.index) })
    tokens.push(
      match[1] !== undefined
        ? { type: 'strong', text: match[1] }
        : { type: 'code', text: match[2]! },
    )
    last = match.index + match[0].length
  }
  if (last < text.length) tokens.push({ type: 'text', text: text.slice(last) })
  return tokens
}
