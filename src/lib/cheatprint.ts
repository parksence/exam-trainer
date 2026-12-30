import type { Cheatsheet, ProgressMap, QuestionMeta } from '../types/exam.ts'

export interface PrintNote {
  id: string
  title: string
  note: string
}

const MAX_NOTES = 16
const MAX_NOTE_LENGTH = 120

/** 고정한 치트시트가 있으면 그것만, 없으면 지금 화면에 보이는 것을 인쇄한다. */
export function sheetsToPrint(
  all: readonly Cheatsheet[],
  shown: readonly Cheatsheet[],
  pinned: readonly string[],
): readonly Cheatsheet[] {
  const chosen = all.filter((s) => pinned.includes(s.id))
  return chosen.length > 0 ? chosen : shown
}

/** 인쇄할 메모. 마지막에 틀린 문제를 앞에 두고, 그 안에서는 최근에 쓴 메모부터 고른다. */
export function notesToPrint(
  questions: readonly QuestionMeta[],
  progress: ProgressMap,
): { notes: PrintNote[]; omitted: number } {
  const found = questions
    .flatMap((q) => {
      const p = progress[q.id]
      if (!p?.note) return []
      const text = p.note.replace(/\s+/g, ' ')
      return [
        {
          id: q.id,
          title: q.title,
          note: text.length > MAX_NOTE_LENGTH ? `${text.slice(0, MAX_NOTE_LENGTH)}…` : text,
          wrong: p.attempts > 0 && p.lastResult === 'wrong',
          at: Date.parse(p.metaUpdatedAt ?? p.lastAttemptAt),
        },
      ]
    })
    .sort((a, b) => Number(b.wrong) - Number(a.wrong) || b.at - a.at)
  return {
    notes: found.slice(0, MAX_NOTES).map(({ id, title, note }) => ({ id, title, note })),
    omitted: Math.max(0, found.length - MAX_NOTES),
  }
}
