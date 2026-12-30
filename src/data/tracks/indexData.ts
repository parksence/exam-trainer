// scripts/generate-question-index.mjs가 만든 파일입니다. 직접 고치지 마세요.
import type { QuestionIndex } from '../questions/meta.ts'

export const WRITTEN_INDEX: QuestionIndex = [
  [
    'w-test',
    `wr-sw-01|m2|경계값 분석의 테스트 데이터|경계값 분석,블랙박스 테스트,동치 분할`,
  ],
  [
    'w-design',
    `wr-sw-02|m1|비기능 요구사항 고르기|요구사항,비기능 요구사항`,
  ],
  [
    'w-test',
    `wr-sw-03|m2|V-모델의 단계와 테스트|V-모델,테스트 레벨,인수 테스트`,
  ],
  [
    'w-design',
    `wr-sw-04|m1|스크럼의 회의|애자일,스크럼,스프린트
wr-sw-05|m1|XP의 실천 방법|애자일,XP,리팩터링
wr-sw-06|m2|UML 클래스 관계|UML,합성,클래스 다이어그램
wr-sw-07|m2|UML 행위 다이어그램|UML,행위 다이어그램,구조 다이어그램
wr-sw-08|m1|UI 설계 원칙|UI 설계 원칙,직관성
wr-sw-09|m2|데이터 흐름에 맞는 아키텍처|아키텍처 패턴,파이프-필터,MVC
wr-sw-10|m2|상태 변화를 알리는 패턴|디자인 패턴,Observer,행위 패턴
wr-sw-11|m2|구분값을 넘기는 결합도|결합도,모듈화
wr-sw-12|m2|응집도의 순서|응집도,모듈화
wr-sw-13|m2|팬인과 팬아웃|팬인,팬아웃,모듈화`,
  ],
  [
    'w-dev',
    `wr-sw-14|m2|스택으로 후위 표기식 계산|스택,후위 표기법,자료구조
wr-sw-15|m2|최악에도 빠른 정렬|정렬,시간 복잡도,자료구조
wr-sw-16|m3|순회 결과로 트리 복원|트리,트리 순회,자료구조
wr-sw-17|m2|형상관리의 활동|형상관리,베이스라인
wr-sw-18|m2|DRM의 구성 요소|DRM,패키징,라이선스`,
  ],
  [
    'w-test',
    `wr-sw-19|m3|조건 커버리지와 결정 커버리지|커버리지,화이트박스 테스트,조건 커버리지
wr-sw-20|m2|상향식 통합 테스트|통합 테스트,스텁,드라이버`,
  ],
  [
    'w-sql',
    `wr-db-01|m2|집계 함수와 NULL|집계 함수,NULL,SELECT`,
  ],
  [
    'w-db-design',
    `wr-db-02|m2|데이터 독립성과 3단계 스키마|3단계 스키마,데이터 독립성,DBMS
wr-db-03|m2|데이터베이스 설계 단계|DB 설계,정규화,E-R 다이어그램
wr-db-04|m2|다대다 관계의 변환|E-R 모델,외래키,DB 설계
wr-db-05|m2|카티션 곱의 차수와 카디널리티|릴레이션,차수,카티션 곱,관계대수
wr-db-06|m2|슈퍼키와 후보키|키,후보키,슈퍼키
wr-db-07|m1|무결성 제약조건 구분|무결성,참조 무결성,외래키
wr-db-08|m2|관계대수와 관계해석|관계대수,관계해석
wr-db-09|m2|부분 함수 종속과 정규형|정규화,함수 종속,제2정규형
wr-db-10|m3|결정자와 BCNF|정규화,BCNF,함수 종속
wr-db-11|m1|이상 현상의 종류|이상 현상,정규화`,
  ],
  [
    'w-sql',
    `wr-db-12|m2|WHERE와 HAVING|GROUP BY,HAVING,SELECT`,
  ],
  [
    'w-db-design',
    `wr-db-13|m2|격리 수준과 반복 읽기|격리수준,트랜잭션,동시성 제어
wr-db-14|m3|2단계 로킹의 성질|2PL,로킹,동시성 제어,트랜잭션
wr-db-15|m3|검사점과 회복|회복,REDO,UNDO,검사점
wr-db-16|m1|파티셔닝 방식 고르기|파티셔닝,레인지 파티셔닝`,
  ],
  [
    'w-sql',
    `wr-db-17|m3|LEFT JOIN에서 조건의 위치|OUTER JOIN,LEFT JOIN,집계 함수
wr-db-18|m2|순위 함수의 차이|윈도 함수,RANK,DENSE_RANK`,
  ],
  [
    'w-db-design',
    `wr-db-19|m2|B+ 트리 인덱스|인덱스,B+ 트리
wr-db-20|m3|CAP 정리|CAP 정리,NoSQL,분산 데이터베이스`,
  ],
  [
    'w-lang',
    `wr-prog-01|m3|포인터와 증가 연산자|포인터,증가 연산자,배열
wr-prog-02|m2|static 변수와 지역 변수|static,기억 클래스,함수
wr-prog-03|m2|구조체의 값 전달과 주소 전달|구조체,포인터,값 전달
wr-prog-04|m2|비트 연산자|비트 연산,연산자
wr-prog-05|m3|오버라이딩과 필드 숨김|오버라이딩,필드 숨김,상속
wr-prog-06|m2|예외 처리와 finally|예외처리,finally
wr-prog-07|m3|리스트의 remove 오버로딩|컬렉션,오버로딩,ArrayList
wr-prog-08|m2|슬라이싱과 컴프리헨션|슬라이싱,리스트 컴프리헨션
wr-prog-09|m3|얕은 복사와 참조|얕은 복사,깊은 복사,가변 객체`,
  ],
  [
    'w-algo',
    `wr-prog-10|m1|프로세스 상태 전이|프로세스,상태 전이,운영체제
wr-prog-11|m3|SRT 스케줄링의 평균 대기시간|스케줄링,SRT,대기시간
wr-prog-12|m2|HRN의 우선순위|스케줄링,HRN,운영체제
wr-prog-13|m2|교착상태 예방|교착상태,환형 대기,운영체제
wr-prog-14|m2|LRU 페이지 부재 횟수|페이지 교체,LRU,가상 메모리
wr-prog-15|m2|페이징과 세그먼테이션|가상 메모리,단편화,스래싱
wr-prog-16|m1|chmod의 숫자 권한|chmod,파일 권한,리눅스 명령어`,
  ],
  [
    'w-net',
    `wr-prog-17|m2|TCP의 흐름 제어|TCP,흐름 제어,혼잡 제어
wr-prog-18|m3|CIDR과 브로드캐스트 주소|서브넷팅,CIDR,IP
wr-prog-19|m2|라우팅 프로토콜 구분|라우팅,OSPF,RIP,BGP
wr-prog-20|m1|주소를 바꿔 주는 프로토콜|ARP,네트워크 프로토콜,OSI`,
  ],
  [
    'w-sec',
    `wr-sys-01|m2|전자서명에 쓰는 키|전자서명,비대칭키,부인 방지`,
  ],
  [
    'w-mgmt',
    `wr-sys-02|m1|위험 분석을 되풀이하는 모형|생명주기 모형,나선형 모형,개발 방법론
wr-sys-03|m2|LOC 기법의 노력과 기간|비용 산정,LOC
wr-sys-04|m2|COCOMO의 프로젝트 유형|비용 산정,COCOMO
wr-sys-05|m2|기능점수의 측정 대상|비용 산정,기능점수
wr-sys-06|m3|임계 경로 구하기|CPM,임계 경로,일정 관리
wr-sys-07|m2|CMMI의 성숙도 단계|CMMI,테일러링,SPICE`,
  ],
  [
    'w-infra',
    `wr-sys-08|m1|클라우드 서비스 유형|클라우드,PaaS,IaaS,SaaS
wr-sys-09|m2|컨테이너와 가상 머신|컨테이너,가상화,Kubernetes
wr-sys-10|m2|SDN의 구조|SDN,NFV,네트워크 신기술
wr-sys-11|m1|현실을 본뜬 가상 모델|디지털 트윈,엣지 컴퓨팅,신기술
wr-sys-12|m2|RPO와 RTO|RPO,RTO,재해 복구,고가용성
wr-sys-13|m2|RAID 5의 용량과 내결함성|RAID,패리티,고가용성`,
  ],
  [
    'w-sec',
    `wr-sys-14|m1|보안 3요소와 침해|보안 3요소,가용성,DDoS
wr-sys-15|m2|SQL 삽입 공격의 방어|SQL 삽입,시큐어 코딩,입력값 검증
wr-sys-16|m3|CSRF의 특징|CSRF,XSS,웹 보안
wr-sys-17|m2|공급망 공격과 SBOM|SBOM,공급망 보안
wr-sys-18|m2|필요한 암호 키의 수|대칭키,비대칭키,암호화
wr-sys-19|m3|벨-라파듈라 모델의 규칙|접근통제,벨-라파듈라,MAC
wr-sys-20|m2|안전한 오류 처리|시큐어 코딩,오류 처리`,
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
