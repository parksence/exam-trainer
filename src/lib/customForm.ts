import type {
  CategoryId,
  CodeLanguage,
  MatchMode,
  Question,
  QuestionType,
  Subcategory,
} from '../types/exam.ts'
import { gradeAnswer } from './grading.ts'
import { type CustomQuestionDraft, validateQuestion } from './storage.ts'

export interface TraceRow {
  line: string
  title: string
  state: string
  note: string
  /** 이름=값을 세미콜론으로 구분한다. 값에 쉼표가 들어갈 수 있다 */
  vars: string
}

export interface QuestionForm {
  category: CategoryId
  subcategory: Subcategory
  type: QuestionType
  difficulty: 1 | 2 | 3
  title: string
  prompt: string
  codeLanguage: CodeLanguage | ''
  codeContent: string
  /** 코드 빈칸 문제에서 보여 줄 실행 결과 */
  expectedOutput: string
  answer: string
  extraAnswers: string
  /** 약술형의 필수 키워드를 화면에 보여 줄 이름 */
  rubricLabels: string
  matchMode: MatchMode
  ordered: boolean
  hint1: string
  hint2: string
  explanation: string
  trace: TraceRow[]
  tags: string
}

export const EMPTY_FORM: QuestionForm = {
  category: 'programming',
  subcategory: 'c',
  type: 'short-answer',
  difficulty: 2,
  title: '',
  prompt: '',
  codeLanguage: '',
  codeContent: '',
  expectedOutput: '',
  answer: '',
  extraAnswers: '',
  rubricLabels: '',
  matchMode: 'normalized-text',
  ordered: false,
  hint1: '',
  hint2: '',
  explanation: '',
  trace: [],
  tags: '',
}

const formatVars = (vars: Record<string, string> | undefined): string =>
  Object.entries(vars ?? {})
    .map(([name, value]) => `${name} = ${value}`)
    .join('; ')

/** 이름이나 값이 빠진 항목도 그대로 넘겨 저장 전 검사에서 걸리게 한다. */
const parseVars = (text: string): Record<string, string> =>
  Object.fromEntries(
    text
      .split(';')
      .filter((part) => part.trim() !== '')
      .map((part) => {
        const at = part.indexOf('=')
        return at < 0 ? [part.trim(), ''] : [part.slice(0, at).trim(), part.slice(at + 1).trim()]
      }),
  )

const splitCommas = (text: string): string[] =>
  text
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)

/** 여러 줄 정답은 줄바꿈이 답의 일부이므로 --- 줄로 구분한다. */
const separatorOf = (mode: MatchMode) => (mode === 'exact-multiline' ? '\n---\n' : '\n')

export function toForm(q: Question): QuestionForm {
  return {
    category: q.category,
    subcategory: q.subcategory,
    type: q.type,
    difficulty: q.difficulty,
    title: q.title,
    prompt: q.prompt,
    codeLanguage: q.code?.language ?? '',
    codeContent: q.code?.content ?? '',
    expectedOutput: q.expectedOutput ?? '',
    answer: q.answers[0] ?? '',
    extraAnswers: q.answers.slice(1).join(separatorOf(q.matchMode)),
    rubricLabels: (q.rubricKeywords ?? []).join(', '),
    matchMode: q.matchMode,
    ordered: q.ordered ?? false,
    hint1: q.hints[0],
    hint2: q.hints[1],
    explanation: q.explanation,
    trace: (q.traceSteps ?? []).map((s) => ({
      line: s.line === undefined ? '' : String(s.line),
      title: s.title,
      state: s.state,
      note: s.note ?? '',
      vars: formatVars(s.vars),
    })),
    tags: q.tags.join(', '),
  }
}

export function toDraft(form: QuestionForm): CustomQuestionDraft {
  const extras = form.extraAnswers
    .replace(/\r\n?/g, '\n')
    .split(form.matchMode === 'exact-multiline' ? /\n\s*---\s*\n/ : '\n')
    .filter((a) => a.trim() !== '')
  return {
    category: form.category,
    subcategory: form.subcategory,
    type: form.type,
    difficulty: form.difficulty,
    title: form.title.trim(),
    prompt: form.prompt.trim(),
    // 수정할 때 지운 값이 남지 않도록 선택 항목도 undefined로 명시한다.
    code: form.codeLanguage
      ? { language: form.codeLanguage, content: form.codeContent.replace(/\s+$/, '') }
      : undefined,
    expectedOutput:
      form.type === 'code-blank' && form.expectedOutput.trim() !== ''
        ? form.expectedOutput.replace(/\s+$/, '')
        : undefined,
    answers: [form.answer, ...extras],
    rubricKeywords:
      form.type === 'essay' && splitCommas(form.rubricLabels).length > 0
        ? splitCommas(form.rubricLabels)
        : undefined,
    matchMode: form.matchMode,
    ordered: form.matchMode === 'keyword-all' && form.ordered ? true : undefined,
    hints: [form.hint1.trim(), form.hint2.trim()],
    explanation: form.explanation.trim(),
    traceSteps:
      form.trace.length === 0
        ? undefined
        : form.trace.map((row) => ({
            ...(row.line.trim() === '' ? {} : { line: Number(row.line) }),
            title: row.title.trim(),
            state: row.state.trim(),
            ...(row.note.trim() === '' ? {} : { note: row.note.trim() }),
            ...(row.vars.trim() === '' ? {} : { vars: parseVars(row.vars) }),
          })),
    tags: splitCommas(form.tags),
  }
}

const FIELD_NAMES: Record<string, string> = {
  title: '제목',
  prompt: '지문',
  explanation: '해설',
  answers: '정답',
  hints: '힌트',
  'code-trace': '코드 실행 결과 유형의',
  code: '코드',
  subcategory: '세부 과목',
  category: '영역',
}

function humanize(message: string): string {
  if (message.startsWith('code-blank 문제의 code')) return '코드에 ( ㉠ ), ( ㉡ )처럼 빈칸을 표시하세요'
  if (message.startsWith('code-blank 문제의 정답')) return '대표 정답과 추가 허용 정답은 빈칸 수만큼 쉼표로 구분해 쓰세요'
  const vars = /^traceSteps\[(\d+)\]\.vars/.exec(message)
  if (vars) return `트레이스 ${Number(vars[1]) + 1}단계: 변수 값은 i = 1; sum = 3 형식으로 쓰세요`
  const step = /^traceSteps\[(\d+)\]/.exec(message)
  if (step) {
    return `트레이스 ${Number(step[1]) + 1}단계: 제목과 상태를 입력하고, 줄 번호는 비우거나 코드 범위 안의 값으로 쓰세요`
  }
  if (message.startsWith('title')) return '제목을 입력하세요'
  if (message.startsWith('prompt')) return '지문을 입력하세요'
  if (message.startsWith('explanation')) return '해설을 입력하세요'
  if (message.startsWith('answers')) return '대표 정답을 입력하세요'
  if (message.startsWith('hints')) return '힌트 1과 힌트 2를 모두 입력하세요'
  if (message.startsWith('code 형식')) return '코드 내용을 입력하거나 코드 언어를 없음으로 바꾸세요'
  return message.replace(/code-trace|subcategory|category|code/g, (w) => FIELD_NAMES[w] ?? w)
}

/** 저장 전에 보여 줄 오류 목록. 빈 배열이면 저장할 수 있다. */
export function validateDraft(draft: CustomQuestionDraft): string[] {
  const errors = validateQuestion({ ...draft, id: 'draft', source: 'custom' }).map(humanize)
  if (errors.length > 0) return errors
  if (draft.matchMode === 'keyword-all' && draft.answers[0]!.includes('|')) {
    return ['대표 정답에는 | 를 쓸 수 없습니다. 동의어는 추가 허용 정답에 적으세요']
  }
  if (!gradeAnswer(draft.answers[0]!, draft).isCorrect) {
    return ['대표 정답을 그대로 입력해도 오답으로 채점됩니다. 정답이나 채점 방식을 확인하세요']
  }
  return []
}
