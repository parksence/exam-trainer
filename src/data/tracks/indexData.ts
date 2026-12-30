// scripts/generate-question-index.mjs가 만든 파일입니다. 직접 고치지 마세요.
import type { QuestionIndex } from '../questions/meta.ts'

export const WRITTEN_INDEX: QuestionIndex = [
  [
    'w-test',
    `wr-sw-01|m2|경계값 분석의 테스트 데이터|경계값 분석,블랙박스 테스트,동치 분할`,
  ],
  [
    'w-sql',
    `wr-db-01|m2|집계 함수와 NULL|집계 함수,NULL,SELECT`,
  ],
  [
    'w-lang',
    `wr-prog-01|m3|포인터와 증가 연산자|포인터,증가 연산자,배열`,
  ],
  [
    'w-sec',
    `wr-sys-01|m2|전자서명에 쓰는 키|전자서명,비대칭키,부인 방지`,
  ],
]

export const CKA_INDEX: QuestionIndex = [
  [
    'cka-debug',
    `cka-ts-01|k1|재시작한 컨테이너의 직전 로그|kubectl logs,CrashLoopBackOff,트러블슈팅`,
  ],
  [
    'cka-rbac',
    `cka-arch-01|k2|파드 조회 전용 Role 만들기|RBAC,Role,kubectl create`,
  ],
  [
    'cka-network',
    `cka-net-01|y2|프런트엔드만 DB에 접속하게 하기|NetworkPolicy,podSelector,네트워크 정책`,
  ],
  [
    'cka-workload',
    `cka-wl-01|k2|특정 리비전으로 롤백|Deployment,롤백,kubectl rollout`,
  ],
  [
    'cka-storage',
    `cka-st-01|a2|파드가 뜰 때까지 볼륨 연결 미루기|StorageClass,PVC,동적 프로비저닝`,
  ],
]
