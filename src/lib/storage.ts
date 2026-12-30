import { ALL_CATEGORIES } from '../data/categories.ts'
import { DEFAULT_TRACK, isTrackId, TRACK_IDS, trackOfCategory, TRACKS } from '../data/tracks.ts'
import type {
  ActivityLog,
  CategoryId,
  ExamTrackId,
  FlashcardMap,
  FlashcardProgress,
  MockExamRecord,
  ProgressMap,
  Question,
  QuestionProgress,
  QuestionType,
  StudyPlan,
  Subcategory,
} from '../types/exam.ts'
import { blankLabels, isBlankType } from './blanks.ts'
import { CARD_STATUSES, migrateLegacyCards } from './flashcards.ts'
import { parseLocalDate } from './studyPlan.ts'

export const STORAGE_KEY = 'exam-trainer:state'
export const BACKUP_KEY = 'exam-trainer:corrupt-backup'
/** 격리 건수와 오류 요약. 원본은 BACKUP_KEY에 따로 둔다. */
export const REPORT_KEY = 'exam-trainer:corrupt-report'
export const LAST_BACKUP_KEY = 'exam-trainer:last-backup-at'
/** 암기 카드 상태를 따로 저장하던 예전 키. 처음 한 번 AppState로 옮기고 지운다. */
export const LEGACY_FLASHCARD_KEY = 'exam-trainer:flashcards'
export const EXPORT_APP_ID = 'exam-trainer'
/**
 * 저장 형식의 버전.
 * v1에는 암기 카드와 학습 계획이 없고, v2까지는 정보처리기사 실기 기록만 있다. v3은 트랙마다 기록을 따로 둔다.
 */
export const SCHEMA_VERSION = 3
/** 트랙 하나만 담던 예전 형식의 버전 */
const SINGLE_TRACK_VERSION = 2

export interface AppState {
  progress: ProgressMap
  customQuestions: Question[]
  mockExams: MockExamRecord[]
  flashcards: FlashcardMap
  studyPlan?: StudyPlan
  /** 고정한 치트시트의 id */
  pinnedSheets?: string[]
  /** 날짜별 풀이 수. 예전 데이터에는 없다 */
  activityLog?: ActivityLog
}

/** 트랙 하나의 학습 상태. 트랙이 하나뿐이던 때의 AppState와 같다. */
export type TrackState = AppState

export interface MultiTrackState {
  activeTrack: ExamTrackId
  tracks: Record<ExamTrackId, TrackState>
}

export interface ExportFile extends AppState {
  app: typeof EXPORT_APP_ID
  version: number
  exportedAt: string
}

export type ParseResult = { ok: true; state: AppState } | { ok: false; errors: string[] }

/** localStorage 중 실제로 쓰는 부분. 테스트에서 대체할 수 있다. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const emptyState = (): AppState => ({
  progress: {},
  customQuestions: [],
  mockExams: [],
  flashcards: {},
  pinnedSheets: [],
})

export const SUBCATEGORIES_BY_CATEGORY = Object.fromEntries(
  ALL_CATEGORIES.map((c) => [c.id, c.subcategories]),
) as unknown as Record<CategoryId, readonly Subcategory[]>
const CATEGORY_IDS = Object.keys(SUBCATEGORIES_BY_CATEGORY) as CategoryId[]
const TYPES = [
  'code-trace',
  'code-blank',
  'sql-output',
  'calculation',
  'short-answer',
  'essay',
  'multiple-choice',
  'cli-command',
  'yaml-blank',
]
const MATCH_MODES = [
  'exact-multiline',
  'case-insensitive',
  'normalized-text',
  'keyword-all',
  'choice-index',
  'cli-equivalent',
]
const LANGUAGES = ['c', 'java', 'python', 'sql', 'yaml', 'bash']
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
  check(
    q.type !== 'essay' || q.matchMode === 'keyword-all',
    'essay 문제의 matchMode는 keyword-all이어야 합니다',
  )
  check(
    q.rubricKeywords === undefined ||
      (Array.isArray(q.rubricKeywords) && q.rubricKeywords.length > 0 && q.rubricKeywords.every(isText)),
    'rubricKeywords는 비어 있지 않은 문자열 배열이어야 합니다',
  )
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

  // 보기 번호와 명령은 정해진 방식으로만 채점할 수 있다.
  for (const [type, mode] of [
    ['multiple-choice', 'choice-index'],
    ['cli-command', 'cli-equivalent'],
  ]) {
    check((q.type === type) === (q.matchMode === mode), `${type} 문제의 matchMode는 ${mode}이어야 합니다`)
  }
  const isFour = (v: unknown) => Array.isArray(v) && v.length === 4 && v.every(isText)
  if (q.type === 'multiple-choice') {
    check(isFour(q.choices) && new Set(q.choices as string[]).size === 4, 'choices에는 서로 다른 보기 4개가 필요합니다')
    check(
      Array.isArray(q.answers) && q.answers.length === 1 && isOneOf(q.answers[0], ['1', '2', '3', '4']),
      'multiple-choice 문제의 정답은 1~4 중 하나여야 합니다',
    )
  } else {
    check(q.choices === undefined, 'choices는 multiple-choice 문제에만 쓸 수 있습니다')
  }
  check(
    q.choiceExplanations === undefined || (q.type === 'multiple-choice' && isFour(q.choiceExplanations)),
    'choiceExplanations는 보기마다 하나씩 4개여야 합니다',
  )
  check(
    q.track === undefined || (isTrackId(q.track) && (!categoryOk || trackOfCategory(q.category as CategoryId) === q.track)),
    'track이 category와 맞지 않습니다',
  )
  check(
    q.docsRef === undefined ||
      (isObj(q.docsRef) &&
        isText(q.docsRef.label) &&
        typeof q.docsRef.url === 'string' &&
        /^https:\/\/[^\s/]+/.test(q.docsRef.url) &&
        (q.docsRef.keywords === undefined || isText(q.docsRef.keywords))),
    'docsRef에는 이름과 https 주소가 필요합니다',
  )
  check(q.localLab === undefined || isText(q.localLab), 'localLab은 비어 있지 않은 문자열이어야 합니다')

  if (isBlankType(q.type as QuestionType)) {
    const blanks = isObj(q.code) && typeof q.code.content === 'string' ? blankLabels(q.code.content).length : 0
    check(blanks > 0, `${String(q.type)} 문제의 code에는 ( ㉠ ) 형식의 빈칸이 필요합니다`)
    check(q.matchMode === 'keyword-all', `${String(q.type)} 문제의 matchMode는 keyword-all이어야 합니다`)
    check(
      blanks === 0 ||
        (Array.isArray(q.answers) &&
          q.answers.every((a) => typeof a === 'string' && a.split(',').length === blanks)),
      `${String(q.type)} 문제의 정답 수가 빈칸 수와 다릅니다`,
    )
  }
  check(
    q.expectedOutput === undefined || isText(q.expectedOutput),
    'expectedOutput은 비어 있지 않은 문자열이어야 합니다',
  )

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
        const vars = isObj(step) ? step.vars : undefined
        const varsOk =
          vars === undefined ||
          (isObj(vars) &&
            Object.keys(vars).length > 0 &&
            Object.entries(vars).every(([name, v]) => isText(name) && isText(v)))
        check(varsOk, `traceSteps[${i}].vars는 비어 있지 않은 문자열의 모음이어야 합니다`)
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
  if (p.metaUpdatedAt !== undefined && !isDate(p.metaUpdatedAt)) {
    errors.push('metaUpdatedAt은 ISO 날짜여야 합니다')
  }
  if (p.bookmarkUpdatedAt !== undefined && !isDate(p.bookmarkUpdatedAt)) {
    errors.push('bookmarkUpdatedAt은 ISO 날짜여야 합니다')
  }
  return errors
}

function validateMockExam(value: unknown, track: ExamTrackId): string[] {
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
    TRACKS[track].categories.every(({ id }) => {
      const s = scores[id]
      return isObj(s) && isCount(s.correct) && isCount(s.total) && s.correct <= s.total
    })
  if (!scoresOk) errors.push('categoryScores 형식이 올바르지 않습니다')
  const failed = m.failedCategories
  if (failed !== undefined && !(Array.isArray(failed) && failed.every((id) => isOneOf(id, CATEGORY_IDS)))) {
    errors.push('failedCategories는 영역 id의 배열이어야 합니다')
  }
  const answersOk =
    Array.isArray(m.answers) &&
    m.answers.every(
      (a: unknown) =>
        isObj(a) &&
        isId(a.questionId) &&
        typeof a.userAnswer === 'string' &&
        typeof a.isCorrect === 'boolean' &&
        (a.selfOverridden === undefined || typeof a.selfOverridden === 'boolean') &&
        (a.timeSpentSec === undefined || isCount(a.timeSpentSec)),
    )
  if (!answersOk) errors.push('answers 형식이 올바르지 않습니다')
  if (m.setId !== undefined && !isId(m.setId)) errors.push('setId 형식이 올바르지 않습니다')
  return errors
}

function validateFlashcard(id: string, value: unknown): string[] {
  if (!isObj(value)) return ['카드 기록이 객체가 아닙니다']
  const errors: string[] = []
  if (!isId(id)) errors.push('카드 id 형식이 올바르지 않습니다')
  if (!isOneOf(value.status, CARD_STATUSES)) errors.push('status 값이 올바르지 않습니다')
  if (!isCount(value.box) || value.box > 5) errors.push('box는 0~5여야 합니다')
  if (!isDate(value.nextReviewAt) || !isDate(value.updatedAt)) {
    errors.push('날짜 형식이 올바르지 않습니다')
  }
  return errors
}

function validateStudyPlan(value: unknown): string[] {
  if (!isObj(value)) return ['학습 계획이 객체가 아닙니다']
  const errors: string[] = []
  if (!isCount(value.dailyLimit)) errors.push('dailyLimit은 0 이상의 정수여야 합니다')
  if (
    value.examDate !== undefined &&
    !(typeof value.examDate === 'string' && parseLocalDate(value.examDate))
  ) {
    errors.push('examDate는 YYYY-MM-DD 날짜여야 합니다')
  }
  return errors
}

interface Inspection<S = AppState> {
  /** 검증을 통과한 항목만 모은 상태 */
  state: S
  errors: string[]
  /** 형식이 잘못되어 제외한 항목 수. 목록 전체가 깨졌으면 1건으로 센다 */
  rejected: number
}

/** 항목을 하나씩 검증해 유효한 것만 모으고, 나머지는 이유와 함께 센다. */
function inspect(data: Obj, track: ExamTrackId = DEFAULT_TRACK): Inspection {
  const state = emptyState()
  const errors: string[] = []
  let rejected = 0
  const accept = (where: string, found: string[]): boolean => {
    if (found.length === 0) return true
    rejected += 1
    errors.push(...found.map((e) => `${where}: ${e}`))
    return false
  }
  const rejectList = (message: string) => {
    rejected += 1
    errors.push(message)
  }

  if (isObj(data.progress)) {
    for (const [key, value] of Object.entries(data.progress)) {
      if (accept(`progress.${key}`, validateProgress(key, value))) {
        state.progress[key] = value as QuestionProgress
      }
    }
  } else {
    rejectList('progress가 객체가 아닙니다')
  }

  if (Array.isArray(data.customQuestions)) {
    const ids = new Set<unknown>()
    data.customQuestions.forEach((q: unknown, i) => {
      const found = validateQuestion(q)
      if (isObj(q)) {
        if (q.source !== 'custom') found.push('source가 custom이 아닙니다')
        if (ids.has(q.id)) found.push('id가 중복됩니다')
        if (isOneOf(q.category, CATEGORY_IDS) && trackOfCategory(q.category as CategoryId) !== track) {
          found.push('다른 시험의 영역입니다')
        }
      }
      if (accept(`customQuestions[${i}]`, found)) {
        ids.add((q as Question).id)
        state.customQuestions.push(q as Question)
      }
    })
  } else {
    rejectList('customQuestions가 배열이 아닙니다')
  }

  if (Array.isArray(data.mockExams)) {
    data.mockExams.forEach((m: unknown, i) => {
      if (accept(`mockExams[${i}]`, validateMockExam(m, track))) state.mockExams.push(m as MockExamRecord)
    })
  } else {
    rejectList('mockExams가 배열이 아닙니다')
  }

  if (isObj(data.flashcards)) {
    for (const [id, value] of Object.entries(data.flashcards)) {
      if (accept(`flashcards.${id}`, validateFlashcard(id, value))) {
        state.flashcards[id] = value as unknown as FlashcardProgress
      }
    }
  } else {
    rejectList('flashcards가 객체가 아닙니다')
  }

  if (data.studyPlan !== undefined && accept('studyPlan', validateStudyPlan(data.studyPlan))) {
    state.studyPlan = data.studyPlan as StudyPlan
  }

  if (data.pinnedSheets !== undefined) {
    if (Array.isArray(data.pinnedSheets) && data.pinnedSheets.every(isId)) {
      state.pinnedSheets = [...new Set(data.pinnedSheets)]
    } else {
      rejectList('pinnedSheets는 치트시트 id의 배열이어야 합니다')
    }
  }

  if (data.activityLog !== undefined) {
    if (isObj(data.activityLog)) {
      const log: ActivityLog = {}
      for (const [day, count] of Object.entries(data.activityLog)) {
        const found = parseLocalDate(day) && isCount(count) ? [] : ['날짜나 풀이 수가 올바르지 않습니다']
        if (accept(`activityLog.${day}`, found)) log[day] = count as number
      }
      state.activityLog = log
    } else {
      rejectList('activityLog가 객체가 아닙니다')
    }
  }
  return { state, errors, rejected }
}

/** v1 파일을 v2 형식으로 바꾼다. 트랙 하나짜리 파일이 아니면 null. */
function migrate(data: Obj): Obj | null {
  if (data.version === SINGLE_TRACK_VERSION) return data
  if (data.version === 1) return { ...data, version: SINGLE_TRACK_VERSION, flashcards: {}, studyPlan: undefined }
  return null
}

type Failure = { ok: false; errors: string[] }

/** 이 앱이 내보낸 JSON인지 확인한다. 버전과 내용은 보지 않는다. */
function readFile(json: string): { ok: true; data: Obj } | Failure {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, errors: ['JSON 형식이 아닙니다'] }
  }
  return isObj(data) && data.app === EXPORT_APP_ID
    ? { ok: true, data }
    : { ok: false, errors: ['이 앱에서 내보낸 파일이 아닙니다'] }
}

const unsupported = (data: Obj): Failure => ({
  ok: false,
  errors: [`지원하지 않는 버전입니다: ${String(data.version)}`],
})

/** 트랙이 하나뿐이던 v1, v2 파일을 검증한다. 하나라도 잘못되면 아무것도 가져오지 않는다. */
export function parseExport(json: string): ParseResult {
  const file = readFile(json)
  if (!file.ok) return file
  const current = migrate(file.data)
  if (!current) return unsupported(file.data)
  const { state, errors } = inspect(current)
  return errors.length > 0 ? { ok: false, errors } : { ok: true, state }
}

// ---------- 여러 트랙 ----------

const mapTracks = (make: (id: ExamTrackId) => TrackState): MultiTrackState['tracks'] =>
  Object.fromEntries(TRACK_IDS.map((id) => [id, make(id)])) as MultiTrackState['tracks']

export const emptyMultiState = (): MultiTrackState => ({
  activeTrack: DEFAULT_TRACK,
  tracks: mapTracks(emptyState),
})

interface MultiInspection extends Inspection<MultiTrackState> {
  /** 파일에 들어 있던 트랙 */
  included: ExamTrackId[]
}

/** 버전에 관계없이 여러 트랙의 상태로 바꾸며 검증한다. v1, v2는 정보처리기사 실기 기록이다. 모르는 버전이면 null. */
function inspectMulti(data: Obj): MultiInspection | null {
  const single = migrate(data)
  if (single) {
    const { state, ...rest } = inspect(single)
    const multi = emptyMultiState()
    multi.tracks[DEFAULT_TRACK] = state
    return { state: multi, included: [DEFAULT_TRACK], ...rest }
  }
  if (data.version !== SCHEMA_VERSION) return null

  const result: MultiInspection = { state: emptyMultiState(), included: [], errors: [], rejected: 0 }
  const reject = (message: string, count = 1) => {
    result.rejected += count
    result.errors.push(message)
  }
  if (isTrackId(data.activeTrack)) result.state.activeTrack = data.activeTrack
  else reject('activeTrack 값이 올바르지 않습니다')
  if (!isObj(data.tracks)) {
    reject('tracks가 객체가 아닙니다')
    return result
  }
  for (const [id, value] of Object.entries(data.tracks)) {
    if (!isTrackId(id)) reject(`tracks.${id}: 알 수 없는 시험입니다`)
    else if (!isObj(value)) reject(`tracks.${id}: 객체가 아닙니다`)
    else {
      const { state, errors, rejected } = inspect(value, id)
      result.state.tracks[id] = state
      result.included.push(id)
      result.rejected += rejected
      result.errors.push(...errors.map((e) => `${TRACKS[id].shortName} ${e}`))
    }
  }
  return result
}

export type MultiParseResult =
  | { ok: true; state: MultiTrackState; included: ExamTrackId[] }
  | Failure

/** 모든 버전의 백업을 읽는다. 하나라도 잘못되면 아무것도 가져오지 않는다. */
export function parseMultiExport(json: string): MultiParseResult {
  const file = readFile(json)
  if (!file.ok) return file
  const found = inspectMulti(file.data)
  if (!found) return unsupported(file.data)
  return found.errors.length > 0
    ? { ok: false, errors: found.errors }
    : { ok: true, state: found.state, included: found.included }
}

const trackFields = (state: AppState) => ({
  progress: state.progress,
  customQuestions: state.customQuestions,
  mockExams: state.mockExams,
  flashcards: state.flashcards,
  studyPlan: state.studyPlan,
  pinnedSheets: state.pinnedSheets ?? [],
  activityLog: state.activityLog,
})

/** 모든 트랙을 파일 하나에 담는다. 저장할 때는 들여쓰지 않아 공간을 아낀다. */
export function serializeMultiState(state: MultiTrackState, now: Date = new Date(), indent?: number): string {
  return JSON.stringify(
    {
      app: EXPORT_APP_ID,
      version: SCHEMA_VERSION,
      exportedAt: now.toISOString(),
      activeTrack: state.activeTrack,
      tracks: Object.fromEntries(TRACK_IDS.map((id) => [id, trackFields(state.tracks[id])])),
    },
    null,
    indent,
  )
}

/** 트랙 하나를 v2 형식으로 담는다. */
export function serializeState(state: AppState, now: Date = new Date()): string {
  const file: ExportFile = {
    app: EXPORT_APP_ID,
    version: SINGLE_TRACK_VERSION,
    exportedAt: now.toISOString(),
    ...trackFields(state),
  }
  return JSON.stringify(file, null, 2)
}

export interface RecoveryReport {
  /** 되살린 항목 수 (진도, 나만의 문제, 모의고사 기록, 암기 카드, 학습 계획의 합) */
  recovered: number
  quarantined: number
  /** 데이터 전체를 읽지 못해 빈 상태로 시작했는지 여부 */
  unreadable: boolean
  errors: string[]
  /** 손상된 데이터의 원본 문자열 */
  original: string
  /** 원본을 브라우저에 보관했는지 여부. false이면 창을 닫을 때 사라진다 */
  kept: boolean
}

type ReportSummary = Pick<RecoveryReport, 'recovered' | 'quarantined' | 'unreadable' | 'errors'>

const MAX_REPORT_ERRORS = 20

const countItems = (state: AppState): number =>
  Object.keys(state.progress).length +
  state.customQuestions.length +
  state.mockExams.length +
  Object.keys(state.flashcards).length +
  (state.studyPlan ? 1 : 0)

/** 트랙 하나짜리 상태와 여러 트랙의 상태를 같은 절차로 읽는 데 필요한 차이점 */
interface Codec<S> {
  empty: () => S
  /** 알 수 없는 버전이면 null */
  inspect: (data: Obj) => Inspection<S> | null
  count: (state: S) => number
  withCards: (state: S, cards: FlashcardMap) => S
  save: (state: S, storage: StorageLike) => boolean
}

function salvage<S>(raw: string, codec: Codec<S>): { state: S; summary: ReportSummary | null; version?: unknown } {
  const file = readFile(raw)
  // 앱 표시나 버전이 다르면 항목의 뜻도 다를 수 있으므로 일부만 골라 쓰지 않는다.
  const found = file.ok ? codec.inspect(file.data) : null
  if (!found) {
    const { errors } = file.ok ? unsupported(file.data) : file
    return { state: codec.empty(), summary: { recovered: 0, quarantined: 1, unreadable: true, errors } }
  }
  const version = file.ok ? file.data.version : undefined
  if (found.errors.length === 0) return { state: found.state, summary: null, version }
  return {
    state: found.state,
    version,
    summary: {
      recovered: codec.count(found.state),
      quarantined: found.rejected,
      unreadable: false,
      errors: found.errors.slice(0, MAX_REPORT_ERRORS),
    },
  }
}

/** 이전에 보관한 손상 기록. 사용자가 지울 때까지 계속 안내한다. */
function readKeptReport(storage: StorageLike): RecoveryReport | null {
  const original = storage.getItem(BACKUP_KEY)
  if (original === null) return null
  let summary: ReportSummary = { recovered: 0, quarantined: 1, unreadable: true, errors: [] }
  try {
    const saved: unknown = JSON.parse(storage.getItem(REPORT_KEY) ?? 'null')
    if (
      isObj(saved) &&
      isCount(saved.recovered) &&
      isCount(saved.quarantined) &&
      typeof saved.unreadable === 'boolean' &&
      Array.isArray(saved.errors) &&
      saved.errors.every((e) => typeof e === 'string')
    ) {
      summary = {
        recovered: saved.recovered,
        quarantined: saved.quarantined,
        unreadable: saved.unreadable,
        errors: saved.errors,
      }
    }
  } catch {
    // 요약이 깨졌어도 원본은 내려받을 수 있어야 한다.
  }
  return { ...summary, original, kept: true }
}

/**
 * 저장된 상태를 읽는다. 일부가 손상되었으면 유효한 항목만 되살리고,
 * 손상 전 원본은 BACKUP_KEY에 그대로 보관한다.
 */
function loadWithReport<S>(
  codec: Codec<S>,
  storage: StorageLike | undefined,
  currentVersion: number,
): { state: S; report: RecoveryReport | null } {
  try {
    // 저장소가 차단된 브라우저에서는 localStorage에 접근하는 것만으로 예외가 난다.
    const store = storage ?? localStorage
    const raw = store.getItem(STORAGE_KEY)
    const { state: stored, summary, version } =
      raw === null ? { state: codec.empty(), summary: null, version: currentVersion } : salvage(raw, codec)
    const legacy = store.getItem(LEGACY_FLASHCARD_KEY)
    const state = legacy === null ? stored : codec.withCards(stored, migrateLegacyCards(legacy))

    if (raw === null || summary === null) {
      // 예전 형식이면 바로 새 형식으로 저장한다. 저장하지 못하면 예전 값이 그대로 남아 다음 실행에서 다시 옮긴다.
      const moved = legacy !== null || (version as number) < currentVersion
      if (moved && codec.save(state, store) && legacy !== null) store.removeItem(LEGACY_FLASHCARD_KEY)
      return { state, report: readKeptReport(store) }
    }

    let kept = false
    try {
      store.setItem(BACKUP_KEY, raw)
      kept = true
      store.setItem(REPORT_KEY, JSON.stringify(summary))
    } catch {
      // 공간이 부족해도 되살린 상태로 계속하고, 원본은 이번 실행 동안 내려받을 수 있게 한다.
    }
    return { state, report: { ...summary, original: raw, kept } }
  } catch {
    // 저장소 접근이 막힌 환경에서는 메모리 상태로만 동작한다.
    return { state: codec.empty(), report: null }
  }
}

const SINGLE_CODEC: Codec<AppState> = {
  empty: emptyState,
  inspect: (data) => {
    const current = migrate(data)
    return current && inspect(current)
  },
  count: countItems,
  withCards: (state, cards) => ({ ...state, flashcards: { ...cards, ...state.flashcards } }),
  save: (state, storage) => saveState(state, storage),
}

const MULTI_CODEC: Codec<MultiTrackState> = {
  empty: emptyMultiState,
  inspect: inspectMulti,
  count: ({ tracks }) => TRACK_IDS.reduce((sum, id) => sum + countItems(tracks[id]), 0),
  // 따로 저장하던 카드 상태는 트랙이 생기기 전의 것이므로 정보처리기사 실기에 합친다.
  withCards: (state, cards) =>
    withTrack(state, DEFAULT_TRACK, SINGLE_CODEC.withCards(state.tracks[DEFAULT_TRACK], cards)),
  save: (state, storage) => saveMultiState(state, storage),
}

/** 트랙 하나만 새 상태로 바꾼다. */
export const withTrack = (state: MultiTrackState, id: ExamTrackId, next: TrackState): MultiTrackState => ({
  ...state,
  tracks: { ...state.tracks, [id]: next },
})

/** v2까지 쓰던 트랙 하나짜리 상태를 읽는다. */
export const loadStateWithReport = (storage?: StorageLike) =>
  loadWithReport(SINGLE_CODEC, storage, SINGLE_TRACK_VERSION - 1)

/** 모든 트랙의 상태를 읽는다. v1, v2 데이터는 정보처리기사 실기 트랙으로 옮겨 바로 v3으로 저장한다. */
export const loadMultiStateWithReport = (storage?: StorageLike) =>
  loadWithReport(MULTI_CODEC, storage, SCHEMA_VERSION)

export const loadState = (storage?: StorageLike): AppState => loadStateWithReport(storage).state

/** 학습 기록을 초기화한 뒤 예전 카드 상태가 되살아나지 않도록 함께 지운다. */
export function clearLegacyCards(storage?: StorageLike): void {
  try {
    ;(storage ?? localStorage).removeItem(LEGACY_FLASHCARD_KEY)
  } catch {
    // 저장소가 막혀 있으면 옮겨 올 값도 없다.
  }
}

export function clearRecovery(storage?: StorageLike): void {
  try {
    const store = storage ?? localStorage
    store.removeItem(BACKUP_KEY)
    store.removeItem(REPORT_KEY)
  } catch {
    // 지우지 못하면 다음 실행에서 다시 안내한다.
  }
}

export function readLastBackupAt(storage?: StorageLike): string | null {
  try {
    const value = (storage ?? localStorage).getItem(LAST_BACKUP_KEY)
    return isDate(value) ? value : null
  } catch {
    return null
  }
}

export function writeLastBackupAt(now: Date = new Date(), storage?: StorageLike): string {
  const value = now.toISOString()
  try {
    ;(storage ?? localStorage).setItem(LAST_BACKUP_KEY, value)
  } catch {
    // 표시용 값이므로 저장하지 못해도 백업에는 영향이 없다.
  }
  return value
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

export function saveMultiState(state: MultiTrackState, storage: StorageLike = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, serializeMultiState(state))
    return true
  } catch {
    return false
  }
}

const NOTE_SEPARATOR = '\n---\n'

/** 서로 다른 메모를 모두 남긴다. 같은 백업을 여러 번 합쳐도 내용이 늘어나지 않는다. */
function mergeNotes(a: string | undefined, b: string | undefined): string | undefined {
  if (!a || !b) return a || b
  const parts = a.split(NOTE_SEPARATOR)
  const added = b.split(NOTE_SEPARATOR).filter((part) => !parts.includes(part))
  return [...parts, ...added].join(NOTE_SEPARATOR)
}

const latest = (a: string | undefined, b: string | undefined): string | undefined =>
  a && b ? (Date.parse(a) >= Date.parse(b) ? a : b) : (a ?? b)

/** 풀이 통계는 최근에 푼 쪽을 쓰고, 북마크와 메모는 풀이 시각과 관계없이 따로 합친다. */
function mergeProgress(existing: QuestionProgress, next: QuestionProgress): QuestionProgress {
  const { note: _n, metaUpdatedAt: _m, bookmarkUpdatedAt: _b, ...stats } =
    Date.parse(next.lastAttemptAt) > Date.parse(existing.lastAttemptAt) ? next : existing
  const a = existing.bookmarkUpdatedAt
  const b = next.bookmarkUpdatedAt
  // 한쪽이라도 변경 시각이 없으면 어느 쪽이 최신인지 알 수 없으므로 북마크를 남긴다.
  const bookmarked =
    a && b && Date.parse(a) !== Date.parse(b)
      ? (Date.parse(a) > Date.parse(b) ? existing : next).bookmarked
      : existing.bookmarked || next.bookmarked
  const note = mergeNotes(existing.note, next.note)
  const metaUpdatedAt = latest(existing.metaUpdatedAt, next.metaUpdatedAt)
  const bookmarkUpdatedAt = latest(a, b)
  return {
    ...stats,
    bookmarked,
    ...(note ? { note } : {}),
    ...(metaUpdatedAt ? { metaUpdatedAt } : {}),
    ...(bookmarkUpdatedAt ? { bookmarkUpdatedAt } : {}),
  }
}

/** 두 기기에서 같은 날 푼 문제가 겹칠 수 있으므로 더하지 않고 큰 쪽을 남긴다. */
function mergeActivity(a: ActivityLog = {}, b: ActivityLog = {}): ActivityLog {
  const merged = { ...a }
  for (const [day, count] of Object.entries(b)) merged[day] = Math.max(merged[day] ?? 0, count)
  return merged
}

/**
 * 가져온 상태를 현재 상태에 합친다.
 * 커스텀 문제와 모의고사는 id가 같으면 가져온 쪽을 쓰고, 암기 카드는 최근에 평가한 쪽을 쓴다.
 * 날짜별 풀이 수는 날마다 큰 쪽을 남긴다.
 * 학습 계획은 이 기기에 없을 때만 가져오고, 고정한 치트시트는 양쪽을 모두 남긴다.
 */
export function mergeStates(current: AppState, incoming: AppState): AppState {
  const progress: ProgressMap = { ...current.progress }
  for (const [id, next] of Object.entries(incoming.progress)) {
    const existing = progress[id]
    progress[id] = existing ? mergeProgress(existing, next) : next
  }
  const flashcards: FlashcardMap = { ...current.flashcards }
  for (const [id, next] of Object.entries(incoming.flashcards)) {
    const existing = flashcards[id]
    if (!existing || Date.parse(next.updatedAt) > Date.parse(existing.updatedAt)) flashcards[id] = next
  }
  const studyPlan = current.studyPlan ?? incoming.studyPlan
  const mergeById = <T extends { id: string }>(a: T[], b: T[]): T[] => [
    ...new Map([...a, ...b].map((item) => [item.id, item])).values(),
  ]
  return {
    progress,
    customQuestions: mergeById(current.customQuestions, incoming.customQuestions),
    mockExams: mergeById(current.mockExams, incoming.mockExams).sort(
      (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt),
    ),
    flashcards,
    ...(studyPlan ? { studyPlan } : {}),
    pinnedSheets: [...new Set([...(current.pinnedSheets ?? []), ...(incoming.pinnedSheets ?? [])])],
    ...(current.activityLog || incoming.activityLog
      ? { activityLog: mergeActivity(current.activityLog, incoming.activityLog) }
      : {}),
  }
}

/** 트랙 하나의 상태를 합치는 규칙은 트랙이 하나뿐이던 때와 같다. */
export const mergeTrackState = mergeStates

/** 가져온 파일에 있는 트랙만 각각 합친다. 지금 보고 있는 트랙은 바꾸지 않는다. */
export const mergeMultiStates = (
  current: MultiTrackState,
  incoming: MultiTrackState,
  included: readonly ExamTrackId[] = TRACK_IDS,
): MultiTrackState => ({
  activeTrack: current.activeTrack,
  tracks: mapTracks((id) =>
    included.includes(id) ? mergeTrackState(current.tracks[id], incoming.tracks[id]) : current.tracks[id],
  ),
})

/** 가져온 파일에 있는 트랙만 바꾼다. 예전 백업으로 덮어써도 다른 트랙의 기록은 남는다. */
export const overwriteTracks = (
  current: MultiTrackState,
  incoming: MultiTrackState,
  included: readonly ExamTrackId[],
): MultiTrackState => ({
  activeTrack: current.activeTrack,
  tracks: mapTracks((id) => (included.includes(id) ? incoming : current).tracks[id]),
})

export interface MergeSummary {
  progressAdded: number
  /** 가져온 쪽이 더 최근이라 풀이 기록이 바뀌는 문제 수 */
  progressUpdated: number
  bookmarksAdded: number
  bookmarksRemoved: number
  /** 지금 있는 메모 중 내용이 그대로 남는 수 */
  notesKept: number
  notesAdded: number
  /** 양쪽 내용이 달라 이어 붙이는 메모 수 */
  notesCombined: number
  questionsAdded: number
  questionsUpdated: number
  examsAdded: number
  examsUpdated: number
  cardsAdded: number
  cardsUpdated: number
  /** 이 기기에 학습 계획이 없어 가져온 계획을 쓰는지 여부 */
  planImported: boolean
  pinsAdded: number
  /** 풀이 수가 새로 생기거나 늘어나는 날 수 */
  activityDaysChanged: number
}

/** 병합하면 무엇이 바뀌는지 센다. 실제 병합 결과와 비교하므로 미리보기와 결과가 어긋나지 않는다. */
export function summarizeMerge(current: AppState, incoming: AppState): MergeSummary {
  const merged = mergeStates(current, incoming)
  const summary: MergeSummary = {
    progressAdded: 0,
    progressUpdated: 0,
    bookmarksAdded: 0,
    bookmarksRemoved: 0,
    notesKept: 0,
    notesAdded: 0,
    notesCombined: 0,
    questionsAdded: 0,
    questionsUpdated: 0,
    examsAdded: 0,
    examsUpdated: 0,
    cardsAdded: 0,
    cardsUpdated: 0,
    planImported: !current.studyPlan && merged.studyPlan !== undefined,
    pinsAdded: merged.pinnedSheets!.length - new Set(current.pinnedSheets).size,
    activityDaysChanged: Object.entries(merged.activityLog ?? {}).filter(
      ([day, count]) => count > (current.activityLog?.[day] ?? 0),
    ).length,
  }
  for (const [id, after] of Object.entries(merged.progress)) {
    const before = current.progress[id]
    // 북마크나 메모만 있고 풀지 않은 문제는 풀이 기록으로 세지 않는다.
    if (after.attempts > 0) {
      if (!before || before.attempts === 0) summary.progressAdded += 1
      else if (after.lastAttemptAt !== before.lastAttemptAt) summary.progressUpdated += 1
    }
    if (after.bookmarked && !before?.bookmarked) summary.bookmarksAdded += 1
    if (!after.bookmarked && before?.bookmarked) summary.bookmarksRemoved += 1
    if (after.note) {
      if (!before?.note) summary.notesAdded += 1
      else if (after.note === before.note) summary.notesKept += 1
      else summary.notesCombined += 1
    }
  }
  for (const [id, after] of Object.entries(merged.flashcards)) {
    const before = current.flashcards[id]
    if (!before) summary.cardsAdded += 1
    else if (before !== after) summary.cardsUpdated += 1
  }
  const compare = <T extends { id: string }>(before: T[], after: T[]) => {
    const known = new Map(before.map((item) => [item.id, item]))
    const added = after.filter((item) => !known.has(item.id)).length
    const updated = after.filter((item) => {
      const old = known.get(item.id)
      return old !== undefined && JSON.stringify(old) !== JSON.stringify(item)
    }).length
    return [added, updated] as const
  }
  ;[summary.questionsAdded, summary.questionsUpdated] = compare(
    current.customQuestions,
    merged.customQuestions,
  )
  ;[summary.examsAdded, summary.examsUpdated] = compare(current.mockExams, merged.mockExams)
  return summary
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
