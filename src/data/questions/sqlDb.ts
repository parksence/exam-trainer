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
    id: 'sql-07',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 2,
    title: 'UNION과 UNION ALL',
    prompt: `다음 두 테이블에 SQL문 2개를 차례로 실행한 결과를 이어서 쓰시오. ${OUTPUT_RULE}

[T1]
| A |
|---|
| 1 |
| 2 |
| 2 |
| 3 |

[T2]
| A |
|---|
| 2 |
| 3 |
| 4 |`,
    code: {
      language: 'sql',
      content: `SELECT A FROM T1
 UNION
SELECT A FROM T2
 ORDER BY A DESC;

SELECT COUNT(*), SUM(A)
  FROM (SELECT A FROM T1
         UNION ALL
        SELECT A FROM T2) U;`,
    },
    answers: ['4\n3\n2\n1\n7 17'],
    matchMode: 'exact-multiline',
    hints: ['ALL이 붙으면 중복을 남긴다', 'UNION은 두 테이블 사이뿐 아니라 한 테이블 안의 중복도 없앤다. ORDER BY는 합친 결과 전체에 적용된다.'],
    explanation:
      'UNION은 합친 뒤 중복을 모두 제거하므로 T1 안에 두 번 있던 2도 한 번만 남아 4, 3, 2, 1이 된다. UNION ALL은 4행과 3행을 그대로 이어 붙이므로 7행이고 합은 8 + 9 = 17이다. 두 SELECT의 열 개수와 자료형은 서로 맞아야 한다.',
    traceSteps: [
      { line: 2, title: 'UNION', state: '{1, 2, 2, 3}과 {2, 3, 4} → {1, 2, 3, 4}', note: '중복 제거' },
      { line: 4, title: '내림차순 정렬', state: '4, 3, 2, 1' },
      { line: 8, title: 'UNION ALL', state: '1, 2, 2, 3, 2, 3, 4', note: '중복 유지, 7행' },
      { line: 6, title: '집계', state: 'COUNT = 7, SUM = 17' },
    ],
    tags: ['UNION', 'UNION ALL', '집합 연산'],
  },
  {
    ...common,
    id: 'sql-08',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 3,
    title: 'SAVEPOINT와 부분 ROLLBACK',
    prompt: `다음 ACCT 테이블에서 자동 커밋을 끄고 SQL문을 차례로 실행했을 때 마지막 SELECT문의 결과를 쓰시오. ${OUTPUT_RULE}

[ACCT]
| ID | BAL |
|----|-----|
| 1  | 100 |
| 2  | 200 |
| 3  | 300 |`,
    code: {
      language: 'sql',
      content: `INSERT INTO ACCT VALUES (4, 400);
UPDATE ACCT SET BAL = BAL + 50 WHERE ID <= 2;
SAVEPOINT SP1;
DELETE FROM ACCT WHERE BAL >= 300;
UPDATE ACCT SET BAL = 0 WHERE ID = 1;
ROLLBACK TO SAVEPOINT SP1;
DELETE FROM ACCT WHERE BAL = 250;
COMMIT;
SELECT ID, BAL FROM ACCT ORDER BY ID;`,
    },
    answers: ['1 150\n3 300\n4 400'],
    matchMode: 'exact-multiline',
    hints: ['저장점 이후의 변경만 취소된다', 'SAVEPOINT를 만들 때의 테이블을 그대로 적어 두고, ROLLBACK을 만나면 그 상태로 돌아간다.'],
    explanation:
      'SP1을 만들 때의 내용은 (1, 150), (2, 250), (3, 300), (4, 400)이다. 그 뒤의 DELETE와 UPDATE는 ROLLBACK TO SAVEPOINT로 취소되지만 저장점 이전의 INSERT와 UPDATE는 그대로 남는다. 이어서 잔액이 250인 2번 행을 지우고 COMMIT하면 세 행이 남는다.',
    traceSteps: [
      { line: 1, title: 'INSERT', state: '(1, 100), (2, 200), (3, 300), (4, 400)' },
      { line: 2, title: 'UPDATE', state: '(1, 150), (2, 250), (3, 300), (4, 400)' },
      { line: 3, title: 'SAVEPOINT', state: '이 상태를 SP1로 기억' },
      { line: 5, title: 'DELETE와 UPDATE', state: '(1, 0), (2, 250)' },
      { line: 6, title: 'ROLLBACK TO SAVEPOINT', state: '(1, 150), (2, 250), (3, 300), (4, 400)', note: 'SP1 이후만 취소' },
      { line: 7, title: 'DELETE', state: '(1, 150), (3, 300), (4, 400)' },
    ],
    tags: ['DML', 'ROLLBACK', 'SAVEPOINT', '트랜잭션'],
  },
  {
    ...common,
    id: 'sql-09',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 3,
    title: '윈도 함수의 순위 비교',
    prompt: `다음 EMP 테이블에 SQL문을 실행한 결과를 쓰시오. ${OUTPUT_RULE}

[EMP]
| NAME | SAL |
|------|-----|
| A    | 500 |
| B    | 700 |
| C    | 500 |
| D    | 300 |
| E    | 700 |`,
    code: {
      language: 'sql',
      content: `SELECT NAME,
       ROW_NUMBER() OVER (ORDER BY SAL DESC, NAME) AS RN,
       RANK()       OVER (ORDER BY SAL DESC) AS RK,
       DENSE_RANK() OVER (ORDER BY SAL DESC) AS DR
  FROM EMP
 ORDER BY RN;`,
    },
    answers: ['B 1 1 1\nE 2 1 1\nA 3 3 2\nC 4 3 2\nD 5 5 3'],
    matchMode: 'exact-multiline',
    hints: ['동점 다음 순위를 건너뛰는지 확인', '급여를 700, 700, 500, 500, 300으로 줄 세운 뒤 세 가지 순위를 한 열씩 채운다.'],
    explanation:
      'ROW_NUMBER는 동점이어도 1부터 5까지 서로 다른 번호를 붙인다. RANK는 동점에 같은 순위를 주고 그 수만큼 건너뛰어 1, 1, 3, 3, 5가 된다. DENSE_RANK는 건너뛰지 않아 1, 1, 2, 2, 3이 된다.',
    traceSteps: [
      { line: 6, title: '급여와 이름으로 정렬', state: 'B 700, E 700, A 500, C 500, D 300' },
      { line: 2, title: 'ROW_NUMBER', state: '1, 2, 3, 4, 5', note: '동점도 다른 번호' },
      { line: 3, title: 'RANK', state: '1, 1, 3, 3, 5', note: '동점 수만큼 건너뜀' },
      { line: 4, title: 'DENSE_RANK', state: '1, 1, 2, 2, 3', note: '건너뛰지 않음' },
    ],
    tags: ['윈도 함수', 'RANK', 'DENSE_RANK', 'ROW_NUMBER'],
  },
  {
    ...common,
    id: 'sql-10',
    subcategory: 'sql',
    type: 'short-answer',
    difficulty: 2,
    title: 'CREATE TABLE의 제약조건',
    prompt: `다음 조건에 맞는 테이블을 만들려고 한다. ㉠~㉣에 들어갈 키워드를 차례로 쓰시오.

- ENO는 각 사원을 유일하게 식별하며 NULL이 될 수 없다.
- SAL에는 0보다 큰 값만 저장할 수 있다.
- DNO는 DEPT 테이블의 DNO를 참조하고, 참조하던 부서가 삭제되면 NULL로 바뀐다.`,
    code: {
      language: 'sql',
      content: `CREATE TABLE EMP (
  ENO INT ( ㉠ ),
  SAL INT ( ㉡ ) (SAL > 0),
  DNO INT,
  FOREIGN KEY (DNO) ( ㉢ ) DEPT(DNO)
    ON DELETE ( ㉣ )
);`,
    },
    answers: ['PRIMARY KEY, CHECK, REFERENCES, SET NULL'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['P______ K__, C____, R_________, S__ N___', '㉣에 CASCADE를 쓰면 사원 행까지 함께 삭제된다. 조건은 값만 비우는 것이다.'],
    explanation:
      'PRIMARY KEY는 중복과 NULL을 모두 막고, CHECK는 괄호 안의 조건을 만족하는 값만 받는다. 외래키는 FOREIGN KEY (열) REFERENCES 테이블(열) 형식으로 쓴다. ON DELETE SET NULL은 부모 행이 삭제될 때 외래키를 NULL로 바꾸고, CASCADE는 자식 행도 삭제하며, 아무것도 쓰지 않으면 삭제가 거부된다.',
    tags: ['CREATE TABLE', '제약조건', '외래키'],
  },
  {
    ...common,
    id: 'sql-11',
    subcategory: 'sql',
    type: 'short-answer',
    difficulty: 2,
    title: '조건부 UPDATE문 작성',
    prompt:
      "EMP 테이블에서 부서(DEPT)가 'IT'이고 급여(SAL)가 500 미만인 사원의 급여를 300만큼 올리는 SQL문을 작성하시오. (조건은 지문에 나온 순서대로 AND로 연결)",
    answers: [
      "UPDATE EMP SET SAL = SAL + 300 WHERE DEPT = 'IT' AND SAL < 500;",
      "UPDATE EMP SET SAL = 300 + SAL WHERE DEPT = 'IT' AND SAL < 500;",
      "UPDATE EMP SET SAL += 300 WHERE DEPT = 'IT' AND SAL < 500;",
      "UPDATE EMP SET SAL = SAL + 300 WHERE SAL < 500 AND DEPT = 'IT';",
      "UPDATE EMP SET SAL = 300 + SAL WHERE SAL < 500 AND DEPT = 'IT';",
    ],
    matchMode: 'normalized-text',
    hints: ['UPDATE, SET, WHERE', 'UPDATE 테이블 SET 열 = 새 값 WHERE 조건 형식이다. 새 값은 지금 급여를 이용해 계산한다.'],
    explanation:
      "UPDATE는 SET에 바꿀 열과 값을, WHERE에 대상 행의 조건을 적는다. SET SAL = 300으로 쓰면 급여가 300으로 덮어써지므로 SAL + 300처럼 현재 값을 이용해야 한다. WHERE를 빠뜨리면 모든 행이 바뀐다. 여러 열을 바꿀 때는 AND가 아니라 쉼표로 구분한다.",
    tags: ['UPDATE', 'DML', 'WHERE'],
  },
  {
    ...common,
    id: 'sql-12',
    subcategory: 'sql',
    type: 'short-answer',
    difficulty: 2,
    title: 'GROUP BY와 HAVING 조건 작성',
    prompt:
      'EMP 테이블에서 부서(DEPT)별로 묶어 평균 급여(SAL)가 400 이상인 부서의 DEPT와 사원 수를 차례로 조회하는 SQL문을 작성하시오. (사원 수는 COUNT(*)로 구하고, 별칭과 정렬은 사용하지 않음)',
    answers: [
      'SELECT DEPT, COUNT(*) FROM EMP GROUP BY DEPT HAVING AVG(SAL) >= 400;',
      'SELECT DEPT, COUNT(*) FROM EMP GROUP BY DEPT HAVING 400 <= AVG(SAL);',
    ],
    matchMode: 'normalized-text',
    hints: ['그룹에 대한 조건은 WHERE가 아니다', 'SELECT, FROM, GROUP BY 다음에 집계 함수를 쓴 조건을 붙인다. 이상은 같은 값도 포함한다.'],
    explanation:
      'WHERE는 그룹을 만들기 전에 행을 고르므로 집계 함수를 쓸 수 없다. 평균처럼 그룹 전체를 계산해야 하는 조건은 GROUP BY 뒤의 HAVING에 적는다. SELECT에는 GROUP BY에 쓴 열과 집계 함수만 쓰는 것이 표준이다.',
    tags: ['GROUP BY', 'HAVING', '집계 함수'],
  },
  {
    ...common,
    id: 'sql-13',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 3,
    title: 'LEFT OUTER JOIN과 IS NULL로 구하는 차집합',
    prompt: `다음 두 테이블에 SQL문 2개를 차례로 실행한 결과를 이어서 쓰시오. ${OUTPUT_RULE}

[STUDENT]
| SID | NAME |
|-----|------|
| 1   | KIM  |
| 2   | LEE  |
| 3   | PARK |
| 4   | CHOI |

[ENROLL]
| SID | COURSE | GRADE |
|-----|--------|-------|
| 1   | DB     | A     |
| 1   | OS     | B     |
| 3   | OS     | NULL  |`,
    code: {
      language: 'sql',
      content: `SELECT S.NAME
  FROM STUDENT S LEFT OUTER JOIN ENROLL E
    ON S.SID = E.SID
 WHERE E.SID IS NULL
 ORDER BY S.NAME DESC;

SELECT COUNT(*)
  FROM STUDENT S LEFT OUTER JOIN ENROLL E
    ON S.SID = E.SID AND E.COURSE = 'DB'
 WHERE E.SID IS NULL;`,
    },
    answers: ['LEE\nCHOI\n3'],
    matchMode: 'exact-multiline',
    hints: ['짝이 없는 왼쪽 행만 남기는 방법', '두 번째 문장의 COURSE 조건은 ON에 있으므로 학생을 걸러 내지 않는다. DB를 듣지 않는 학생은 짝이 없는 행으로 남는다.'],
    explanation:
      '왼쪽 외부 조인에서 짝이 없는 행은 오른쪽 열이 모두 NULL이다. 첫 문장은 수강 기록이 전혀 없는 LEE와 CHOI를 이름 내림차순으로 출력한다. PARK는 GRADE가 NULL이지만 E.SID는 3이므로 짝이 있는 행이다. 두 번째 문장은 DB 수강 기록과만 짝을 지으므로 KIM을 뺀 3명이 남는다. NOT EXISTS로도 같은 결과를 얻을 수 있다.',
    traceSteps: [
      { line: 3, title: '첫 번째 조인', state: 'KIM-DB, KIM-OS, LEE-NULL, PARK-OS, CHOI-NULL' },
      { line: 4, title: '짝이 없는 행만 선택', state: 'LEE, CHOI', note: 'PARK는 E.SID가 3이므로 빠진다' },
      { line: 5, title: '이름 내림차순', state: 'LEE → CHOI' },
      { line: 9, title: '두 번째 조인', state: 'KIM-DB, LEE-NULL, PARK-NULL, CHOI-NULL', note: 'ON의 조건은 짝을 정할 뿐 왼쪽 행을 없애지 않는다' },
      { line: 10, title: '짝이 없는 행의 수', state: 'COUNT = 3' },
    ],
    tags: ['OUTER JOIN', 'LEFT JOIN', '차집합', 'NULL', '최신기출경향'],
  },
  {
    ...common,
    id: 'sql-14',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 2,
    title: 'RIGHT OUTER JOIN과 LIKE 조건',
    prompt: `다음 두 테이블에 SQL문을 실행한 결과를 쓰시오. ${OUTPUT_RULE}

[EMP]
| ENAME | DNO  |
|-------|------|
| HAN   | 10   |
| HONG  | 20   |
| SHIN  | 20   |
| KANG  | NULL |

[DEPT]
| DNO | DNAME  |
|-----|--------|
| 10  | SALES  |
| 20  | DEV    |
| 30  | DESIGN |`,
    code: {
      language: 'sql',
      content: `SELECT D.DNAME, E.ENAME
  FROM EMP E RIGHT OUTER JOIN DEPT D
    ON E.DNO = D.DNO AND E.ENAME LIKE 'H%'
 WHERE D.DNAME LIKE '_E%'
 ORDER BY D.DNAME DESC;`,
    },
    answers: ['DEV HONG\nDESIGN NULL'],
    matchMode: 'exact-multiline',
    hints: ['RIGHT는 JOIN의 오른쪽에 쓴 테이블을 모두 남긴다', "'_E%'는 두 번째 글자가 E인 값이다. 짝이 없는 부서의 사원 이름은 NULL로 채운다."],
    explanation:
      "RIGHT OUTER JOIN은 오른쪽의 DEPT를 모두 남긴다. ON에서 이름이 H로 시작하는 사원만 짝이 되므로 DEV에는 HONG만 붙고 SHIN은 빠진다. DESIGN은 사원이 없어 NULL이 된다. WHERE의 '_E%'는 두 번째 글자가 E인 DEV와 DESIGN만 통과시키고 SALES를 뺀다. 부서가 없는 KANG은 보존되지 않는 왼쪽 테이블의 행이라 나오지 않는다.",
    traceSteps: [
      { line: 3, title: '조인', state: 'SALES-HAN, DEV-HONG, DESIGN-NULL', note: 'SHIN은 LIKE 조건, KANG은 DNO가 맞지 않아 빠진다' },
      { line: 4, title: '부서 이름 조건', state: 'DEV-HONG, DESIGN-NULL', note: 'SALES의 두 번째 글자는 A이다' },
      { line: 5, title: '내림차순 정렬', state: 'DEV → DESIGN', note: 'DE까지 같고 V가 S보다 뒤이다' },
    ],
    tags: ['OUTER JOIN', 'RIGHT JOIN', 'LIKE', 'NULL', '최신기출경향'],
  },
  {
    ...common,
    id: 'sql-15',
    subcategory: 'sql',
    type: 'sql-output',
    difficulty: 3,
    title: '부서 평균과 비교하는 상관 서브쿼리',
    prompt: `다음 EMP 테이블에 SQL문을 실행한 결과를 쓰시오. ${OUTPUT_RULE}

[EMP]
| NAME | DEPT | SAL |
|------|------|-----|
| A    | HR   | 300 |
| B    | HR   | 500 |
| C    | HR   | 700 |
| D    | IT   | 400 |
| E    | IT   | 900 |
| F    | IT   | 500 |
| G    | PR   | 600 |
| H    | QA   | 200 |
| I    | QA   | 400 |`,
    code: {
      language: 'sql',
      content: `SELECT E.NAME, E.SAL
  FROM EMP E
 WHERE E.SAL > (SELECT AVG(X.SAL)
                  FROM EMP X
                 WHERE X.DEPT = E.DEPT)
 ORDER BY E.SAL DESC;`,
    },
    answers: ['E 900\nC 700\nI 400'],
    matchMode: 'exact-multiline',
    hints: ['서브쿼리가 바깥 행의 DEPT를 사용한다', '전체 평균이 아니라 행마다 자기 부서의 평균과 비교한다. 평균과 같은 값은 통과하지 못한다.'],
    explanation:
      '상관 서브쿼리는 바깥 행마다 자기 부서의 평균을 구한다. 평균은 HR 500, IT 600, PR 600, QA 300이다. 이보다 큰 행은 C(700), E(900), I(400)이고 급여 내림차순으로 출력한다. B는 평균과 같고, 혼자인 G도 자기 급여가 곧 평균이라 빠진다. 전체 평균 500과 비교했다면 I 대신 G가 나온다.',
    traceSteps: [
      { line: 3, title: '부서별 평균', state: 'HR 500, IT 600, PR 600, QA 300' },
      { line: 3, title: '자기 부서 평균보다 큰 행', state: 'C 700, E 900, I 400', note: 'B와 G는 평균과 같아 빠진다' },
      { line: 6, title: '급여 내림차순', state: 'E 900 → C 700 → I 400' },
    ],
    tags: ['서브쿼리', '상관 서브쿼리', '집계 함수', 'ORDER BY', '최신기출경향'],
  },
  {
    ...common,
    id: 'sql-16',
    subcategory: 'sql',
    type: 'short-answer',
    difficulty: 2,
    title: 'CREATE DOMAIN과 이름 붙인 제약조건',
    prompt: `다음은 등급 값을 A, B, C로 제한하는 자료형을 직접 정의하고, 이를 사용하는 MEMBER 테이블을 만드는 SQL문이다. ㉠~㉤에 들어갈 키워드를 차례로 쓰시오.

- VALID_GRADE와 FK_TEAM은 나중에 삭제하거나 변경할 수 있도록 제약에 붙인 이름이다.
- TNO는 TEAM 테이블의 TNO에 있는 값만 가질 수 있다.`,
    code: {
      language: 'sql',
      content: `CREATE ( ㉠ ) GRADE_T CHAR(1) DEFAULT 'C'
  ( ㉡ ) VALID_GRADE ( ㉢ ) (VALUE IN ('A', 'B', 'C'));

CREATE TABLE MEMBER (
  MNO INT PRIMARY KEY,
  GRADE GRADE_T,
  TNO INT,
  ( ㉡ ) FK_TEAM ( ㉣ ) (TNO) ( ㉤ ) TEAM(TNO)
);`,
    },
    answers: ['DOMAIN, CONSTRAINT, CHECK, FOREIGN KEY, REFERENCES'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['D_____, C_________, C____, F______ K__, R_________', '㉠은 속성이 가질 수 있는 값의 범위를 뜻하는 용어이다. ㉡은 바로 뒤에 제약의 이름이 온다.'],
    explanation:
      'CREATE DOMAIN은 자료형, 기본값, 허용 범위를 묶어 새 자료형처럼 쓰게 한다. CONSTRAINT 뒤에는 제약의 이름을 쓰고, CHECK (VALUE IN (...))이 값의 범위를 검사한다. 외래키는 CONSTRAINT 이름 FOREIGN KEY (열) REFERENCES 테이블(열) 형식이다. 이름을 붙여 두면 ALTER TABLE ... DROP CONSTRAINT로 그 제약만 지울 수 있다.',
    tags: ['CREATE DOMAIN', '제약조건', '외래키', '최신기출경향'],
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
  {
    ...common,
    id: 'db-07',
    subcategory: 'db-theory',
    type: 'essay',
    difficulty: 2,
    title: '정규화의 목적과 이상 현상',
    prompt:
      '데이터베이스 정규화를 하는 목적을 서술하시오. 정규화하지 않은 릴레이션에서 생기는 이상 현상 세 가지와 정규화가 릴레이션을 어떻게 바꾸는지를 포함할 것.',
    answers: [
      '정규화는 데이터 중복을 최소화하여 삽입 이상, 삭제 이상, 갱신 이상을 막기 위해 수행한다. 이를 위해 함수 종속을 기준으로 하나의 릴레이션을 여러 개의 작은 릴레이션으로 무손실 분해한다.',
      '중복, 삽입, 삭제, 갱신|수정, 분해|분리|쪼개|쪼갠|나누|나눈|나눠',
    ],
    rubricKeywords: ['데이터 중복 최소화', '삽입 이상', '삭제 이상', '갱신 이상', '릴레이션 분해'],
    matchMode: 'keyword-all',
    hints: ['ㅈㅂ, ㅅㅇ·ㅅㅈ·ㄱㅅ 이상, ㅂㅎ', '원인(같은 데이터가 여러 번 저장됨), 결과(세 가지 이상), 해결 방법의 순서로 문장을 이어 본다.'],
    explanation:
      '삽입 이상은 필요 없는 값까지 함께 넣어야 하는 현상, 삭제 이상은 한 튜플을 지울 때 필요한 정보까지 사라지는 현상, 갱신 이상은 중복된 값 중 일부만 바뀌어 내용이 어긋나는 현상이다. 모두 중복 때문에 생기며, 정규화는 종속성을 기준으로 릴레이션을 나눠 이를 줄인다. 대신 조인이 늘어나 조회 성능이 떨어질 수 있다.',
    tags: ['정규화', '이상 현상'],
  },
  {
    ...common,
    id: 'db-08',
    subcategory: 'db-theory',
    type: 'essay',
    difficulty: 3,
    title: '트랜잭션의 ACID와 회복',
    prompt:
      '트랜잭션의 특성 중 원자성과 지속성의 의미를 각각 서술하고, 장애가 발생했을 때 DBMS가 로그를 이용해 두 특성을 지키는 방법을 REDO와 UNDO로 설명하시오.',
    answers: [
      '원자성은 트랜잭션의 연산이 모두 반영되거나 전혀 반영되지 않아야 한다는 특성이고, 지속성은 완료된 트랜잭션의 결과가 장애가 나도 영구히 남아야 한다는 특성이다. 장애가 발생하면 로그를 보고 커밋하지 않은 트랜잭션은 UNDO로 취소하여 원자성을, 커밋한 트랜잭션은 REDO로 다시 수행하여 지속성을 지킨다.',
      '모두|전부|all or nothing, 영구|영속|보존|유지|남아|사라지지, 취소|되돌|롤백|rollback|철회, 다시 수행|재수행|재실행|다시 실행|다시 반영|다시 적용',
    ],
    rubricKeywords: ['원자성: 모두 반영하거나 반영하지 않음', '지속성: 결과를 영구히 보존', 'UNDO: 변경 취소', 'REDO: 다시 수행'],
    matchMode: 'keyword-all',
    hints: ['커밋 여부로 나눈다', '커밋하지 않은 작업이 남으면 어느 특성이 깨지는지, 커밋한 작업이 사라지면 어느 특성이 깨지는지 생각한다.'],
    explanation:
      '커밋하지 않은 변경이 디스크에 남으면 일부만 반영된 상태가 되므로 UNDO로 되돌려 원자성을 지킨다. 커밋했지만 디스크에 아직 쓰지 못한 변경은 REDO로 다시 적용하여 지속성을 지킨다. 나머지 특성인 일관성은 실행 전후의 데이터가 제약을 만족하는 것, 격리성은 동시에 실행되는 트랜잭션이 서로 끼어들지 못하는 것이다.',
    tags: ['트랜잭션', 'ACID', '회복', 'REDO', 'UNDO'],
  },
  {
    ...common,
    id: 'db-09',
    subcategory: 'db-theory',
    type: 'short-answer',
    difficulty: 2,
    title: '데이터베이스 설계 단계와 산출물',
    prompt: `데이터베이스 설계는 요구조건 분석 뒤에 세 단계의 설계를 거쳐 구현으로 이어진다. 다음 작업과 산출물에 해당하는 설계 단계의 이름을 ㉠, ㉡, ㉢ 순서로 쓰시오.

| 단계 | 하는 일과 산출물 |
|------|------------------|
| ㉠ | 저장 레코드의 형식, 인덱스와 접근 경로를 정해 성능을 높인다. |
| ㉡ | DBMS의 종류와 관계없이 현실 세계를 개체와 관계로 추상화하여 E-R 다이어그램을 만든다. |
| ㉢ | 목표 DBMS의 데이터 모델에 맞춰 릴레이션 스키마로 바꾸고 정규화한다. |`,
    answers: [
      '물리적 설계, 개념적 설계, 논리적 설계',
      '물리적 설계|물리 설계|물리적|물리|physical, 개념적 설계|개념 설계|개념적|개념|conceptual, 논리적 설계|논리 설계|논리적|논리|logical',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅁㄹㅈ, ㄱㄴㅈ, ㄴㄹㅈ', '표의 순서는 실제 진행 순서와 다르다. DBMS와 무관한 단계, 데이터 모델이 정해진 단계, 저장장치까지 고려하는 단계로 구분한다.'],
    explanation:
      '설계는 요구조건 분석, 개념적 설계, 논리적 설계, 물리적 설계, 구현 순서로 진행한다. 개념적 설계는 DBMS에 독립적인 E-R 모델을 만들고 트랜잭션 모델링을 함께 한다. 논리적 설계는 이를 릴레이션 스키마로 사상하고 정규화하며 트랜잭션 인터페이스를 정한다. 물리적 설계는 저장 구조, 인덱스, 접근 경로처럼 성능에 직접 영향을 주는 것을 정한다.',
    tags: ['DB 설계', 'E-R 다이어그램', '정규화', '최신기출경향'],
  },
]
