import type { CategoryId, CategoryMeta, PracticalCategoryId, Subcategory } from '../types/exam.ts'

/** 정보처리기사 실기의 영역 */
export const CATEGORIES: Array<CategoryMeta & { id: PracticalCategoryId }> = [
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

/** 2027년부터 적용하는 정보처리기사 필기 4과목. 과목마다 20문항, 25점이다. */
export const WRITTEN_CATEGORIES: CategoryMeta[] = [
  {
    id: 'w-sw-dev',
    label: '소프트웨어 개발',
    description: '요구사항과 설계, 통합 구현, 애플리케이션 테스트',
    subcategories: ['w-design', 'w-dev', 'w-test'],
    examCount: 20,
  },
  {
    id: 'w-db',
    label: '데이터베이스 구축',
    description: 'SQL 작성과 응용, 논리·물리 데이터베이스 설계',
    subcategories: ['w-sql', 'w-db-design'],
    examCount: 20,
  },
  {
    id: 'w-prog',
    label: '프로그래밍 언어 활용',
    description: 'C, Java, Python 실행 결과, 운영체제, 네트워크',
    subcategories: ['w-lang', 'w-algo', 'w-net'],
    examCount: 20,
  },
  {
    id: 'w-sys-mgmt',
    label: '정보시스템 구축관리',
    description: '개발 방법론과 비용·일정, 클라우드와 신기술, 정보보안',
    subcategories: ['w-mgmt', 'w-infra', 'w-sec'],
    examCount: 20,
  },
]

/** CNCF가 공개한 CKA 커리큘럼의 5개 도메인. 비중은 30:25:20:15:10이다. */
export const CKA_CATEGORIES: CategoryMeta[] = [
  {
    id: 'cka-troubleshoot',
    label: '트러블슈팅',
    description: '클러스터와 노드, 파드 로그, 서비스와 네트워크 장애 진단',
    subcategories: ['cka-debug'],
    examCount: 6,
  },
  {
    id: 'cka-arch',
    label: '클러스터 구성',
    description: 'kubeadm 설치와 업그레이드, RBAC, etcd, Helm과 Kustomize',
    subcategories: ['cka-cluster', 'cka-rbac', 'cka-etcd'],
    examCount: 5,
  },
  {
    id: 'cka-net',
    label: '서비스·네트워킹',
    description: 'Service, NetworkPolicy, Gateway API, Ingress, CoreDNS',
    subcategories: ['cka-network', 'cka-gateway'],
    examCount: 4,
  },
  {
    id: 'cka-workloads',
    label: '워크로드·스케줄링',
    description: '롤링 업데이트와 롤백, ConfigMap과 Secret, 오토스케일링, 스케줄링',
    subcategories: ['cka-workload', 'cka-schedule'],
    examCount: 3,
  },
  {
    id: 'cka-storage',
    label: '스토리지',
    description: 'StorageClass와 동적 프로비저닝, PV와 PVC, 접근 모드',
    subcategories: ['cka-storage'],
    examCount: 2,
  },
]

export const ALL_CATEGORIES: readonly CategoryMeta[] = [
  ...CATEGORIES,
  ...WRITTEN_CATEGORIES,
  ...CKA_CATEGORIES,
]

export const CATEGORY_BY_ID = Object.fromEntries(ALL_CATEGORIES.map((c) => [c.id, c])) as Record<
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
  'w-design': '요구사항·설계',
  'w-dev': '구현·자료구조',
  'w-test': '테스트',
  'w-sql': 'SQL',
  'w-db-design': 'DB 설계',
  'w-lang': '언어 문법',
  'w-algo': '운영체제',
  'w-net': '네트워크',
  'w-sec': '정보보안',
  'w-infra': '인프라·신기술',
  'w-mgmt': '개발 관리',
  'cka-debug': '장애 진단',
  'cka-cluster': '클러스터 관리',
  'cka-rbac': 'RBAC',
  'cka-etcd': 'etcd',
  'cka-network': '네트워크 정책',
  'cka-gateway': 'Gateway·Ingress',
  'cka-workload': '워크로드',
  'cka-schedule': '스케줄링',
  'cka-storage': '볼륨·스토리지',
}
