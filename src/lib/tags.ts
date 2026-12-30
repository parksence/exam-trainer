import type { Flashcard, ProgressMap, Question, QuestionMeta } from '../types/exam.ts'
import { mastery } from './srs.ts'

/** 최신 출제 경향 문제에 붙이는 분류용 태그. 개념이 아니므로 약점 분석에서는 뺀다. */
export const TREND_TAG = '최신기출경향'

const fold = (tag: string) => tag.normalize('NFKC').toLowerCase().replace(/[\s\-_/·]/g, '')

/** 문제와 카드의 세부 태그를 묶는 대표 태그. 이름은 화면에도 그대로 보여 준다. */
const TOPICS: Record<string, string[]> = {
  포인터: ['배열 포인터', '이중 포인터', '포인터 배열'],
  '동적 메모리': ['malloc', 'free'],
  문자열: ['널 문자'],
  오버라이딩: ['동적 바인딩', '필드 숨김'],
  생성자: ['this', 'super'],
  컬렉션: ['제네릭', 'ArrayList', 'HashMap'],
  '스택·큐': ['스택', '큐', 'Deque', '괄호 검사'],
  스레드: ['Thread', 'Runnable', 'join()'],
  람다: ['lambda', '스트림'],
  예외처리: ['예외 처리', 'finally', 'try-catch'],
  슬라이싱: ['음수 인덱스'],
  SELECT: ['GROUP BY', 'HAVING', 'ORDER BY'],
  '집합 연산': ['UNION', 'UNION ALL'],
  '윈도 함수': ['RANK', 'DENSE_RANK', 'ROW_NUMBER'],
  DML: ['INSERT', 'UPDATE', 'DELETE'],
  DDL: ['CREATE TABLE', 'CREATE DOMAIN', '제약조건'],
  DCL: ['GRANT', 'REVOKE'],
  정규화: ['BCNF', '함수 종속'],
  트랜잭션: ['ACID', 'ROLLBACK', 'SAVEPOINT'],
  격리수준: ['격리 수준', '팬텀 리드'],
  관계대수: ['Division'],
  OSI: ['OSI 7계층', '네트워크 장비'],
  IP: ['서브넷팅', 'CIDR', 'FLSM', 'VLSM'],
  TCP: ['혼잡 제어', 'Slow Start', '3-Way Handshake'],
  DoS: ['SYN Flooding', 'Smurfing', 'Land Attack', 'DDoS'],
  암호화: ['RSA', 'ECC', '대칭키', '비대칭키', '블록 암호'],
  커버리지: ['화이트박스 테스트', '화이트박스'],
  스케줄링: ['SJF', 'SRT', 'HRN', 'RR', 'Round Robin', '대기시간', '반환시간'],
  '가상 메모리': ['페이지 교체'],
  교착상태: ['Deadlock', '은행원 알고리즘'],
  RAID: ['스트라이핑', '미러링', '패리티'],
  형상관리: ['베이스라인'],
  '객체 복사': ['얕은 복사', '깊은 복사', 'deepcopy', 'clone()'],
  트리: ['이진 트리', '트리 순회'],
  'OUTER JOIN': ['LEFT JOIN', 'RIGHT JOIN', '차집합'],
  '파일 권한': ['chmod', 'umask'],
  '공급망 보안': ['SBOM'],
}

const TOPIC_OF = new Map(
  Object.entries(TOPICS).flatMap(([topic, tags]) => tags.map((tag) => [fold(tag), fold(topic)])),
)

/** 띄어쓰기, 대소문자, 붙임표가 달라도 같은 태그로 본다. 세부 태그는 대표 태그로 바꾼다. */
export const normalizeTag = (tag: string): string => TOPIC_OF.get(fold(tag)) ?? fold(tag)

/**
 * 문제와 주제가 같은 암기 카드를 관련이 큰 순서로 고른다.
 * 태그가 그대로 같으면 대표 태그로만 같을 때보다 앞에 둔다.
 */
export function findRelatedFlashcards(
  question: Pick<Question, 'category' | 'subcategory' | 'tags'>,
  flashcards: readonly Flashcard[],
  limit = 3,
): Flashcard[] {
  const exact = new Set(question.tags.map(fold))
  const topics = new Set(question.tags.map(normalizeTag))
  return flashcards
    .filter(
      (card) =>
        card.category === question.category &&
        // 언어가 다르면 태그가 같아도 내용이 다르다 (C의 문자열과 Python의 문자열).
        (card.category !== 'programming' || card.subcategory === question.subcategory),
    )
    .map((card) => ({
      card,
      score: [...new Set(card.tags.map(fold))].reduce(
        (sum, tag) => sum + (exact.has(tag) ? 2 : topics.has(normalizeTag(tag)) ? 1 : 0),
        0,
      ),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ card }) => card)
}

const LABEL_OF = new Map(Object.keys(TOPICS).map((topic) => [fold(topic), topic]))

export const hasTag = (question: Pick<Question, 'tags'>, tag: string): boolean => {
  const key = normalizeTag(tag)
  return question.tags.some((t) => normalizeTag(t) === key)
}

export interface WeakTag {
  /** 비교에 쓰는 정규화한 태그 */
  tag: string
  label: string
  /** 풀어 본 문제의 평균 숙련도 0~1 */
  rate: number
  attempted: number
  total: number
  questionIds: string[]
}

/** 한 번이라도 푼 문제가 있는 개념을 숙련도가 낮은 순서로 고른다. 숙련도가 같으면 많이 풀어 본 개념이 앞선다. */
export function analyzeWeakTags(
  questions: readonly QuestionMeta[],
  progress: ProgressMap,
  limit = 6,
  now: Date = new Date(),
): WeakTag[] {
  const groups = new Map<string, { label: string; questions: Set<QuestionMeta> }>()
  for (const question of questions) {
    for (const raw of question.tags) {
      if (raw === TREND_TAG) continue
      const tag = normalizeTag(raw)
      const group = groups.get(tag) ?? { label: LABEL_OF.get(tag) ?? raw, questions: new Set() }
      groups.set(tag, group)
      group.questions.add(question)
    }
  }
  return [...groups]
    .flatMap(([tag, { label, questions: members }]): WeakTag[] => {
      const tried = [...members].flatMap((q) => {
        const p = progress[q.id]
        return p && p.attempts > 0 ? [mastery(p, now)] : []
      })
      if (tried.length === 0) return []
      return [
        {
          tag,
          label,
          rate: tried.reduce((a, b) => a + b, 0) / tried.length,
          attempted: tried.length,
          total: members.size,
          questionIds: [...members].map((q) => q.id),
        },
      ]
    })
    .sort((a, b) => a.rate - b.rate || b.attempted - a.attempted || a.label.localeCompare(b.label, 'ko'))
    .slice(0, limit)
}
