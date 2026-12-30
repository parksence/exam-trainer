// verify-questions.mjs에서 쓰는 SQL 실행 환경과 계산 문제의 독립 구현.
// 문제 데이터를 참조하지 않고 지문의 조건만으로 정답을 다시 구한다.
import { DatabaseSync } from 'node:sqlite'

export const SQL_FIXTURES = {
  'wr-db-01': {
    setup: `CREATE TABLE BONUS(EMP_ID INTEGER, AMOUNT INTEGER);
      INSERT INTO BONUS VALUES (1,100),(2,NULL),(3,200),(4,NULL),(5,300);`,
  },
  'wr-db-12': {
    setup: `CREATE TABLE SALES(REGION TEXT, AMOUNT INTEGER);
      INSERT INTO SALES VALUES ('EAST',50),('EAST',200),('WEST',150),('WEST',180),('NORTH',300),('NORTH',40);`,
  },
  'wr-db-17': {
    setup: `CREATE TABLE DEPT(DEPT_ID INTEGER, NAME TEXT);
      CREATE TABLE EMP(EMP_ID INTEGER, DEPT_ID INTEGER, SAL INTEGER);
      INSERT INTO DEPT VALUES (1,'HR'),(2,'IT'),(3,'PR');
      INSERT INTO EMP VALUES (10,1,200),(11,2,400),(12,2,500);`,
  },
  'wr-db-18': {
    setup: `CREATE TABLE SCORE(NAME TEXT, POINT INTEGER);
      INSERT INTO SCORE VALUES ('A',90),('B',90),('C',80),('D',70);`,
  },
  'sql-01': {
    setup: `CREATE TABLE EMP(NAME TEXT, DEPT TEXT, SAL INTEGER);
      INSERT INTO EMP VALUES ('A','HR',300),('B','HR',500),('C','IT',400),('D','IT',600),('E','IT',200),('F','PR',700);`,
  },
  'sql-02': {
    setup: `CREATE TABLE CUSTOMER(ID INTEGER, NAME TEXT);
      INSERT INTO CUSTOMER VALUES (1,'AN'),(2,'BO'),(3,'CY');
      CREATE TABLE ORDERS(OID INTEGER, CID INTEGER, AMOUNT INTEGER);
      INSERT INTO ORDERS VALUES (11,1,100),(12,1,200),(13,3,NULL);`,
  },
  'sql-03': {
    setup: `CREATE TABLE SCORE(ID INTEGER, POINT INTEGER);
      INSERT INTO SCORE VALUES (1,10),(2,NULL),(3,30),(4,10),(5,30);`,
  },
  'sql-04': {
    setup: `CREATE TABLE EMP(ID INTEGER, MGR INTEGER, SAL INTEGER);
      INSERT INTO EMP VALUES (1,NULL,900),(2,1,500),(3,1,700),(4,2,400);`,
    // SQLite는 ALL을 지원하지 않는다. 서브쿼리가 비어 있지 않고 NULL이 없으면 MAX 비교와 같다.
    rewrite: ['> ALL (SELECT SAL ', '> (SELECT MAX(SAL) '],
  },
  'sql-07': {
    setup: `CREATE TABLE T1(A INTEGER); INSERT INTO T1 VALUES (1),(2),(2),(3);
      CREATE TABLE T2(A INTEGER); INSERT INTO T2 VALUES (2),(3),(4);`,
  },
  'sql-08': {
    // 지문의 "자동 커밋을 끈 상태"를 만들기 위해 트랜잭션을 미리 연다.
    setup: `CREATE TABLE ACCT(ID INTEGER, BAL INTEGER);
      INSERT INTO ACCT VALUES (1,100),(2,200),(3,300);
      BEGIN;`,
  },
  'sql-09': {
    setup: `CREATE TABLE EMP(NAME TEXT, SAL INTEGER);
      INSERT INTO EMP VALUES ('A',500),('B',700),('C',500),('D',300),('E',700);`,
  },
  'sql-13': {
    setup: `CREATE TABLE STUDENT(SID INTEGER, NAME TEXT);
      INSERT INTO STUDENT VALUES (1,'KIM'),(2,'LEE'),(3,'PARK'),(4,'CHOI');
      CREATE TABLE ENROLL(SID INTEGER, COURSE TEXT, GRADE TEXT);
      INSERT INTO ENROLL VALUES (1,'DB','A'),(1,'OS','B'),(3,'OS',NULL);`,
  },
  'sql-14': {
    setup: `CREATE TABLE EMP(ENAME TEXT, DNO INTEGER);
      INSERT INTO EMP VALUES ('HAN',10),('HONG',20),('SHIN',20),('KANG',NULL);
      CREATE TABLE DEPT(DNO INTEGER, DNAME TEXT);
      INSERT INTO DEPT VALUES (10,'SALES'),(20,'DEV'),(30,'DESIGN');`,
  },
  'sql-15': {
    setup: `CREATE TABLE EMP(NAME TEXT, DEPT TEXT, SAL INTEGER);
      INSERT INTO EMP VALUES ('A','HR',300),('B','HR',500),('C','HR',700),('D','IT',400),('E','IT',900),('F','IT',500),
        ('G','PR',600),('H','QA',200),('I','QA',400);`,
  },
}

/** SQL 작성형: 허용 정답을 모두 실행해 지문의 요구대로 동작하는지 확인한다. 문제가 있으면 오류 문자열을 돌려준다. */
export const SQL_WRITING_CHECKS = {
  'sql-10'(question) {
    const words = question.answers[0].split(', ')
    const ddl = ['㉠', '㉡', '㉢', '㉣'].reduce((sql, mark, i) => sql.replace(`( ${mark} )`, words[i]), question.code.content)
    return withDb('PRAGMA foreign_keys = ON; CREATE TABLE DEPT(DNO INT PRIMARY KEY); INSERT INTO DEPT VALUES (10);', (db) => {
      db.exec(`${ddl} INSERT INTO EMP VALUES (1, 100, 10);`)
      const rejected = (sql) => {
        try {
          db.exec(sql)
          return false
        } catch {
          return true
        }
      }
      if (!rejected('INSERT INTO EMP VALUES (1, 100, 10)')) return '기본키 중복이 허용됩니다'
      if (!rejected('INSERT INTO EMP VALUES (2, 0, 10)')) return 'SAL 조건이 검사되지 않습니다'
      if (!rejected('INSERT INTO EMP VALUES (3, 100, 99)')) return '없는 부서가 허용됩니다'
      db.exec('DELETE FROM DEPT')
      return rows(db, 'SELECT * FROM EMP') === '1 100 NULL' ? null : '부서 삭제 뒤 DNO가 NULL이 아닙니다'
    })
  },
  'sql-11'(question) {
    const setup = `CREATE TABLE EMP(DEPT TEXT, SAL INTEGER);
      INSERT INTO EMP VALUES ('IT',499),('IT',500),('HR',100),('IT',200);`
    return checkEach(question, setup, 'SELECT * FROM EMP', 'IT 799\nIT 500\nHR 100\nIT 500')
  },
  'sql-12'(question) {
    const setup = `CREATE TABLE EMP(DEPT TEXT, SAL INTEGER);
      INSERT INTO EMP VALUES ('HR',300),('HR',500),('IT',100),('IT',600),('PR',900);`
    return checkEach(question, setup, null, 'HR 2\nPR 1')
  },
}

function withDb(setup, use) {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(setup)
    return use(db)
  } finally {
    db.close()
  }
}

function rows(db, statement) {
  const prepared = db.prepare(statement)
  prepared.setReturnArrays(true)
  return prepared.all().map((row) => row.map((v) => (v === null ? 'NULL' : String(v))).join(' ')).join('\n')
}

/** query가 null이면 정답 문장 자체의 결과를 비교한다. */
function checkEach(question, setup, query, expected) {
  for (const answer of question.answers) {
    // SQLite에는 += 대입이 없으므로 같은 뜻의 문장으로 바꿔 실행한다.
    const sql = answer.replace(/SET (\w+) \+= /, 'SET $1 = $1 + ')
    const actual = withDb(setup, (db) => {
      if (query === null) return rows(db, sql)
      db.exec(sql)
      return rows(db, query)
    })
    if (actual !== expected) return `"${answer}"의 결과가 다릅니다: ${JSON.stringify(actual)}`
  }
  return null
}

export function runSql({ setup, rewrite }, sql) {
  let query = sql
  if (rewrite) {
    if (!sql.includes(rewrite[0])) throw new Error(`치환할 구문이 없습니다: ${rewrite[0]}`)
    query = sql.replace(...rewrite)
  }
  return withDb(setup, (db) =>
    query
      .split(';')
      .filter((statement) => statement.trim())
      .map((statement) => rows(db, statement))
      .filter((result) => result !== '')
      .join('\n'),
  )
}

const toInt = (ip) => ip.split('.').reduce((acc, octet) => acc * 256 + Number(octet), 0)
const toIp = (n) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join('.')

function subnet(ip, prefix) {
  const size = 2 ** (32 - prefix)
  const network = Math.floor(toInt(ip) / size) * size
  return [toIp(network), toIp(network + size - 1), size - 2].join(', ')
}

function flsmHost(base, prefix, subnets, nthSubnet, nthHost) {
  const size = 2 ** (32 - prefix) / subnets
  return toIp(toInt(base) + size * (nthSubnet - 1) + nthHost)
}

function congestion(ssthresh, rtts) {
  let cwnd = 1
  for (let i = 0; i < rtts; i++) cwnd = cwnd < ssthresh ? Math.min(cwnd * 2, ssthresh) : cwnd + 1
  return `${cwnd}, ${cwnd / 2}`
}

function pageFaults(references, frameCount, algorithm) {
  const frames = []
  let faults = 0
  for (const page of references) {
    const index = frames.indexOf(page)
    if (index >= 0) {
      if (algorithm === 'LRU') frames.push(...frames.splice(index, 1))
      continue
    }
    faults += 1
    if (frames.length === frameCount) frames.shift()
    frames.push(page)
  }
  return faults
}

/** 1 단위시간씩 진행하는 시뮬레이션으로 평균 대기시간을 구한다. */
function averageWait(processes, preemptive) {
  const jobs = processes.map(([arrival, burst]) => ({ arrival, burst, left: burst, end: 0 }))
  let current = null
  for (let time = 0; jobs.some((j) => j.left > 0); time++) {
    if (preemptive || !current || current.left === 0) {
      current = jobs
        .filter((j) => j.arrival <= time && j.left > 0)
        .sort((a, b) => a.left - b.left || a.arrival - b.arrival)[0]
    }
    if (!current) continue
    current.left -= 1
    if (current.left === 0) current.end = time + 1
  }
  return jobs.reduce((sum, j) => sum + j.end - j.arrival - j.burst, 0) / jobs.length
}

/** 비선점 HRN: 프로세스가 끝날 때마다 응답률이 가장 큰 것을 고른다. 이름이 붙은 [도착, 실행] 목록을 받는다. */
function hrn(processes) {
  const waiting = Object.entries(processes).map(([name, [arrival, burst]]) => ({ name, arrival, burst }))
  const count = waiting.length
  const order = []
  let time = 0
  let turnaround = 0
  while (waiting.length > 0) {
    const ready = waiting.filter((p) => p.arrival <= time)
    if (ready.length === 0) {
      time += 1
      continue
    }
    const ratio = (p) => (time - p.arrival + p.burst) / p.burst
    const best = Math.max(...ready.map(ratio))
    const next = ready.filter((p) => ratio(p) === best)
    if (next.length > 1) throw new Error(`HRN 동점: 시점 ${time}`)
    time += next[0].burst
    turnaround += time - next[0].arrival
    order.push(next[0].name)
    waiting.splice(waiting.indexOf(next[0]), 1)
  }
  return [...order, turnaround / count].join(', ')
}

/** 모두 시점 0에 도착한 라운드 로빈의 평균 대기시간. */
function roundRobinWait(bursts, quantum) {
  const queue = bursts.map((burst) => ({ burst, left: burst }))
  let time = 0
  let wait = 0
  while (queue.length > 0) {
    const job = queue.shift()
    const slice = Math.min(quantum, job.left)
    time += slice
    job.left -= slice
    if (job.left > 0) queue.push(job)
    else wait += time - job.burst
  }
  return wait / bursts.length
}

function divide(pairs, divisor) {
  const keys = [...new Set(pairs.map(([key]) => key))].sort()
  return keys.filter((k) => divisor.every((d) => pairs.some(([key, v]) => key === k && v === d))).join(', ')
}

/** rwxr-x--x 같은 9글자 권한을 비트 9개짜리 수로 바꾼다. */
const modeBits = (text) => [...text].reduce((bits, c) => bits * 2 + (c === '-' ? 0 : 1), 0)
const octal = (bits) => bits.toString(8).padStart(3, '0')

function filePermissions(text, umask) {
  const bits = modeBits(text)
  const changed = (bits | 0o020) & ~0o001
  return [bits, changed, 0o666 & ~umask].map(octal).join(', ')
}

/** 스택을 쓰는 반복문으로 세 가지 순회를 구한다. 트리는 노드별 [왼쪽, 오른쪽]이다. */
function traversals(tree, root) {
  const visit = (order) => {
    const stack = [{ node: root, open: true }]
    let out = ''
    while (stack.length > 0) {
      const { node, open } = stack.pop()
      if (!node) continue
      if (!open) {
        out += node
        continue
      }
      const [left, right] = tree[node] ?? []
      const parts = { L: { node: left, open: true }, N: { node, open: false }, R: { node: right, open: true } }
      stack.push(...[...order].reverse().map((part) => parts[part]))
    }
    return out
  }
  return ['NLR', 'LNR', 'LRN'].map(visit).join(', ')
}

export function computeCalculations() {
  const references = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
  const processes = [[0, 8], [1, 4], [2, 9], [3, 5]]
  return {
    'db-05': divide(
      [['S1', 'DB'], ['S1', 'OS'], ['S2', 'DB'], ['S3', 'OS'], ['S3', 'DB'], ['S3', 'NW']],
      ['DB', 'OS'],
    ),
    'net-01': subnet('192.168.10.130', 26),
    'net-02': flsmHost('200.1.1.0', 24, 8, 3, 4),
    'net-04': [100, 300].map((seq) => seq + 1).join(', '),
    'net-05': congestion(8, 5),
    'net-09': filePermissions('rwxr-x--x', 0o027),
    'sw-19': traversals({ A: ['B', 'C'], B: ['D', 'E'], C: [null, 'F'], E: ['G', null] }, 'A'),
    'sw-05': String(11 - 9 + 2),
    'sw-09': ['FIFO', 'LRU'].map((a) => pageFaults(references, 3, a)).join(', '),
    'sw-13': hrn({ P1: [0, 5], P2: [1, 7], P3: [2, 3], P4: [4, 2] }),
    'sw-14': String(roundRobinWait([5, 2, 4, 3], 2)),
    'sw-10': [false, true].map((p) => averageWait(processes, p)).join(', '),
  }
}

/** 후위 표기식을 스택으로 계산한다. */
function postfix(expression) {
  const apply = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b }
  const stack = []
  for (const token of expression.split(' ')) {
    if (apply[token]) {
      const right = stack.pop()
      stack.push(apply[token](stack.pop(), right))
    } else stack.push(Number(token))
  }
  return stack[0]
}

/** 전위와 중위 순회로 트리를 복원해 후위 순회한다. */
function postorder(pre, inorder) {
  if (pre.length === 0) return []
  const at = inorder.indexOf(pre[0])
  return [
    ...postorder(pre.slice(1, at + 1), inorder.slice(0, at)),
    ...postorder(pre.slice(at + 1), inorder.slice(at + 1)),
    pre[0],
  ]
}

/** 끝 작업까지 가장 오래 걸리는 경로. tasks는 { 이름: [선행 작업, 기간] }이고 선행 작업이 먼저 나온다. */
function criticalPath(tasks) {
  const done = {}
  for (const [name, [before, days]] of Object.entries(tasks)) {
    const previous = [...before].map((b) => done[b]).sort((a, b) => b.days - a.days)[0] ?? { path: [], days: 0 }
    done[name] = { path: [...previous.path, name], days: previous.days + days }
  }
  const { path, days } = Object.values(done).sort((a, b) => b.days - a.days)[0]
  return `${path.join('-')}, ${days}일`
}

/** 필기 계산 문항의 정답 보기를 지문의 조건만으로 다시 구한다. */
export function computeWrittenChoices() {
  const calls = { A: 'BCD', B: 'E', C: 'EF', D: 'E' }
  const [, broadcast, hosts] = subnet('192.168.10.77', 27).split(', ')
  const jobs = { A: [10, 5], B: [6, 2], C: [15, 10], D: [4, 4] }
  const ratio = ([wait, burst]) => (wait + burst) / burst
  const effort = 48000 / 800
  return {
    'wr-sw-13': `${Object.values(calls).filter((to) => to.includes('E')).length}, ${calls.C.length}`,
    'wr-sw-14': String(postfix('5 2 3 + * 4 -')),
    'wr-sw-16': postorder([...'ABDECF'], [...'DBEAFC']).join(' '),
    'wr-db-05': `${3 + 2}, ${4 * 5}`,
    'wr-prog-11': String(averageWait([[0, 8], [1, 4], [3, 1], [5, 3]], true)),
    'wr-prog-12': Object.keys(jobs).sort((a, b) => ratio(jobs[b]) - ratio(jobs[a])).join(', '),
    'wr-prog-14': String(pageFaults([1, 2, 3, 1, 4, 2, 5, 1], 3, 'LRU')),
    'wr-prog-18': `${broadcast}, ${hosts}개`,
    'wr-sys-03': `${effort}인월, ${effort / 5}개월`,
    'wr-sys-06': criticalPath({ A: ['', 3], B: ['A', 5], C: ['A', 2], D: ['B', 4], E: ['C', 6], F: ['DE', 2] }),
    'wr-sys-13': `${2 * (5 - 1)}TB, 1개`,
    'wr-sys-18': `${(12 * 11) / 2}개, ${2 * 12}개`,
  }
}
