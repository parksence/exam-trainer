import type { ExamCounts } from '../lib/srs.ts'

export interface MockSet {
  id: string
  /** 1부터 시작하는 회차 */
  round: number
  questionIds: readonly string[]
}

/** 모든 회차에 똑같이 적용하는 영역별 문항 수 */
export const MOCK_SET_COUNTS: ExamCounts = {
  programming: 8,
  'sql-db': 3,
  'network-security': 4,
  'sw-engineering': 5,
}

/**
 * 회차끼리 문항이 겹치지 않는 고정 모의고사.
 * 응시 기록을 비교할 수 있도록 문항과 순서를 바꾸지 않는다. 난이도와 문제 유형은 회차마다 고르게 나눴다.
 */
export const MOCK_SETS: readonly MockSet[] = [
  {
    id: 'set-1',
    round: 1,
    questionIds: [
      'prog-py-14', 'prog-java-16', 'sw-18', 'prog-c-10', 'prog-java-01',
      'sw-21', 'sec-01', 'sql-09', 'net-02', 'sw-24',
      'net-04', 'sql-12', 'sw-19', 'prog-c-05', 'sw-12',
      'sec-08', 'prog-c-07', 'prog-java-13', 'db-03', 'prog-py-09',
    ],
  },
  {
    id: 'set-2',
    round: 2,
    questionIds: [
      'sw-09', 'sql-11', 'db-02', 'sec-12', 'prog-java-08',
      'sw-23', 'prog-c-12', 'sw-16', 'sec-10', 'prog-c-06',
      'sw-11', 'prog-py-08', 'sql-07', 'net-05', 'prog-java-09',
      'sw-17', 'sec-05', 'prog-py-16', 'prog-java-04', 'prog-c-08',
    ],
  },
  {
    id: 'set-3',
    round: 3,
    questionIds: [
      'prog-c-14', 'sw-13', 'sql-14', 'sec-06', 'prog-c-15',
      'net-03', 'sec-02', 'prog-py-07', 'sw-05', 'prog-java-05',
      'db-01', 'sw-01', 'sql-16', 'sw-04', 'net-08',
      'prog-py-04', 'prog-java-06', 'sw-20', 'prog-c-01', 'prog-java-07',
    ],
  },
  {
    id: 'set-4',
    round: 4,
    questionIds: [
      'prog-c-16', 'sec-07', 'db-09', 'sw-07', 'prog-c-04',
      'prog-java-12', 'prog-py-01', 'prog-py-05', 'sql-10', 'prog-c-02',
      'sql-13', 'sw-25', 'net-01', 'prog-java-15', 'sw-08',
      'sw-15', 'prog-java-11', 'sw-14', 'net-06', 'sec-04',
    ],
  },
  {
    id: 'set-5',
    round: 5,
    questionIds: [
      'net-09', 'prog-c-11', 'sql-01', 'prog-py-15', 'db-08',
      'prog-c-09', 'prog-py-12', 'sw-06', 'sw-03', 'sql-06',
      'prog-java-14', 'sw-10', 'sw-22', 'sec-11', 'sec-03',
      'prog-java-10', 'prog-java-03', 'net-07', 'sw-02', 'prog-c-03',
    ],
  },
]

export const MOCK_SET_BY_ID: ReadonlyMap<string, MockSet> = new Map(MOCK_SETS.map((s) => [s.id, s]))
