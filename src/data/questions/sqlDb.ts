import type { Question } from '../../types/exam.ts'

const common = { category: 'sql-db', source: 'builtin' } as const

const OUTPUT_RULE = '열 이름은 쓰지 말고, 한 행을 한 줄에 쓰며 열 사이는 공백 한 칸으로 구분하시오.'

export const sqlDbQuestions: Question[] = [
  {
    ...common,
    id: 'sql-01',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 2,
    title: 'WHERE, GROUP BY, HAVING, ORDER BY',
    prompt: `다음 EMP 테이블에 SQL문을 실행한 결과를 쓰시오. ${OUTPUT_RULE}

[EMP]
| NAME | DEPT | SAL |
|------|------|-----|
| A    | HR   | 300 |
| B    | HR   | 500 |
| C    | IT   | 400 |
| D    | IT   | 600 |
| E    | IT   | 200 |
| F    | PR   | 700 |`,
    code: {
      language: 'sql',
      content: `SELECT DEPT, COUNT(*) AS CNT, SUM(SAL) AS TOTAL
  FROM EMP
 WHERE SAL >= 300
 GROUP BY DEPT
HAVING COUNT(*) >= 2
 ORDER BY TOTAL DESC;`,
    },
    answers: ['IT 2 1000\nHR 2 800'],
    matchMode: 'exact-multiline',
    hints: ['FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY', 'WHERE로 행을 먼저 지운 뒤에 그룹별 개수를 센다.'],
    explanation:
      'WHERE에서 급여가 200인 E가 먼저 제외된다. 남은 행을 묶으면 HR은 2명에 800, IT는 2명에 1000, PR은 1명에 700이다. HAVING에서 1명뿐인 PR이 빠지고, 합계 내림차순으로 IT, HR 순서로 출력된다.',
    traceSteps: [
      { line: 3, title: 'WHERE', state: 'E(200) 제외, 5행 남음' },
      { line: 4, title: 'GROUP BY', state: 'HR(2명, 800), IT(2명, 1000), PR(1명, 700)' },
      { line: 5, title: 'HAVING', state: 'PR 제외' },
      { line: 6, title: 'ORDER BY', state: 'IT 1000, HR 800' },
    ],
    tags: ['GROUP BY', 'HAVING', 'ORDER BY'],
  },
  {
    ...common,
    id: 'sql-02',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 3,
    title: 'LEFT OUTER JOIN과 NULL 처리',
    prompt: `다음 두 테이블에 SQL문을 실행한 결과를 쓰시오. ${OUTPUT_RULE}

[CUSTOMER]
| ID | NAME |
|----|------|
| 1  | AN   |
| 2  | BO   |
| 3  | CY   |

[ORDERS]
| OID | CID | AMOUNT |
|-----|-----|--------|
| 11  | 1   | 100    |
| 12  | 1   | 200    |
| 13  | 3   | NULL   |`,
    code: {
      language: 'sql',
      content: `SELECT C.NAME, COUNT(O.OID) AS CNT, COALESCE(SUM(O.AMOUNT), 0) AS TOTAL
  FROM CUSTOMER C LEFT OUTER JOIN ORDERS O
    ON C.ID = O.CID
 GROUP BY C.NAME
 ORDER BY C.NAME;`,
    },
    answers: ['AN 2 300\nBO 0 0\nCY 1 0'],
    matchMode: 'exact-multiline',
    hints: ['왼쪽 테이블의 행은 모두 유지', '주문이 없는 BO와 금액이 NULL인 CY를 구분한다. COUNT(열)은 그 열이 NULL인 행을 세지 않는다.'],
    explanation:
      'LEFT OUTER JOIN이므로 주문이 없는 BO도 OID와 AMOUNT가 NULL인 행으로 남아 개수는 0이다. CY는 주문 행이 있어 OID는 세지만 AMOUNT가 NULL이라 합계가 NULL이 되고 COALESCE가 0으로 바꾼다.',
    traceSteps: [
      { line: 2, title: '조인 결과', state: 'AN-11-100, AN-12-200, BO-NULL-NULL, CY-13-NULL' },
      { line: 4, title: 'AN 그룹', state: 'COUNT = 2, SUM = 300' },
      { line: 4, title: 'BO 그룹', state: 'COUNT = 0, SUM = NULL → 0' },
      { line: 4, title: 'CY 그룹', state: 'COUNT = 1, SUM = NULL → 0' },
    ],
    tags: ['OUTER JOIN', 'NULL', 'COALESCE'],
  },
  {
    ...common,
    id: 'sql-03',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 2,
    title: 'COUNT(*)와 COUNT(열)의 차이',
    prompt: `다음 SCORE 테이블에 SQL문을 실행한 결과를 쓰시오. ${OUTPUT_RULE}

[SCORE]
| ID | POINT |
|----|-------|
| 1  | 10    |
| 2  | NULL  |
| 3  | 30    |
| 4  | 10    |
| 5  | 30    |`,
    code: {
      language: 'sql',
      content: `SELECT COUNT(*), COUNT(POINT), COUNT(DISTINCT POINT), AVG(POINT)
  FROM SCORE;`,
    },
    answers: ['5 4 2 20', '5 4 2 20.0'],
    matchMode: 'exact-multiline',
    hints: ['집계 함수와 NULL', 'COUNT(*)만 NULL이 있는 행을 센다. AVG의 분모가 몇인지 확인한다.'],
    explanation:
      'COUNT(*)는 전체 행 5, COUNT(POINT)는 NULL을 뺀 4, COUNT(DISTINCT POINT)는 10과 30의 2이다. AVG도 NULL 행을 제외하므로 80을 5가 아닌 4로 나눠 20이다.',
    traceSteps: [
      { line: 1, title: 'COUNT(*)', state: '모든 행 = 5' },
      { line: 1, title: 'COUNT(POINT)', state: '10, 30, 10, 30 = 4' },
      { line: 1, title: 'COUNT(DISTINCT POINT)', state: '{10, 30} = 2' },
      { line: 1, title: 'AVG(POINT)', state: '80 / 4 = 20' },
    ],
    tags: ['집계 함수', 'NULL', 'DISTINCT'],
  },
  {
    ...common,
    id: 'sql-04',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 3,
    title: 'ALL, EXISTS, NOT IN 서브쿼리',
    prompt: `다음 EMP 테이블에 SQL문 3개를 차례로 실행한 결과를 한 줄에 하나씩 쓰시오. (MGR은 관리자의 ID)

[EMP]
| ID | MGR  | SAL |
|----|------|-----|
| 1  | NULL | 900 |
| 2  | 1    | 500 |
| 3  | 1    | 700 |
| 4  | 2    | 400 |`,
    code: {
      language: 'sql',
      content: `SELECT COUNT(*) FROM EMP
 WHERE SAL > ALL (SELECT SAL FROM EMP WHERE MGR = 1);

SELECT COUNT(*) FROM EMP E
 WHERE EXISTS (SELECT 1 FROM EMP M WHERE M.MGR = E.ID);

SELECT COUNT(*) FROM EMP
 WHERE ID NOT IN (SELECT MGR FROM EMP);`,
    },
    answers: ['1\n2\n0'],
    matchMode: 'exact-multiline',
    hints: ['NOT IN과 NULL의 함정', 'ALL은 최댓값보다 큰지 확인하는 것과 같다. NOT IN 목록에 NULL이 있으면 결과가 참이 될 수 없다.'],
    explanation:
      '첫 문장은 500과 700보다 모두 큰 행을 찾으므로 900 하나이다. ANY였다면 500보다 크기만 하면 되어 2건이다. 둘째 문장은 부하 직원이 있는 ID 1과 2로 2건이다. 셋째 문장은 서브쿼리에 NULL이 있어 비교 결과가 거짓 또는 알 수 없음이 되므로 0건이다.',
    traceSteps: [
      { line: 2, title: '> ALL (500, 700)', state: '900만 만족', note: '1' },
      { line: 5, title: 'EXISTS', state: 'MGR에 등장하는 ID는 1, 2', note: '2' },
      { line: 8, title: 'NOT IN (NULL, 1, 1, 2)', state: 'ID 3, 4도 NULL과 비교하면 알 수 없음', note: '0' },
    ],
    tags: ['서브쿼리', 'ALL', 'EXISTS', 'NOT IN', 'NULL'],
  },
  {
    ...common,
    id: 'sql-05',
    subcategory: 'sql',
    type: 'short-answer',
    difficulty: 2,
    title: 'GRANT 권한 부여',
    prompt:
      '사용자 U1에게 EMP 테이블의 조회(SELECT) 권한을 부여하고, U1이 그 권한을 다른 사용자에게도 부여할 수 있도록 하는 SQL문을 작성하시오.',
    answers: ['GRANT SELECT ON EMP TO U1 WITH GRANT OPTION;', 'GRANT SELECT ON TABLE EMP TO U1 WITH GRANT OPTION;'],
    matchMode: 'normalized-text',
    hints: ['ON, TO, WITH', 'GRANT 권한 ON 객체 TO 사용자 형식 뒤에 재부여 옵션을 붙인다.'],
    explanation:
      'DCL의 GRANT는 권한 ON 객체 TO 사용자 순서로 쓴다. 다른 사용자에게 다시 부여할 수 있게 하려면 WITH GRANT OPTION을 붙인다. 회수할 때는 REVOKE SELECT ON EMP FROM U1 CASCADE처럼 FROM을 쓰며, CASCADE는 U1이 부여한 권한까지 함께 회수한다.',
    tags: ['DCL', 'GRANT', 'REVOKE'],
  },
  {
    ...common,
    id: 'sql-06',
    subcategory: 'sql',
    type: 'short-answer',
    difficulty: 2,
    title: '인덱스 생성과 뷰 삭제',
    prompt: `다음 요구사항에 맞도록 ㉠, ㉡에 들어갈 키워드를 차례로 쓰시오.

1. EMP 테이블의 NAME 열로 검색 속도를 높이는 객체를 생성한다.
   CREATE ( ㉠ ) IDX_NAME ON EMP(NAME);
2. 뷰 V_EMP를 삭제하면서 V_EMP를 참조하는 다른 뷰도 함께 삭제한다.
   DROP VIEW V_EMP ( ㉡ );`,
    answers: ['INDEX, CASCADE'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['I____, C______', '㉡의 반대는 참조하는 객체가 있으면 삭제를 거부하는 RESTRICT이다.'],
    explanation:
      '인덱스는 CREATE INDEX 이름 ON 테이블(열)로 만든다. DROP에 CASCADE를 붙이면 참조하는 객체까지 연쇄 삭제하고, RESTRICT를 붙이면 참조하는 객체가 있을 때 삭제하지 않는다. 뷰는 데이터를 저장하지 않는 가상 테이블이라 ALTER로 정의를 바꾸지 않고 삭제 후 다시 만드는 것이 표준 방식이다.',
    tags: ['DDL', '인덱스', '뷰', 'CASCADE'],
  },
  {
    ...common,
    id: 'db-01',
    subcategory: 'db-theory',
    type: 'short-answer',
    difficulty: 3,
    title: '정규형 판별',
    prompt: `릴레이션 수강(학번, 과목, 교수)의 함수 종속이 다음과 같다. 모든 속성값은 원자값이다.

- (학번, 과목) → 교수
- 교수 → 과목

이 릴레이션이 만족하는 가장 높은 정규형을 쓰시오. (제1정규형~BCNF 중에서 선택)`,
    answers: ['제3정규형', '3NF', '3정규형', '제3정규형(3NF)', '3NF(제3정규형)', '삼정규형', '제삼정규형', 'Third Normal Form'],
    matchMode: 'normalized-text',
    hints: ['결정자가 모두 후보키인가?', '후보키를 모두 구한 뒤 과목이 주속성인지 확인한다.'],
    explanation:
      '후보키는 (학번, 과목)과 (학번, 교수)이므로 세 속성이 모두 주속성이다. 비주속성이 없어 부분 함수 종속과 이행 함수 종속 문제가 생기지 않으므로 제3정규형을 만족한다. 그러나 교수 → 과목에서 결정자인 교수가 후보키가 아니므로 BCNF는 만족하지 않는다.',
    tags: ['정규화', 'BCNF', '함수 종속'],
  },
  {
    ...common,
    id: 'db-02',
    subcategory: 'db-theory',
    type: 'short-answer',
    difficulty: 3,
    title: '검사점 회복의 REDO와 UNDO',
    prompt: `즉시 갱신과 검사점(Checkpoint) 회복 기법을 사용하는 DBMS에서 다음 순서로 로그가 기록된 뒤 장애가 발생했다.

<T1 start> → <T1 commit> → <T2 start> → <T3 start> → <checkpoint> → <T2 commit> → 장애 발생

회복할 때 REDO 대상 트랜잭션과 UNDO 대상 트랜잭션을 차례로 쓰시오.`,
    answers: ['T2, T3', 'REDO: T2, UNDO: T3', 'T2(REDO), T3(UNDO)'],
    matchMode: 'normalized-text',
    hints: ['commit 기록의 유무', '검사점 이전에 끝난 트랜잭션은 이미 디스크에 반영되어 회복 대상이 아니다.'],
    explanation:
      'T1은 검사점 이전에 commit되어 회복이 필요 없다. T2는 검사점 이후에 commit되었으므로 로그로 다시 수행하는 REDO 대상이다. T3은 commit 기록이 없으므로 변경을 취소하는 UNDO 대상이다.',
    traceSteps: [
      { title: 'T1', state: '검사점 이전 commit', note: '회복 작업 없음' },
      { title: 'T2', state: '검사점 이후 commit', note: 'REDO' },
      { title: 'T3', state: 'commit 없이 장애 발생', note: 'UNDO' },
    ],
    tags: ['트랜잭션', '회복', 'REDO', 'UNDO', '검사점'],
  },
  {
    ...common,
    id: 'db-03',
    subcategory: 'db-theory',
    type: 'short-answer',
    difficulty: 2,
    title: '트랜잭션 특성과 격리수준 이상 현상',
    prompt: `다음 ㉠, ㉡에 들어갈 용어를 차례로 쓰시오.

- ( ㉠ )은 트랜잭션의 연산이 모두 반영되거나 전혀 반영되지 않아야 한다는 특성이다.
- ( ㉡ )는 한 트랜잭션이 같은 조건으로 두 번 조회하는 사이에 다른 트랜잭션이 행을 삽입하여, 처음에는 없던 행이 나타나는 현상이다. 표준 격리수준 중 SERIALIZABLE에서만 방지된다.`,
    answers: [
      '원자성, 팬텀 리드',
      '원자성|atomicity, 팬텀 리드|팬텀 읽기|팬텀 현상|phantom read|유령 읽기|유령 데이터 읽기|phantom',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅇㅈㅅ, ㅍㅌ ㄹㄷ', '㉠은 ACID의 A이다. ㉡은 기존 행의 값이 바뀌는 Non-Repeatable Read와 다르다.'],
    explanation:
      '원자성(Atomicity)은 All or Nothing으로 표현한다. 팬텀 리드(Phantom Read)는 조회 결과의 행 집합이 달라지는 현상이고, Non-Repeatable Read는 같은 행의 값이 달라지는 현상이다. 표준에서 REPEATABLE READ는 팬텀 리드를 허용하고 SERIALIZABLE은 허용하지 않는다.',
    tags: ['트랜잭션', 'ACID', '격리수준', '팬텀 리드'],
  },
  {
    ...common,
    id: 'db-04',
    subcategory: 'db-theory',
    type: 'short-answer',
    difficulty: 1,
    title: '무결성 제약조건',
    prompt: `사원 테이블의 부서번호는 부서 테이블의 기본키를 참조하는 외래키이다. 부서 테이블에 없는 부서번호 99를 가진 사원을 삽입하려 하자 DBMS가 거부했다. 이때 위반된 무결성 제약조건의 이름을 쓰시오.`,
    answers: ['참조 무결성', '참조 무결성 제약조건', '참조무결성(Referential Integrity)', 'Referential Integrity'],
    matchMode: 'normalized-text',
    hints: ['ㅊㅈ ㅁㄱㅅ', '외래키 값은 NULL이거나 부모 테이블의 기본키 값 중 하나여야 한다.'],
    explanation:
      '참조 무결성은 외래키 값이 NULL이거나 참조하는 릴레이션의 기본키 값과 같아야 한다는 제약이다. 개체 무결성은 기본키가 NULL이거나 중복될 수 없다는 제약이고, 도메인 무결성은 속성값이 정의된 범위에 속해야 한다는 제약이다.',
    tags: ['무결성', '외래키'],
  },
  {
    ...common,
    id: 'db-05',
    subcategory: 'db-theory',
    type: 'calculation',
    difficulty: 2,
    title: '관계대수 나누기 연산',
    prompt: `다음 두 릴레이션에서 관계대수 R ÷ S의 결과로 나오는 학번을 오름차순으로 모두 쓰시오. (쉼표로 구분)

[R]
| 학번 | 과목 |
|------|------|
| S1   | DB   |
| S1   | OS   |
| S2   | DB   |
| S3   | OS   |
| S3   | DB   |
| S3   | NW   |

[S]
| 과목 |
|------|
| DB   |
| OS   |`,
    answers: ['S1, S3', 'S3, S1'],
    matchMode: 'normalized-text',
    hints: ['÷는 Division', 'S의 모든 과목을 빠짐없이 가진 학번을 찾는다. 다른 과목을 더 가지고 있어도 된다.'],
    explanation:
      '나누기 연산 R ÷ S는 S의 모든 튜플과 짝을 이루는 R의 값을 구한다. S1은 DB와 OS를 모두 가지므로 포함된다. S3은 NW를 추가로 가졌지만 DB와 OS가 모두 있으므로 포함된다. S2는 OS가 없어 제외된다.',
    traceSteps: [
      { title: '조건 확인', state: '필요한 과목 = {DB, OS}' },
      { title: 'S1 검사', state: '{DB, OS}', note: '포함' },
      { title: 'S2 검사', state: '{DB}', note: 'OS가 없어 제외' },
      { title: 'S3 검사', state: '{OS, DB, NW}', note: '포함' },
    ],
    tags: ['관계대수', 'Division'],
  },
  {
    ...common,
    id: 'db-06',
    subcategory: 'db-theory',
    type: 'short-answer',
    difficulty: 1,
    title: '키의 종류',
    prompt: `다음 ㉠, ㉡에 들어갈 키의 이름을 차례로 쓰시오.

- ( ㉠ )는 후보키가 둘 이상일 때 기본키로 선택되지 않은 나머지 후보키이다.
- ( ㉡ )는 유일성은 만족하지만 최소성은 만족하지 않아도 되는 속성의 집합이다.`,
    answers: ['대체키, 슈퍼키', '대체키|alternate key|대체 키, 슈퍼키|super key|슈퍼 키|수퍼키'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㄷㅊㅋ, ㅅㅍㅋ', '후보키는 유일성과 최소성을 모두 만족한다. 여기에서 조건을 하나씩 바꿔 본다.'],
    explanation:
      '후보키 중 하나를 기본키로 정하면 나머지는 대체키가 된다. 슈퍼키는 튜플을 유일하게 식별하기만 하면 되므로 필요 없는 속성이 섞여 있어도 된다. 외래키는 다른 릴레이션의 기본키를 참조하는 속성이다.',
    tags: ['키', '대체키', '슈퍼키'],
  },
]
