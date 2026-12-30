/** 정보처리기사 실기, 정보처리기사 필기, CKA */
export type ExamTrackId = 'eip-practical' | 'eip-written' | 'cka'

export type PracticalCategoryId = 'programming' | 'sql-db' | 'network-security' | 'sw-engineering'
export type WrittenCategoryId = 'w-sw-dev' | 'w-db' | 'w-prog' | 'w-sys-mgmt'
export type CkaCategoryId =
  | 'cka-troubleshoot'
  | 'cka-arch'
  | 'cka-net'
  | 'cka-workloads'
  | 'cka-storage'
export type CategoryId = PracticalCategoryId | WrittenCategoryId | CkaCategoryId

/** 영역별 값. 한 트랙의 영역만 들어 있으므로, 영역 목록을 돌며 읽을 때는 없는 경우를 처리해야 한다. */
export type ByCategory<T> = Record<PracticalCategoryId, T> &
  Partial<Record<WrittenCategoryId | CkaCategoryId, T>>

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
  | 'w-design'
  | 'w-dev'
  | 'w-test'
  | 'w-sql'
  | 'w-db-design'
  | 'w-lang'
  | 'w-algo'
  | 'w-net'
  | 'w-sec'
  | 'w-infra'
  | 'w-mgmt'
  | 'cka-debug'
  | 'cka-cluster'
  | 'cka-rbac'
  | 'cka-etcd'
  | 'cka-network'
  | 'cka-gateway'
  | 'cka-workload'
  | 'cka-schedule'
  | 'cka-storage'

export type QuestionType =
  | 'code-trace'
  | 'code-blank'
  | 'sql-output'
  | 'calculation'
  | 'short-answer'
  | 'essay'
  | 'multiple-choice'
  | 'cli-command'
  | 'yaml-blank'

export type CodeLanguage = 'c' | 'java' | 'python' | 'sql' | 'yaml' | 'bash'

/**
 * - exact-multiline: 줄 구분과 대소문자까지 일치해야 한다 (줄 끝 공백, 연속 공백은 무시)
 * - case-insensitive: 대소문자와 공백 개수, 줄바꿈 차이를 무시한다
 * - normalized-text: 띄어쓰기와 구두점까지 무시한다 (숫자 사이 구분자는 유지)
 * - keyword-all: 쉼표로 나열한 키워드가 모두 들어 있어야 한다
 *   answers[1] 이후 항목은 `스탬프|stamp, 공통|common`처럼 `|`로 키워드별 동의어를 적을 수 있다
 * - choice-index: 고른 보기의 번호('1'~'4')가 같아야 한다
 * - cli-equivalent: 별칭, 리소스 단축명, 플래그 표기와 순서가 달라도 같은 명령이면 정답이다
 */
export type MatchMode =
  | 'exact-multiline'
  | 'case-insensitive'
  | 'normalized-text'
  | 'keyword-all'
  | 'choice-index'
  | 'cli-equivalent'

export interface TraceStep {
  /** code.content 기준 1부터 시작하는 줄 번호 */
  line?: number
  title: string
  state: string
  note?: string
  /** 이 줄을 실행한 직후의 변수 값. 직접 추적 연습에서 묻고, 정답은 이 값과 비교한다 */
  vars?: Record<string, string>
}

export interface DocsRef {
  label: string
  url: string
  /** 공식 문서에서 검색할 말 */
  keywords?: string
}

export interface Question {
  id: string
  /** 생략하면 eip-practical */
  track?: ExamTrackId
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
   * multiple-choice는 정답 보기의 번호('1'~'4') 하나만 적는다.
   * code-blank와 yaml-blank는 빈칸 순서대로 쉼표로 구분하고, answers[1]부터 `*a|a[0]`처럼 칸별 다른 답을 적는다.
   * essay는 answers[0]이 모범 답안이고 answers[1]이 필수 키워드 목록(keyword-all 형식)이다
   */
  answers: string[]
  /** multiple-choice 전용. 보기 4개 */
  choices?: string[]
  /** 보기마다 맞거나 틀린 이유. choices와 같은 순서로 4개 */
  choiceExplanations?: string[]
  /** essay 전용. 필수 키워드 그룹마다 화면에 보여 줄 이름. 그룹과 같은 순서로 적는다 */
  rubricKeywords?: string[]
  matchMode: MatchMode
  /** keyword-all 전용. ㉠, ㉡처럼 칸이 정해진 문제에서 키워드 순서까지 확인한다 */
  ordered?: boolean
  /** [초성/핵심 키워드 힌트, 풀이 접근 힌트] */
  hints: [string, string]
  explanation: string
  traceSteps?: TraceStep[]
  /** 시험 중에도 볼 수 있는 공식 문서 */
  docsRef?: DocsRef
  /** 로컬 kind 클러스터에서 따라 해 볼 명령 */
  localLab?: string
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
  categoryScores: ByCategory<{ correct: number; total: number }>
  /** 과목별 최저 점수에 못 미친 과목. 하나라도 있으면 총점과 관계없이 불합격이다 */
  failedCategories?: CategoryId[]
  answers: MockExamAnswer[]
  /** 고정 모의고사로 응시했으면 회차 id (예: set-1) */
  setId?: string
}

export interface CategoryMeta {
  id: CategoryId
  label: string
  description: string
  subcategories: Subcategory[]
  /** 기본 모의고사에서 이 영역이 차지하는 문항 수 */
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

/** 영역별 모의고사 문항 수. 적지 않은 영역은 출제하지 않는다. */
export type ExamCounts = Partial<Record<CategoryId, number>>

/** 시험 중에 볼 수 있는 문서 사이트 */
export interface OpenBookDoc {
  label: string
  url: string
  /** 응시 화면 위쪽에 보여 줄 짧은 이름. 없으면 그곳에는 보여 주지 않는다 */
  hud?: string
}

/** 고를 수 있는 모의고사 규모 */
export interface ExamSize {
  /** 전체 문항 수 */
  total: number
  label: string
  minutes: number
  /** 영역별 문항 수. 없으면 기본 비율대로 나눈다 */
  counts?: ExamCounts
}

export interface ExamTrackConfig {
  id: ExamTrackId
  name: string
  shortName: string
  /** 트랙 전환 카드에 보여 줄 시험 기준 */
  badge: string
  description: string
  /** 합격 점수 (100점 만점) */
  passScore: number
  /** 과목마다 넘어야 하는 최저 점수. 없으면 과락이 없다 */
  minCategoryScore?: number
  examDurationMin: number
  /** 짧게 집중해서 푸는 모의고사의 제한 시간 */
  focusDurationMin: number
  categories: CategoryMeta[]
  defaultExamCounts: ExamCounts
  /** 고를 수 있는 모의고사 규모. 첫 번째가 실전 규모이다 */
  examSizes?: readonly ExamSize[]
  /** 문항을 섞지 않고 시험지처럼 과목 순서대로 낸다 */
  groupedExam?: boolean
  /** 영역별 배점 비중(%). 없으면 모든 문항의 배점이 같다 */
  categoryWeights?: Partial<Record<CategoryId, number>>
  /** 직접 만드는 문제에서 고를 수 있는 유형 */
  questionTypes: QuestionType[]
  guide: { title: string; items: string[] }
  features: {
    ncsDomains: boolean
    calcDrill: boolean
    fixedSets: boolean
    openBookDocs?: OpenBookDoc[]
  }
}
