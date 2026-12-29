import type { CategoryId, CategoryMeta, Question, Subcategory } from '../../types/exam.ts'
import { networkSecurityQuestions } from './networkSecurity.ts'
import { programmingQuestions } from './programming.ts'
import { sqlDbQuestions } from './sqlDb.ts'
import { swEngineeringQuestions } from './swEngineering.ts'

export const QUESTIONS: Question[] = [
  ...programmingQuestions,
  ...sqlDbQuestions,
  ...networkSecurityQuestions,
  ...swEngineeringQuestions,
]

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'programming',
    label: '프로그래밍 언어',
    description: 'C, Java, Python 코드의 실행 결과 추적',
    subcategories: ['c', 'java', 'python'],
    examCount: 8,
  },
  {
    id: 'sql-db',
    label: 'SQL·데이터베이스',
    description: 'SQL 실행 결과와 정규화, 트랜잭션, 키, 무결성',
    subcategories: ['sql', 'db-theory'],
    examCount: 3,
  },
  {
    id: 'network-security',
    label: '네트워크·정보보안',
    description: '서브넷 계산, 프로토콜, 공격 기법, 암호화, 접근통제',
    subcategories: ['network', 'security'],
    examCount: 4,
  },
  {
    id: 'sw-engineering',
    label: 'SW공학·운영체제',
    description: '결합도와 응집도, 디자인 패턴, 테스트, 페이지 교체와 스케줄링',
    subcategories: ['design-pattern', 'testing', 'os-algo', 'sw-design'],
    examCount: 5,
  },
]

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  CategoryMeta
>

export const SUBCATEGORY_LABELS: Record<Subcategory, string> = {
  c: 'C',
  java: 'Java',
  python: 'Python',
  sql: 'SQL',
  'db-theory': 'DB 이론',
  network: '네트워크',
  security: '정보보안',
  'design-pattern': '디자인 패턴',
  testing: '테스트',
  'os-algo': '운영체제 알고리즘',
  'sw-design': 'SW 설계·공학',
}
