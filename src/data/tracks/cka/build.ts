import type { CategoryId, CodeLanguage, DocsRef, Flashcard, Question, Subcategory, TraceStep } from '../../../types/exam.ts'

type Docs = [label: string, url: string, keywords: string]

interface BaseRow {
  id: string
  sub: Subcategory
  level: Question['difficulty']
  title: string
  prompt: string
  answers: string[]
  hints: [string, string]
  explanation: string
  docs: Docs
  /** 실습 명령. 클러스터를 만들고 지우는 줄은 build에서 붙인다 */
  lab?: string
  steps?: TraceStep[]
  tags: string[]
}

/** 문항 하나. 유형마다 정해진 채점 방식은 build에서 채운다. */
export type CkaRow = BaseRow &
  (
    | { kind: 'cli'; code?: undefined }
    /** code는 빈칸이 있는 YAML이다 */
    | { kind: 'yaml'; code: string }
    /** code는 진단에 쓰는 출력이나 YAML이다 */
    | { kind: 'short'; code?: { language: CodeLanguage; content: string } }
  )

// 노드와 CoreDNS가 준비되기 전에는 파드 생성이 거부되거나 이름을 찾지 못한다.
const LAB_START = `# 연습용 클러스터를 만들면 kubectl이 이 클러스터를 가리킨다
kind create cluster --name cka-lab --wait 2m
kubectl rollout status deployment/coredns -n kube-system`
const LAB_END = 'kind delete cluster --name cka-lab'

const docsRef = ([label, url, keywords]: Docs): DocsRef => ({ label, url, keywords })

function grading(row: CkaRow): Pick<Question, 'type' | 'matchMode' | 'ordered' | 'code'> {
  if (row.kind === 'cli') return { type: 'cli-command', matchMode: 'cli-equivalent' }
  if (row.kind === 'yaml') {
    return { type: 'yaml-blank', matchMode: 'keyword-all', ordered: true, code: { language: 'yaml', content: row.code } }
  }
  return { type: 'short-answer', matchMode: 'case-insensitive', ...(row.code ? { code: row.code } : {}) }
}

export const buildQuestions = (category: CategoryId, rows: readonly CkaRow[]): Question[] =>
  rows.map((row) => ({
    id: row.id,
    track: 'cka',
    category,
    subcategory: row.sub,
    ...grading(row),
    difficulty: row.level,
    title: row.title,
    prompt: row.prompt,
    answers: row.answers,
    hints: row.hints,
    explanation: row.explanation,
    ...(row.steps ? { traceSteps: row.steps } : {}),
    docsRef: docsRef(row.docs),
    ...(row.lab ? { localLab: `${LAB_START}\n${row.lab}\n${LAB_END}` } : {}),
    tags: row.tags,
    source: 'builtin',
  }))

type CardRow = [id: string, sub: Subcategory, front: string, back: string, tags: string[], mnemonic?: string]

export const buildCards = (category: CategoryId, rows: readonly CardRow[]): Flashcard[] =>
  rows.map(([id, subcategory, front, back, tags, mnemonic]) => ({
    id: `cka-card-${id}`,
    category,
    subcategory,
    front,
    back,
    tags,
    ...(mnemonic ? { mnemonic } : {}),
  }))
