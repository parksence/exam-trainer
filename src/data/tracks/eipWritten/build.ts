import type { CategoryId, Flashcard, Question, Subcategory } from '../../../types/exam.ts'

type Choice = [text: string, reason: string]

/** 필기 문항 하나. 모두 4지선다라서 같은 값은 build에서 채운다. */
export interface WrittenRow {
  id: string
  sub: Subcategory
  level: Question['difficulty']
  title: string
  prompt: string
  code?: Question['code']
  /** 보기와, 그 보기가 맞거나 틀린 이유 */
  choices: [Choice, Choice, Choice, Choice]
  answer: 1 | 2 | 3 | 4
  hints: [string, string]
  explanation: string
  tags: string[]
}

export const buildQuestions = (category: CategoryId, rows: readonly WrittenRow[]): Question[] =>
  rows.map(({ id, sub, level, title, prompt, code, choices, answer, hints, explanation, tags }) => ({
    id,
    track: 'eip-written',
    category,
    subcategory: sub,
    type: 'multiple-choice',
    difficulty: level,
    title,
    prompt,
    ...(code ? { code } : {}),
    choices: choices.map(([text]) => text),
    choiceExplanations: choices.map(([, reason]) => reason),
    answers: [String(answer)],
    matchMode: 'choice-index',
    hints,
    explanation,
    tags,
    source: 'builtin',
  }))

type CardRow = [id: string, sub: Subcategory, front: string, back: string, tags: string[], mnemonic?: string]

export const buildCards = (category: CategoryId, rows: readonly CardRow[]): Flashcard[] =>
  rows.map(([id, subcategory, front, back, tags, mnemonic]) => ({
    id: `wr-card-${id}`,
    category,
    subcategory,
    front,
    back,
    tags,
    ...(mnemonic ? { mnemonic } : {}),
  }))
