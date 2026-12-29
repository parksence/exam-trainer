// verify-questions.mjs에서 쓰는 SQL 실행 환경과 계산 문제의 독립 구현.
// 문제 데이터를 참조하지 않고 지문의 조건만으로 정답을 다시 구한다.
import { DatabaseSync } from 'node:sqlite'

export const SQL_FIXTURES = {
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
}

export function runSql({ setup, rewrite }, sql) {
  let query = sql
  if (rewrite) {
    if (!sql.includes(rewrite[0])) throw new Error(`치환할 구문이 없습니다: ${rewrite[0]}`)
    query = sql.replace(...rewrite)
  }
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(setup)
    return query
      .split(';')
      .filter((statement) => statement.trim())
      .flatMap((statement) => {
        const prepared = db.prepare(statement)
        prepared.setReturnArrays(true)
        return prepared.all().map((row) => row.map((v) => (v === null ? 'NULL' : String(v))).join(' '))
      })
      .join('\n')
  } finally {
    db.close()
  }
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

function divide(pairs, divisor) {
  const keys = [...new Set(pairs.map(([key]) => key))].sort()
  return keys.filter((k) => divisor.every((d) => pairs.some(([key, v]) => key === k && v === d))).join(', ')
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
    'sw-05': String(11 - 9 + 2),
    'sw-09': ['FIFO', 'LRU'].map((a) => pageFaults(references, 3, a)).join(', '),
    'sw-10': [false, true].map((p) => averageWait(processes, p)).join(', '),
  }
}
