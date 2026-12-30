import { CATEGORY_BY_ID } from '../data/categories.ts'
import type { ExamTrackConfig, MockExamRecord, ProgressMap, Question } from '../types/exam.ts'
import { formatDateTime } from './format.ts'

export interface WrongNoteEntry {
  question: Question
  userAnswer?: string
}

/** 오답 목록을 Notion/Obsidian에 바로 붙여 넣을 수 있는 Markdown 문서로 만든다. */
export function buildWrongNotesMarkdown(
  title: string,
  track: ExamTrackConfig,
  entries: readonly WrongNoteEntry[],
): string {
  const lines: string[] = [
    `# ${title}`,
    '',
    `- 시험 트랙: ${track.name}`,
    `- 정리 문항 수: ${entries.length}문항`,
    `- 내보낸 시각: ${formatDateTime(new Date().toISOString())}`,
    '',
    '---',
    '',
  ]

  entries.forEach(({ question, userAnswer }, idx) => {
    const cat = CATEGORY_BY_ID[question.category]?.label ?? question.category
    lines.push(`## ${idx + 1}. ${question.title}`)
    lines.push(`- 영역: ${cat} · 난이도 ${question.difficulty}`)
    lines.push('')
    lines.push(question.prompt)
    lines.push('')
    if (question.code) {
      lines.push(`\`\`\`${question.code.language}`)
      lines.push(question.code.content)
      lines.push('```')
      lines.push('')
    }
    if (userAnswer !== undefined) {
      lines.push(`- 내 답: \`${userAnswer.trim() || '(미응답)'}\``)
    }
    lines.push(`- 정답: \`${question.answers[0] ?? ''}\``)
    lines.push('')
    lines.push(`> ${question.explanation.replace(/\n+/g, '\n> ')}`)
    if (question.docsRef) {
      lines.push('')
      lines.push(`- 공식 문서: [${question.docsRef.label}](${question.docsRef.url})`)
    }
    lines.push('')
  })

  return lines.join('\n')
}

export function wrongEntriesFromRecord(
  record: MockExamRecord,
  byId: ReadonlyMap<string, Question>,
): WrongNoteEntry[] {
  return record.answers
    .filter((a) => !a.isCorrect)
    .flatMap((a) => {
      const q = byId.get(a.questionId)
      return q ? [{ question: q, userAnswer: a.userAnswer }] : []
    })
}

export function wrongEntriesFromProgress(
  questions: readonly Question[],
  progress: ProgressMap,
): WrongNoteEntry[] {
  return questions
    .filter((q) => progress[q.id]?.lastResult === 'wrong')
    .map((question) => ({ question }))
}
