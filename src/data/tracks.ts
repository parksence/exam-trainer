import type { CategoryId, CategoryMeta, ExamCounts, ExamTrackConfig, ExamTrackId } from '../types/exam.ts'
import { CATEGORIES, CKA_CATEGORIES, WRITTEN_CATEGORIES } from './categories.ts'

const countsOf = (categories: readonly CategoryMeta[]): ExamCounts =>
  Object.fromEntries(categories.map((c) => [c.id, c.examCount]))

export const TRACKS: Record<ExamTrackId, ExamTrackConfig> = {
  'eip-practical': {
    id: 'eip-practical',
    name: '정보처리기사 실기',
    shortName: '정처기 실기',
    badge: '필답형 20문항 · 150분',
    description: '코드 실행 결과 추적과 SQL, 단답·약술형 대비',
    passScore: 60,
    examDurationMin: 150,
    focusDurationMin: 40,
    categories: CATEGORIES,
    defaultExamCounts: countsOf(CATEGORIES),
    questionTypes: ['code-trace', 'code-blank', 'sql-output', 'calculation', 'short-answer', 'essay'],
    guide: {
      title: '2027~2029년 실기 기준 요약',
      items: [
        '필기는 4과목 80문항으로 바뀌지만 실기 정보처리실무의 출제기준은 그대로입니다.',
        '실기는 필답형 2시간 30분이고 100점 만점에 60점 이상이면 합격입니다. 주요항목은 12개입니다.',
        '2025~2026년 시험은 수험생 복원 기준으로 코드와 SQL이 절반 이상이었습니다.',
      ],
    },
    features: { ncsDomains: true, calcDrill: true, fixedSets: true },
  },
  'eip-written': {
    id: 'eip-written',
    name: '정보처리기사 필기',
    shortName: '정처기 필기',
    badge: '4지선다 80문항 · 120분',
    description: '2027년 개편 4과목, 과목별 과락까지 판정',
    passScore: 60,
    minCategoryScore: 40,
    examDurationMin: 120,
    focusDurationMin: 30,
    categories: WRITTEN_CATEGORIES,
    defaultExamCounts: countsOf(WRITTEN_CATEGORIES),
    examSizes: [
      { total: 80, label: '실전 80문항', minutes: 120 },
      { total: 40, label: '빠른 40문항', minutes: 60 },
      { total: 20, label: '미니 20문항', minutes: 30 },
    ],
    groupedExam: true,
    questionTypes: ['multiple-choice'],
    guide: {
      title: '2027~2029년 필기 기준 요약',
      items: [
        '5과목 100문항에서 4과목 80문항으로 바뀝니다. 과목마다 20문항이고 시험 시간은 2시간입니다.',
        '과목마다 40점 이상이면서 전 과목 평균이 60점 이상이어야 합격입니다.',
        '한 과목이라도 40점(20문항 중 8문항)에 못 미치면 평균이 높아도 과락으로 불합격입니다.',
        '회차별 접수와 시험 날짜는 큐넷 공고에서 확인하세요.',
      ],
    },
    features: { ncsDomains: false, calcDrill: false, fixedSets: false },
  },
  cka: {
    id: 'cka',
    name: 'CKA (Kubernetes 관리자)',
    shortName: 'CKA',
    badge: '실습형 · 120분 · 오픈북',
    description: 'kubectl 명령과 YAML 작성, 장애 진단 대비',
    passScore: 66,
    examDurationMin: 120,
    focusDurationMin: 60,
    categories: CKA_CATEGORIES,
    defaultExamCounts: countsOf(CKA_CATEGORIES),
    examSizes: [
      { total: 20, label: '실전 20문항', minutes: 120 },
      {
        total: 10,
        label: '빠른 10문항',
        minutes: 60,
        // 6:5:4:3:2는 절반으로 나누어떨어지지 않아 문항 수를 직접 정한다.
        counts: { 'cka-troubleshoot': 3, 'cka-arch': 3, 'cka-net': 2, 'cka-workloads': 1, 'cka-storage': 1 },
      },
    ],
    categoryWeights: {
      'cka-troubleshoot': 30,
      'cka-arch': 25,
      'cka-net': 20,
      'cka-workloads': 15,
      'cka-storage': 10,
    },
    questionTypes: ['cli-command', 'yaml-blank', 'short-answer'],
    guide: {
      title: 'CKA 시험 기준 요약',
      items: [
        '2시간 동안 실제 클러스터에 접속해 과제를 푸는 실습 시험이고, 66점 이상이면 합격입니다.',
        '비중은 트러블슈팅 30%, 클러스터 구성 25%, 네트워킹 20%, 워크로드 15%, 스토리지 10%입니다.',
        '시험 중에 Kubernetes 공식 문서를 볼 수 있습니다. 문서에서 예제 YAML을 빨리 찾는 연습도 하세요.',
        '이 화면의 모의고사는 명령과 YAML을 글로 적는 연습입니다. 실제 클러스터 실습을 함께 하세요.',
      ],
    },
    features: {
      ncsDomains: false,
      calcDrill: false,
      fixedSets: false,
      openBookDocs: [
        { label: 'Kubernetes 문서', url: 'https://kubernetes.io/docs/', hud: 'Kubernetes 문서' },
        { label: 'Gateway API 문서', url: 'https://gateway-api.sigs.k8s.io/', hud: 'Gateway API' },
        { label: 'Kubernetes 블로그', url: 'https://kubernetes.io/blog/' },
        { label: 'Helm 문서', url: 'https://helm.sh/docs/', hud: 'Helm' },
      ],
    },
  },
}

export const TRACK_IDS = Object.keys(TRACKS) as ExamTrackId[]
export const DEFAULT_TRACK: ExamTrackId = 'eip-practical'

export const isTrackId = (value: unknown): value is ExamTrackId =>
  typeof value === 'string' && (TRACK_IDS as string[]).includes(value)

const TRACK_OF = new Map(
  TRACK_IDS.flatMap((id) => TRACKS[id].categories.map((c) => [c.id, id] as const)),
)
export const trackOfCategory = (category: CategoryId): ExamTrackId => TRACK_OF.get(category)!
