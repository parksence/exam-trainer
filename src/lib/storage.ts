import type {
  CategoryId,
  MockExamRecord,
  ProgressMap,
  Question,
  QuestionProgress,
  Subcategory,
} from '../types/exam.ts'

export const STORAGE_KEY = 'exam-trainer:state'
export const BACKUP_KEY = 'exam-trainer:corrupt-backup'
export const EXPORT_APP_ID = 'exam-trainer'
export const SCHEMA_VERSION = 1

export interface AppState {
  progress: ProgressMap
  customQuestions: Question[]
  mockExams: MockExamRecord[]
}

export interface ExportFile extends AppState {
  app: typeof EXPORT_APP_ID
  version: number
  exportedAt: string
}

export type ParseResult = { ok: true; state: AppState } | { ok: false; errors: string[] }

/** localStorage 중 실제로 쓰는 부분. 테스트에서 대체할 수 있다. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const emptyState = (): AppState => ({ progress: {}, customQuestions: [], mockExams: [] })

export const SUBCATEGORIES_BY_CATEGORY: Record<CategoryId, readonly Subcategory[]> = {
  programming: ['c', 'java', 'python'],
  'sql-db': ['sql', 'db-theory'],
  'network-security': ['network', 'security'],
  'sw-engineering': ['design-pattern', 'testing', 'os-algo', 'sw-design'],
}
const CATEGORY_IDS = Object.keys(SUBCATEGORIES_BY_CATEGORY) as CategoryId[]
const TYPES = ['code-trace', 'sql-output', 'calculation', 'short-answer']
const MATCH_MODES = ['exact-multiline', 'case-insensitive', 'normalized-text', 'keyword-all']
const LANGUAGES = ['c', 'java', 'python', 'sql']
const RESULTS = ['correct', 'wrong', 'self-correct']
const ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/i

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0
const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))
const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v)
const isOneOf = (v: unknown, list: readonly string[]): boolean =>
  typeof v === 'string' && list.includes(v)

/** 문제 하나의 스키마 오류 목록. 빈 배열이면 유효하다. */
export function validateQuestion(value: unknown): string[] {
  if (!isObj(value)) return ['문제가 객체가 아닙니다']
  const q = value
  const errors: string[] = []
  const check = (ok: boolean, message: string) => {
    if (!ok) errors.push(message)
  }

  check(isId(q.id), 'id 형식이 올바르지 않습니다')
  const categoryOk = isOneOf(q.category, CATEGORY_IDS)
  check(categoryOk, 'category 값이 올바르지 않습니다')
  if (categoryOk) {
    check(
      isOneOf(q.subcategory, SUBCATEGORIES_BY_CATEGORY[q.category as CategoryId]),
      'subcategory가 category에 속하지 않습니다',
    )
  }
  check(isOneOf(q.type, TYPES), 'type 값이 올바르지 않습니다')
  check(q.difficulty === 1 || q.difficulty === 2 || q.difficulty === 3, 'difficulty는 1~3이어야 합니다')
  check(isText(q.title), 'title이 비어 있습니다')
  check(isText(q.prompt), 'prompt가 비어 있습니다')
  check(isText(q.explanation), 'explanation이 비어 있습니다')
  check(
    Array.isArray(q.answers) && q.answers.length > 0 && q.answers.every(isText),
    'answers에는 비어 있지 않은 정답이 1개 이상 필요합니다',
  )
  check(isOneOf(q.matchMode, MATCH_MODES), 'matchMode 값이 올바르지 않습니다')
  check(q.ordered === undefined || typeof q.ordered === 'boolean', 'ordered는 boolean이어야 합니다')
  check(
    Array.isArray(q.hints) && q.hints.length === 2 && q.hints.every(isText),
    'hints는 비어 있지 않은 문자열 2개여야 합니다',
  )
  check(Array.isArray(q.tags) && q.tags.every(isText), 'tags는 문자열 배열이어야 합니다')
  check(q.source === 'builtin' || q.source === 'custom', 'source 값이 올바르지 않습니다')
  check(q.createdAt === undefined || isDate(q.createdAt), 'createdAt은 ISO 날짜여야 합니다')

  let lineCount: number | undefined
  if (q.code !== undefined) {
    if (isObj(q.code) && isOneOf(q.code.language, LANGUAGES) && isText(q.code.content)) {
      lineCount = q.code.content.split('\n').length
    } else {
      errors.push('code 형식이 올바르지 않습니다')
    }
  }
  if (q.type === 'code-trace') check(q.code !== undefined, 'code-trace 문제에는 code가 필요합니다')

  if (q.traceSteps !== undefined) {
    if (!Array.isArray(q.traceSteps)) {
      errors.push('traceSteps는 배열이어야 합니다')
    } else {
      q.traceSteps.forEach((step: unknown, i) => {
        const valid =
          isObj(step) &&
          isText(step.title) &&
          isText(step.state) &&
          (step.note === undefined || typeof step.note === 'string') &&
          (step.line === undefined ||
            (isCount(step.line) &&
              step.line >= 1 &&
              lineCount !== undefined &&
              step.line <= lineCount))
        check(valid, `traceSteps[${i}] 형식이나 줄 번호가 올바르지 않습니다`)
      })
    }
  }
  return errors
}

function validateProgress(key: string, value: unknown): string[] {
  if (!isObj(value)) return ['진도가 객체가 아닙니다']
  const p = value
  const errors: string[] = []
  if (!isId(key) || p.questionId !== key) errors.push('questionId가 키와 다릅니다')
  if (!isCount(p.attempts) || !isCount(p.correctCount) || !isCount(p.streak)) {
    errors.push('attempts, correctCount, streak는 0 이상의 정수여야 합니다')
  } else if (p.correctCount > p.attempts || p.streak > p.correctCount) {
    errors.push('정답 수나 연속 정답 수가 시도 횟수와 맞지 않습니다')
  }
  if (!isCount(p.box) || p.box > 5) errors.push('box는 0~5여야 합니다')
  if (!isDate(p.nextReviewAt) || !isDate(p.lastAttemptAt)) errors.push('날짜 형식이 올바르지 않습니다')
  if (!isOneOf(p.lastResult, RESULTS)) errors.push('lastResult 값이 올바르지 않습니다')
  if (typeof p.bookmarked !== 'boolean') errors.push('bookmarked는 boolean이어야 합니다')
  if (p.note !== undefined && typeof p.note !== 'string') errors.push('note는 문자열이어야 합니다')
  return errors
}

function validateMockExam(value: unknown): string[] {
  if (!isObj(value)) return ['모의고사 기록이 객체가 아닙니다']
  const m = value
  const errors: string[] = []
  if (!isText(m.id)) errors.push('id가 비어 있습니다')
  if (!isDate(m.startedAt) || !isDate(m.completedAt)) errors.push('날짜 형식이 올바르지 않습니다')
  if (!isCount(m.durationSec)) errors.push('durationSec는 0 이상의 정수여야 합니다')
  if (typeof m.score !== 'number' || !(m.score >= 0 && m.score <= 100)) {
    errors.push('score는 0~100이어야 합니다')
  }
  if (typeof m.passed !== 'boolean') errors.push('passed는 boolean이어야 합니다')
  const scores = m.categoryScores
  const scoresOk =
    isObj(scores) &&
    CATEGORY_IDS.every((id) => {
      const s = scores[id]
      return isObj(s) && isCount(s.correct) && isCount(s.total) && s.correct <= s.total
    })
  if (!scoresOk) errors.push('categoryScores 형식이 올바르지 않습니다')
  const answersOk =
    Array.isArray(m.answers) &&
    m.answers.every(
      (a: unknown) =>
        isObj(a) &&
        isId(a.questionId) &&
        typeof a.userAnswer === 'string' &&
        typeof a.isCorrect === 'boolean' &&
        (a.selfOverridden === undefined || typeof a.selfOverridden === 'boolean'),
    )
  if (!answersOk) errors.push('answers 형식이 올바르지 않습니다')
  return errors
}

/** 내보낸 JSON 문자열을 검증한다. 하나라도 잘못되면 아무것도 가져오지 않는다. */
export function parseExport(json: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, errors: ['JSON 형식이 아닙니다'] }
  }
  if (!isObj(data) || data.app !== EXPORT_APP_ID) {
    return { ok: false, errors: ['이 앱에서 내보낸 파일이 아닙니다'] }
  }
  // 스키마가 바뀌면 여기에서 이전 버전을 현재 형식으로 변환한다.
  if (data.version !== SCHEMA_VERSION) {
    return { ok: false, errors: [`지원하지 않는 버전입니다: ${String(data.version)}`] }
  }

  const { progress, customQuestions, mockExams } = data
  const errors: string[] = []
  if (!isObj(progress)) errors.push('progress가 객체가 아닙니다')
  if (!Array.isArray(customQuestions)) errors.push('customQuestions가 배열이 아닙니다')
  if (!Array.isArray(mockExams)) errors.push('mockExams가 배열이 아닙니다')
  if (!isObj(progress) || !Array.isArray(customQuestions) || !Array.isArray(mockExams)) {
    return { ok: false, errors }
  }

  for (const [key, value] of Object.entries(progress)) {
    errors.push(...validateProgress(key, value).map((e) => `progress.${key}: ${e}`))
  }
  const ids = new Set<unknown>()
  customQuestions.forEach((q: unknown, i) => {
    const found = validateQuestion(q)
    if (isObj(q)) {
      if (q.source !== 'custom') found.push('source가 custom이 아닙니다')
      if (ids.has(q.id)) found.push('id가 중복됩니다')
      ids.add(q.id)
    }
    errors.push(...found.map((e) => `customQuestions[${i}]: ${e}`))
  })
  mockExams.forEach((m: unknown, i) => {
    errors.push(...validateMockExam(m).map((e) => `mockExams[${i}]: ${e}`))
  })
  if (errors.length > 0) return { ok: false, errors }

  return {
    ok: true,
    state: {
      progress: progress as ProgressMap,
      customQuestions: customQuestions as Question[],
      mockExams: mockExams as MockExamRecord[],
    },
  }
}

export function serializeState(state: AppState, now: Date = new Date()): string {
  const file: ExportFile = {
    app: EXPORT_APP_ID,
    version: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    progress: state.progress,
    customQuestions: state.customQuestions,
    mockExams: state.mockExams,
  }
  return JSON.stringify(file, null, 2)
}

/** 저장된 상태를 읽는다. 손상된 데이터는 백업 키로 옮겨 두고 빈 상태를 반환한다. */
export function loadState(storage: StorageLike = localStorage): AppState {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return emptyState()
    const parsed = parseExport(raw)
    if (parsed.ok) return parsed.state
    storage.setItem(BACKUP_KEY, raw)
  } catch {
    // 저장소 접근이 막힌 환경에서는 메모리 상태로만 동작한다.
  }
  return emptyState()
}

/** 저장에 성공하면 true. 용량 초과나 접근 차단이면 false. */
export function saveState(state: AppState, storage: StorageLike = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, serializeState(state))
    return true
  } catch {
    return false
  }
}

/**
 * 가져온 상태를 현재 상태에 합친다.
 * 진도는 더 최근에 푼 쪽을, 커스텀 문제와 모의고사는 id가 같으면 가져온 쪽을 쓴다.
 */
export function mergeStates(current: AppState, incoming: AppState): AppState {
  const progress: ProgressMap = { ...current.progress }
  for (const [id, next] of Object.entries(incoming.progress)) {
    const existing: QuestionProgress | undefined = progress[id]
    if (!existing || Date.parse(next.lastAttemptAt) > Date.parse(existing.lastAttemptAt)) {
      progress[id] = next
    }
  }
  const mergeById = <T extends { id: string }>(a: T[], b: T[]): T[] => [
    ...new Map([...a, ...b].map((item) => [item.id, item])).values(),
  ]
  return {
    progress,
    customQuestions: mergeById(current.customQuestions, incoming.customQuestions),
    mockExams: mergeById(current.mockExams, incoming.mockExams).sort(
      (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt),
    ),
  }
}

export type CustomQuestionDraft = Omit<Question, 'id' | 'source' | 'createdAt'>

function assertValid(question: Question): void {
  const errors = validateQuestion(question)
  if (errors.length > 0) throw new Error(errors.join('\n'))
}

export function addCustomQuestion(
  state: AppState,
  draft: CustomQuestionDraft,
  now: Date = new Date(),
): { state: AppState; question: Question } {
  const question: Question = {
    ...draft,
    id: `custom-${crypto.randomUUID()}`,
    source: 'custom',
    createdAt: now.toISOString(),
  }
  assertValid(question)
  return { state: { ...state, customQuestions: [...state.customQuestions, question] }, question }
}

export function updateCustomQuestion(
  state: AppState,
  id: string,
  patch: Partial<CustomQuestionDraft>,
): AppState {
  const existing = state.customQuestions.find((q) => q.id === id)
  if (!existing) throw new Error(`커스텀 문제를 찾을 수 없습니다: ${id}`)
  const updated: Question = {
    ...existing,
    ...patch,
    id,
    source: 'custom',
    createdAt: existing.createdAt,
  }
  assertValid(updated)
  return {
    ...state,
    customQuestions: state.customQuestions.map((q) => (q.id === id ? updated : q)),
  }
}

/** 문제와 그 진도를 함께 지운다. 지난 모의고사 기록은 그대로 둔다. */
export function deleteCustomQuestion(state: AppState, id: string): AppState {
  const { [id]: _removed, ...progress } = state.progress
  return { ...state, progress, customQuestions: state.customQuestions.filter((q) => q.id !== id) }
}
