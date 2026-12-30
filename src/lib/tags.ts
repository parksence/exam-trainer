import type { Flashcard, Question } from '../types/exam.ts'

const fold = (tag: string) => tag.normalize('NFKC').toLowerCase().replace(/[\s\-_/·]/g, '')

/** 문제의 세부 태그를 암기 카드가 쓰는 대표 태그로 묶는다. */
const TOPICS: Record<string, string[]> = {
  포인터: ['배열 포인터', '이중 포인터'],
  문자열: ['널 문자'],
  오버라이딩: ['동적 바인딩', '필드 숨김'],
  생성자: ['this', 'super'],
  예외처리: ['예외 처리', 'finally', 'try-catch'],
  슬라이싱: ['음수 인덱스'],
  SELECT: ['GROUP BY', 'HAVING', 'ORDER BY'],
  DCL: ['GRANT', 'REVOKE'],
  정규화: ['BCNF', '함수 종속'],
  트랜잭션: ['ACID'],
  격리수준: ['격리 수준', '팬텀 리드'],
  관계대수: ['Division'],
  IP: ['서브넷팅', 'CIDR', 'FLSM', 'VLSM'],
  TCP: ['혼잡 제어', 'Slow Start', '3-Way Handshake'],
  DoS: ['SYN Flooding', 'Smurfing', 'Land Attack', 'DDoS'],
  암호화: ['RSA', 'ECC', '대칭키', '비대칭키'],
  커버리지: ['화이트박스 테스트'],
  스케줄링: ['SJF', 'SRT', 'HRN', 'RR', '대기시간'],
  '가상 메모리': ['페이지 교체'],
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
