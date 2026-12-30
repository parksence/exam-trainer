// scripts/generate-question-index.mjs가 만든 파일입니다. 직접 고치지 마세요.
import type { Subcategory } from '../../types/exam.ts'

/** 이어진 세부 과목마다 "id|유형 난이도|제목|태그"를 한 줄씩 적는다. 읽는 쪽은 meta.ts이다. */
export const INDEX: ReadonlyArray<readonly [Subcategory, string]> = [
  [
    'c',
    `prog-c-01|t3|배열 포인터와 포인터 연산|포인터,배열 포인터,2차원 배열
prog-c-02|t2|구조체 포인터와 연결 리스트|구조체,포인터,연결 리스트
prog-c-03|t2|분기가 있는 재귀함수|재귀함수
prog-c-04|t2|static 지역변수와 자동 지역변수|static,지역변수,변수 수명
prog-c-05|t2|비트 연산과 시프트 우선순위|비트 연산,시프트,연산자 우선순위
prog-c-06|t2|문자열 포인터와 널 문자|문자열,포인터,널 문자
prog-c-07|t3|이중 포인터와 swap|이중 포인터,swap,값에 의한 호출
prog-c-08|t1|break가 빠진 switch|switch,fall-through,반복문
prog-c-09|t3|동적 메모리 할당과 포인터 이동|동적 메모리,malloc,포인터
prog-c-10|t2|공용체와 구조체의 메모리 차이|공용체,구조체,sizeof
prog-c-11|t3|함수 포인터 배열과 콜백|함수 포인터,콜백,배열
prog-c-12|t3|이진 트리의 전위 순회와 후위 순회|이진 트리,트리 순회,재귀함수,구조체,포인터,최신기출경향
prog-c-13|t2|포인터 배열과 소수점 출력|포인터 배열,포인터,형변환,printf,최신기출경향
prog-c-14|b2|구조체 포인터와 값 교환의 빈칸|포인터,구조체,swap,코드 빈칸
prog-c-15|b2|동적 배열의 할당과 해제 빈칸|동적 메모리,malloc,sizeof,반복문,코드 빈칸
prog-c-16|b3|재귀로 1인 비트 세기의 빈칸|재귀함수,비트 연산,시프트,코드 빈칸`,
  ],
  [
    'java',
    `prog-java-01|t3|오버라이딩과 필드·static 메서드 숨김|상속,오버라이딩,동적 바인딩,필드 숨김
prog-java-02|t3|생성자 호출 순서와 this()|생성자,this,super,상속
prog-java-03|t2|static 변수 공유|static,클래스 변수,인스턴스 변수
prog-java-04|t3|try-catch-finally와 반환값|예외처리,finally,return
prog-java-05|t2|문자열 비교와 연결|String,equals,상수 풀
prog-java-06|t3|인터페이스 default 메서드와 추상클래스|인터페이스,추상클래스,default 메서드,람다
prog-java-07|t2|배열 참조 전달과 재귀 합계|배열,참조 전달,재귀함수
prog-java-08|t2|증감연산자와 단락평가|증감연산자,단락평가,논리연산자
prog-java-09|t3|제네릭 클래스와 HashMap 집계|제네릭,컬렉션,HashMap,ArrayList
prog-java-10|t2|Deque로 만든 스택과 큐|스택,큐,Deque,컬렉션
prog-java-11|t3|스레드의 join과 스트림|스레드,join(),람다,스트림
prog-java-12|t3|2차원 배열의 clone과 참조 공유|얕은 복사,clone(),2차원 배열,참조 전달,최신기출경향
prog-java-13|t2|enum의 생성자, values()와 switch|enum,생성자,switch,최신기출경향
prog-java-14|b2|상속과 인터페이스 구현의 빈칸|상속,인터페이스,추상클래스,super,코드 빈칸
prog-java-15|b3|HashSet의 중복 판단 메서드 빈칸|equals,컬렉션,오버라이딩,HashSet,코드 빈칸
prog-java-16|b2|예외 처리와 배열 순회의 빈칸|예외처리,배열,반복문,코드 빈칸`,
  ],
  [
    'python',
    `prog-py-01|t2|음수 인덱스와 스텝 슬라이싱|슬라이싱,음수 인덱스
prog-py-02|t2|중첩 리스트 컴프리헨션|리스트 컴프리헨션,enumerate,2차원 리스트
prog-py-03|t2|딕셔너리와 집합 연산|딕셔너리,집합
prog-py-04|t3|가변 기본인자와 참조 공유|기본인자,참조,얕은 복사
prog-py-05|t1|문자열 메서드|문자열,split,join,replace
prog-py-06|t2|lambda, map, filter|lambda,map,filter,sorted
prog-py-07|t3|클래스 변수와 인스턴스 변수|클래스 변수,인스턴스 변수
prog-py-08|t2|언패킹과 중첩 반복문|언패킹,zip,중첩 반복문,continue
prog-py-09|t3|스택으로 괄호 짝 검사|스택,Deque,괄호 검사
prog-py-10|t3|제너레이터와 데코레이터|제너레이터,데코레이터,yield
prog-py-11|t3|클래스 상속과 super()|상속,super,오버라이딩
prog-py-12|t3|중첩 리스트의 얕은 복사와 깊은 복사|얕은 복사,깊은 복사,deepcopy,2차원 리스트,최신기출경향
prog-py-13|t2|enumerate와 items(), 튜플 언패킹|enumerate,딕셔너리,언패킹,튜플,최신기출경향
prog-py-14|b2|슬라이싱 간격과 문자열 결합의 빈칸|슬라이싱,문자열,join,코드 빈칸
prog-py-15|b2|컴프리헨션 조건과 정렬 기준의 빈칸|lambda,리스트 컴프리헨션,sorted,코드 빈칸
prog-py-16|b3|깊은 복사와 부모 생성자의 빈칸|deepcopy,깊은 복사,super,enumerate,상속,코드 빈칸`,
  ],
  [
    'sql',
    `sql-01|s2|WHERE, GROUP BY, HAVING, ORDER BY|GROUP BY,HAVING,ORDER BY
sql-02|s3|LEFT OUTER JOIN과 NULL 처리|OUTER JOIN,NULL,COALESCE
sql-03|s2|COUNT(*)와 COUNT(열)의 차이|집계 함수,NULL,DISTINCT
sql-04|s3|ALL, EXISTS, NOT IN 서브쿼리|서브쿼리,ALL,EXISTS,NOT IN,NULL
sql-05|a2|GRANT 권한 부여|DCL,GRANT,REVOKE
sql-06|a2|인덱스 생성과 뷰 삭제|DDL,인덱스,뷰,CASCADE
sql-07|s2|UNION과 UNION ALL|UNION,UNION ALL,집합 연산
sql-08|s3|SAVEPOINT와 부분 ROLLBACK|DML,ROLLBACK,SAVEPOINT,트랜잭션
sql-09|s3|윈도 함수의 순위 비교|윈도 함수,RANK,DENSE_RANK,ROW_NUMBER
sql-10|a2|CREATE TABLE의 제약조건|CREATE TABLE,제약조건,외래키
sql-11|a2|조건부 UPDATE문 작성|UPDATE,DML,WHERE
sql-12|a2|GROUP BY와 HAVING 조건 작성|GROUP BY,HAVING,집계 함수
sql-13|s3|LEFT OUTER JOIN과 IS NULL로 구하는 차집합|OUTER JOIN,LEFT JOIN,차집합,NULL,최신기출경향
sql-14|s2|RIGHT OUTER JOIN과 LIKE 조건|OUTER JOIN,RIGHT JOIN,LIKE,NULL,최신기출경향
sql-15|s3|부서 평균과 비교하는 상관 서브쿼리|서브쿼리,상관 서브쿼리,집계 함수,ORDER BY,최신기출경향
sql-16|a2|CREATE DOMAIN과 이름 붙인 제약조건|CREATE DOMAIN,제약조건,외래키,최신기출경향`,
  ],
  [
    'db-theory',
    `db-01|a3|정규형 판별|정규화,BCNF,함수 종속
db-02|a3|검사점 회복의 REDO와 UNDO|트랜잭션,회복,REDO,UNDO,검사점
db-03|a2|트랜잭션 특성과 격리수준 이상 현상|트랜잭션,ACID,격리수준,팬텀 리드
db-04|a1|무결성 제약조건|무결성,외래키
db-05|c2|관계대수 나누기 연산|관계대수,Division
db-06|a1|키의 종류|키,대체키,슈퍼키
db-07|e2|정규화의 목적과 이상 현상|정규화,이상 현상
db-08|e3|트랜잭션의 ACID와 회복|트랜잭션,ACID,회복,REDO,UNDO
db-09|a2|데이터베이스 설계 단계와 산출물|DB 설계,E-R 다이어그램,정규화,최신기출경향`,
  ],
  [
    'network',
    `net-01|c2|CIDR 주소 범위 계산|서브넷팅,CIDR
net-02|c3|FLSM 서브넷 분할|서브넷팅,FLSM
net-03|a1|라우팅 프로토콜 식별|라우팅,OSPF,RIP,BGP
net-04|c2|TCP 3-Way Handshake 번호 계산|TCP,3-Way Handshake
net-05|c3|TCP 혼잡 제어 윈도우 계산|TCP,혼잡 제어,Slow Start
net-06|a1|인터넷 계층 프로토콜|ARP,ICMP,TCP/IP
net-07|a2|OSI 7계층의 장비와 프로토콜|OSI 7계층,네트워크 장비,라우팅
net-08|e2|TCP와 UDP의 차이|TCP,UDP`,
  ],
  [
    'security',
    `net-09|c2|유닉스 파일 권한의 8진수 계산|chmod,umask,파일 권한,접근통제,최신기출경향
sec-01|a2|웹 취약점 구분|XSS,CSRF,SQL Injection
sec-02|a2|서비스 거부 공격 구분|DoS,Smurfing,Land Attack,SYN Flooding
sec-03|a1|암호화 알고리즘 분류|암호화,RSA,ECC,대칭키,해시
sec-04|a2|접근통제 정책|접근통제,MAC,RBAC,DAC
sec-05|a1|연결 가로채기 공격|세션 하이재킹,스니핑,스푸핑
sec-06|a2|네트워크 계층 보안 프로토콜|IPSec,AH,ESP,TLS
sec-07|e2|SQL Injection의 원인과 방어|SQL Injection,입력값 검증
sec-08|a2|SSO, EAI, 형상관리 용어|SSO,EAI,형상관리,베이스라인
sec-10|a2|실행 틈을 노리는 공격과 길목을 노리는 공격|레이스 컨디션,심볼릭 링크,워터링 홀,최신기출경향
sec-11|a2|공급망 보안 명세서와 침입 은닉 도구|SBOM,공급망 보안,루트킷,최신기출경향
sec-12|a2|블록 암호 알고리즘 구분|블록 암호,대칭키,IDEA,Skipjack,AES,ARIA,최신기출경향`,
  ],
  [
    'sw-design',
    `sw-01|a2|결합도 유형 구분|결합도,모듈화
sw-02|a2|응집도 유형 구분|응집도,모듈화`,
  ],
  [
    'design-pattern',
    `sw-03|a1|상태 변화 통지 패턴|디자인 패턴,행위 패턴,Observer
sw-04|a2|비슷한 구조 패턴 구분|디자인 패턴,구조 패턴,Proxy,Decorator`,
  ],
  [
    'testing',
    `sw-05|c1|McCabe 순환복잡도|순환복잡도,화이트박스 테스트
sw-06|a3|화이트박스 커버리지 판별|화이트박스 테스트,커버리지
sw-07|a1|블랙박스 테스트 기법|블랙박스 테스트,경계값 분석,동치 분할`,
  ],
  [
    'sw-design',
    `sw-08|a2|UML 클래스 관계|UML,클래스 다이어그램,합성`,
  ],
  [
    'os-algo',
    `sw-09|c3|FIFO와 LRU 페이지 부재 횟수|페이지 교체,FIFO,LRU
sw-10|c3|SJF와 SRT 평균 대기시간|스케줄링,SJF,SRT,대기시간`,
  ],
  [
    'sw-design',
    `sw-11|a1|스크럼 이벤트|애자일,스크럼,XP`,
  ],
  [
    'testing',
    `sw-12|a1|통합 테스트의 임시 모듈|통합 테스트,스텁,드라이버`,
  ],
  [
    'os-algo',
    `sw-13|c3|HRN 스케줄링 순서와 평균 반환시간|스케줄링,HRN,반환시간
sw-14|c3|라운드 로빈 평균 대기시간|스케줄링,RR,대기시간
sw-15|a2|교착상태의 조건과 회피|교착상태,은행원 알고리즘
sw-16|a2|RAID 레벨 구분|RAID,스트라이핑,미러링,패리티`,
  ],
  [
    'testing',
    `sw-17|e2|화이트박스 테스트와 블랙박스 테스트|화이트박스 테스트,블랙박스 테스트,경계값 분석`,
  ],
  [
    'sw-design',
    `sw-18|e2|결합도와 응집도의 설계 원칙|결합도,응집도,모듈화`,
  ],
  [
    'os-algo',
    `sw-19|c2|이진 트리의 세 가지 순회|이진 트리,트리 순회,최신기출경향`,
  ],
  [
    'sw-design',
    `sw-20|a2|UML 패키지 다이어그램의 의존 관계|UML,패키지 다이어그램,최신기출경향`,
  ],
  [
    'design-pattern',
    `sw-21|a2|GoF 생성 패턴 구분|디자인 패턴,생성 패턴,Factory Method,Builder,Abstract Factory,최신기출경향`,
  ],
  [
    'sw-design',
    `sw-22|a2|UI의 유형과 설계 원칙|UI,화면 설계,NUI
sw-23|a2|인터페이스 데이터 형식과 연계 기술|인터페이스 구현,JSON,XML,REST,TLS
sw-24|a2|DRM 구성 요소와 배포 문서|DRM,패키징,릴리스 노트
sw-25|a2|요구공학의 개발 절차|요구공학,요구사항 분석,요구사항 명세`,
  ],
]
