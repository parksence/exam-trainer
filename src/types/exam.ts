export type CategoryId = 'programming' | 'sql-db' | 'network-security' | 'sw-engineering'

export type Subcategory =
  | 'c'
  | 'java'
  | 'python'
  | 'sql'
  | 'db-theory'
  | 'network'
  | 'security'
  | 'design-pattern'
  | 'testing'
  | 'os-algo'
  | 'sw-design'

export type QuestionType =
  | 'code-trace'
  | 'code-blank'
  | 'sql-output'
  | 'calculation'
  | 'short-answer'
  | 'essay'

export type CodeLanguage = 'c' | 'java' | 'python' | 'sql'

/**
 * - exact-multiline: 줄 구분과 대소문자까지 일치해야 한다 (줄 끝 공백, 연속 공백은 무시)
 * - case-insensitive: 대소문자와 공백 개수, 줄바꿈 차이를 무시한다
 * - normalized-text: 띄어쓰기와 구두점까지 무시한다 (숫자 사이 구분자는 유지)
 * - keyword-all: 쉼표로 나열한 키워드가 모두 들어 있어야 한다
 *   answers[1] 이후 항목은 `스탬프|stamp, 공통|common`처럼 `|`로 키워드별 동의어를 적을 수 있다
 */
export type MatchMode = 'exact-multiline' | 'case-insensitive' | 'normalized-text' | 'keyword-all'

export interface TraceStep {
  /** code.content 기준 1부터 시작하는 줄 번호 */
  line?: number
  title: string
  state: string
  note?: string
  /** 이 줄을 실행한 직후의 변수 값. 직접 추적 연습에서 묻고, 정답은 이 값과 비교한다 */
  vars?: Record<string, string>
}

export interface Question {
  id: string
  category: CategoryId
  subcategory: Subcategory
  type: QuestionType
  difficulty: 1 | 2 | 3
  title: string
  prompt: string
  code?: { language: CodeLanguage; content: string }
  /** code-blank 전용. 빈칸을 바르게 채웠을 때의 실행 결과. 화면에 보여 주고 검증에도 쓴다 */
  expectedOutput?: string
  /**
   * answers[0]이 대표 정답, 나머지는 허용하는 동의어와 표기 변형.
   * code-blank는 빈칸 순서대로 쉼표로 구분하고, answers[1]부터 `*a|a[0]`처럼 칸별 다른 답을 적는다.
   * essay는 answers[0]이 모범 답안이고 answers[1]이 필수 키워드 목록(keyword-all 형식)이다
   */
  answers: string[]
  /** essay 전용. 필수 키워드 그룹마다 화면에 보여 줄 이름. 그룹과 같은 순서로 적는다 */
  rubricKeywords?: string[]
  matchMode: MatchMode
  /** keyword-all 전용. ㉠, ㉡처럼 칸이 정해진 문제에서 키워드 순서까지 확인한다 */
  ordered?: boolean
  /** [초성/핵심 키워드 힌트, 풀이 접근 힌트] */
  hints: [string, string]
  explanation: string
  traceSteps?: TraceStep[]
  tags: string[]
  source: 'builtin' | 'custom'
  createdAt?: string
}

/** 지문과 해설을 뺀 목록 정보. 목록, 예상 점수, 약점 분석에는 이것만 쓴다. */
export type QuestionMeta = Pick<
  Question,
  'id' | 'category' | 'subcategory' | 'type' | 'difficulty' | 'title' | 'tags' | 'source'
>

export type AttemptResult = 'correct' | 'wrong' | 'self-correct'

export interface QuestionProgress {
  questionId: string
  attempts: number
  correctCount: number
  streak: number
  /** SRS 박스 0~5 */
  box: number
  nextReviewAt: string
  lastAttemptAt: string
  lastResult: AttemptResult
  bookmarked: boolean
  note?: string
  /** 메모를 마지막으로 바꾼 시각 */
  metaUpdatedAt?: string
  /** 북마크를 마지막으로 바꾼 시각. 다른 기기의 기록과 합칠 때 최신 쪽을 고르는 데 쓴다 */
  bookmarkUpdatedAt?: string
}

export type ProgressMap = Record<string, QuestionProgress>

export type CardStatus = 'unknown' | 'unsure' | 'known'

export interface FlashcardProgress {
  status: CardStatus
  /** 복습 박스 0~5. 문제와 같은 간격을 쓴다 */
  box: number
  nextReviewAt: string
  updatedAt: string
}

/** 현지 날짜(YYYY-MM-DD)마다 푼 문항 수 */
export type ActivityLog = Record<string, number>

export type FlashcardMap = Record<string, FlashcardProgress>

export interface StudyPlan {
  /** 시험일 (YYYY-MM-DD, 현지 날짜) */
  examDate?: string
  /** 하루 목표 문항 수. 0이면 제한 없음 */
  dailyLimit: number
}

export interface MockExamAnswer {
  questionId: string
  userAnswer: string
  isCorrect: boolean
  selfOverridden?: boolean
  /** 이 문항을 보고 있던 시간(초) */
  timeSpentSec?: number
}

export interface MockExamRecord {
  id: string
  startedAt: string
  completedAt: string
  durationSec: number
  score: number
  passed: boolean
  categoryScores: Record<CategoryId, { correct: number; total: number }>
  answers: MockExamAnswer[]
  /** 고정 모의고사로 응시했으면 회차 id (예: set-1) */
  setId?: string
}

export interface CategoryMeta {
  id: CategoryId
  label: string
  description: string
  subcategories: Subcategory[]
  /** 20문항 모의고사에서 이 영역이 차지하는 문항 수 */
  examCount: number
}

export interface Flashcard {
  id: string
  category: CategoryId
  subcategory: Subcategory
  front: string
  back: string
  /** 두문자 등 암기 요령 */
  mnemonic?: string
  tags: string[]
}

export interface CheatsheetSection {
  heading: string
  items?: string[]
  table?: { headers: string[]; rows: string[][] }
}

export interface Cheatsheet {
  id: string
  category: CategoryId
  title: string
  summary: string
  sections: CheatsheetSection[]
  /** 시험장에서 자주 틀리는 지점 */
  pitfalls: string[]
}
