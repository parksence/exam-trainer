/** 실기 출제기준의 주요항목. 내장 문제와 암기 카드를 빠짐없이 한 항목에만 넣는다. */
export interface NcsDomain {
  id: string
  label: string
  /** 이 항목에서 주로 묻는 내용 */
  summary: string
  questionIds: readonly string[]
  cardIds: readonly string[]
}

/** 'sql', 1, 3 → sql-01, sql-02, sql-03 */
const range = (prefix: string, from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}-${String(from + i).padStart(2, '0')}`)
const pick = (prefix: string, ...numbers: number[]): string[] =>
  numbers.flatMap((n) => range(prefix, n, n))

export const NCS_DOMAINS: readonly NcsDomain[] = [
  {
    id: 'ncs-01',
    label: '요구사항 확인',
    summary: '요구공학, 애자일, UML',
    questionIds: pick('sw', 8, 11, 20, 25),
    cardIds: pick('card-sw', 20, 21),
  },
  {
    id: 'ncs-02',
    label: '데이터 입출력 구현',
    summary: '데이터 모델링, 정규화, 키와 무결성, 관계대수',
    questionIds: pick('db', 1, 4, 5, 6, 7, 9),
    cardIds: pick('card-db', 6, 9, 10, 11, 14, 16),
  },
  {
    id: 'ncs-03',
    label: '통합 구현',
    summary: '시스템 연계, EAI',
    questionIds: pick('sec', 8),
    cardIds: pick('card-sw', 16),
  },
  {
    id: 'ncs-04',
    label: '서버프로그램 구현',
    summary: '공통 모듈의 결합도와 응집도, 디자인 패턴',
    questionIds: pick('sw', 1, 2, 3, 4, 18, 21),
    cardIds: range('card-sw', 1, 6),
  },
  {
    id: 'ncs-05',
    label: '인터페이스 구현',
    summary: 'JSON, XML, REST, 인터페이스 보안',
    questionIds: [...pick('sw', 23), ...pick('sec', 6)],
    cardIds: [],
  },
  {
    id: 'ncs-06',
    label: '화면 설계',
    summary: 'UI 유형과 설계 원칙',
    questionIds: pick('sw', 22),
    cardIds: [],
  },
  {
    id: 'ncs-07',
    label: '애플리케이션 테스트 관리',
    summary: '테스트 기법, 커버리지, 통합 테스트',
    questionIds: pick('sw', 5, 6, 7, 12, 17),
    cardIds: pick('card-sw', 7, 8, 18),
  },
  {
    id: 'ncs-08',
    label: 'SQL 응용',
    summary: 'DDL, DML, DCL, 조인, 트랜잭션',
    questionIds: [...range('sql', 1, 16), ...pick('db', 2, 3, 8)],
    cardIds: pick('card-db', 1, 2, 3, 4, 5, 7, 8, 12, 13, 15),
  },
  {
    id: 'ncs-09',
    label: '소프트웨어 개발 보안 구축',
    summary: '공격 기법, 암호화, 접근통제',
    questionIds: [...pick('sec', 1, 2, 3, 4, 5, 7, 10, 11, 12), ...pick('net', 9)],
    cardIds: pick('card-net', 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19),
  },
  {
    id: 'ncs-10',
    label: '프로그래밍 언어 활용',
    summary: 'C, Java, Python 코드 해석과 빈칸',
    questionIds: [...range('prog-c', 1, 16), ...range('prog-java', 1, 16), ...range('prog-py', 1, 16)],
    cardIds: range('card-prog', 1, 20),
  },
  {
    id: 'ncs-11',
    label: '응용 SW 기초 기술 활용',
    summary: '네트워크, 운영체제, 자료구조',
    questionIds: [...range('net', 1, 8), ...pick('sw', 9, 10, 13, 14, 15, 16, 19)],
    cardIds: [...pick('card-net', 1, 2, 3, 4, 5, 6, 12), ...pick('card-sw', 9, 10, 11, 12, 13, 14, 15, 19)],
  },
  {
    id: 'ncs-12',
    label: '제품소프트웨어 패키징',
    summary: 'DRM, 릴리스 노트, 형상관리',
    questionIds: pick('sw', 24),
    cardIds: pick('card-sw', 17),
  },
]

export const NCS_BY_ID: ReadonlyMap<string, NcsDomain> = new Map(NCS_DOMAINS.map((d) => [d.id, d]))

const DOMAIN_OF = new Map(
  NCS_DOMAINS.flatMap((d) => [...d.questionIds, ...d.cardIds].map((id) => [id, d.id] as const)),
)

/** 문제나 카드가 속한 주요항목의 id. 직접 만든 문제는 항목이 없다. */
export const ncsDomainOf = (id: string): string | undefined => DOMAIN_OF.get(id)
