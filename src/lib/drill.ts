import type { TraceStep } from '../types/exam.ts'
import { type Rng, shuffle } from './srs.ts'

export type DrillKind = 'subnet' | 'cyclomatic' | 'chmod' | 'paging' | 'scheduling'

export const DRILL_KINDS: ReadonlyArray<{ value: DrillKind; label: string }> = [
  { value: 'subnet', label: '서브넷팅' },
  { value: 'cyclomatic', label: '순환복잡도' },
  { value: 'chmod', label: '파일 권한' },
  { value: 'paging', label: '페이지 교체' },
  { value: 'scheduling', label: 'CPU 스케줄링' },
]

export interface DrillProblem {
  kind: DrillKind
  title: string
  /** 표와 목록을 쓸 수 있는 지문 */
  prompt: string
  answer: string
  /**
   * - number: 값이 같으면 정답 (7과 7.0, 단위는 무시)
   * - list: 구분 기호와 관계없이 값과 순서가 같으면 정답
   * - symbol: rwx 표기처럼 붙임표까지 같아야 정답
   */
  match: 'number' | 'list' | 'symbol'
  /** 입력란에 보여 줄 답의 형식 */
  placeholder: string
  traceSteps: TraceStep[]
}

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1))
const choose = <T>(rng: Rng, list: readonly T[]): T => list[int(rng, 0, list.length - 1)]!

// ---------- 서브넷팅 ----------

export const formatIp = (n: number): string => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')
const binary = (n: number) => n.toString(2).padStart(8, '0')

function randomNetwork(rng: Rng): [number, number, number] {
  return choose<() => [number, number, number]>(rng, [
    () => [10, int(rng, 0, 255), int(rng, 0, 255)],
    () => [172, int(rng, 16, 31), int(rng, 0, 255)],
    () => [192, 168, int(rng, 0, 255)],
  ])()
}

function subnetProblem(rng: Rng): DrillProblem {
  const [a, b, c] = randomNetwork(rng)
  const base = a * 2 ** 24 + b * 2 ** 16 + c * 2 ** 8
  const variant = choose(rng, ['range', 'host', 'flsm'] as const)

  if (variant === 'flsm') {
    const borrowed = int(rng, 1, 4)
    const count = 2 ** borrowed
    const size = 256 / count
    const nth = int(rng, 2, count)
    const start = (nth - 1) * size
    return {
      kind: 'subnet',
      title: 'FLSM으로 나눈 서브넷의 주소',
      prompt: `${formatIp(base)}/24 네트워크를 FLSM으로 크기가 같은 서브넷 ${count}개로 나누었다. 주소가 작은 것부터 세어 ${nth}번째 서브넷의 네트워크 주소와 브로드캐스트 주소를 차례로 쓰시오.`,
      answer: `${formatIp(base + start)}, ${formatIp(base + start + size - 1)}`,
      match: 'list',
      placeholder: '네트워크 주소, 브로드캐스트 주소',
      traceSteps: [
        { title: '빌려 올 비트', state: `2^${borrowed} = ${count}`, note: `호스트 비트에서 ${borrowed}비트를 빌려 /${24 + borrowed}가 된다` },
        { title: '서브넷의 크기', state: `256 / ${count} = ${size}`, note: `마지막 옥텟이 ${size}씩 커진다` },
        { title: '네트워크 주소', state: `(${nth} - 1) * ${size} = ${start}`, note: formatIp(base + start) },
        { title: '브로드캐스트 주소', state: `${start} + ${size} - 1 = ${start + size - 1}`, note: formatIp(base + start + size - 1) },
      ],
    }
  }

  const prefix = int(rng, 25, 30)
  const size = 2 ** (32 - prefix)
  const hosts = size - 2
  const last = int(rng, 1, 254)
  const start = Math.floor(last / size) * size
  const steps: TraceStep[] = [
    { title: '서브넷의 크기', state: `2^(32 - ${prefix}) = ${size}`, note: `서브넷 마스크는 255.255.255.${256 - size}` },
    {
      title: '네트워크 주소',
      state: `${binary(last)} AND ${binary(256 - size)} = ${binary(start)}`,
      note: `${last}가 속한 구간은 ${start}~${start + size - 1}이므로 ${formatIp(base + start)}`,
    },
  ]
  if (variant === 'host') {
    const nth = int(rng, 1, hosts)
    return {
      kind: 'subnet',
      title: 'N번째 호스트의 IP 주소',
      prompt: `IP 주소가 ${formatIp(base + last)}/${prefix}인 호스트가 속한 서브넷에서, 호스트에 할당할 수 있는 주소 가운데 ${nth}번째 IP 주소를 쓰시오. (네트워크 주소 바로 다음이 첫 번째이다)`,
      answer: formatIp(base + start + nth),
      match: 'list',
      placeholder: '예: 192.168.0.1',
      traceSteps: [
        ...steps,
        { title: `${nth}번째 호스트`, state: `${start} + ${nth} = ${start + nth}`, note: formatIp(base + start + nth) },
      ],
    }
  }
  return {
    kind: 'subnet',
    title: 'CIDR의 주소 범위',
    prompt: `IP 주소가 ${formatIp(base + last)}/${prefix}인 호스트가 속한 서브넷의 네트워크 주소, 브로드캐스트 주소, 할당 가능한 호스트 수를 차례로 쓰시오.`,
    answer: `${formatIp(base + start)}, ${formatIp(base + start + size - 1)}, ${hosts}`,
    match: 'list',
    placeholder: '네트워크, 브로드캐스트, 호스트 수',
    traceSteps: [
      ...steps,
      { title: '브로드캐스트 주소', state: `${start} + ${size} - 1 = ${start + size - 1}`, note: formatIp(base + start + size - 1) },
      { title: '호스트 수', state: `${size} - 2 = ${hosts}`, note: '네트워크 주소와 브로드캐스트 주소는 할당할 수 없다' },
    ],
  }
}

// ---------- 순환복잡도 ----------

function cyclomaticProblem(rng: Rng): DrillProblem {
  const nodes = int(rng, 5, 8)
  // 1 → 2 → … → N을 잇고 서로 다른 노드에 분기를 하나씩 더해, 모든 노드가 시작과 끝에 이어지게 한다.
  const next = Array.from({ length: nodes }, (_, i) => (i + 1 < nodes ? [i + 2] : []))
  const branches = int(rng, 1, 4)
  for (const from of shuffle(Array.from({ length: nodes - 1 }, (_, i) => i + 1), rng).slice(0, branches)) {
    const targets = Array.from({ length: nodes }, (_, i) => i + 1).filter((to) => to !== from && to !== from + 1)
    next[from - 1]!.push(choose(rng, targets))
  }
  const edges = nodes - 1 + branches
  const answer = edges - nodes + 2
  const rows = next.map((to, i) => `| ${i + 1} | ${to.length > 0 ? [...to].sort((x, y) => x - y).join(', ') : '없음'} |`)
  return {
    kind: 'cyclomatic',
    title: 'McCabe 순환복잡도',
    prompt: `제어 흐름 그래프의 노드와 각 노드에서 나가는 간선이 다음과 같다. 1번이 시작, ${nodes}번이 끝일 때 McCabe의 순환복잡도 V(G)를 구하시오.\n\n| 노드 | 간선이 향하는 노드 |\n|---|---|\n${rows.join('\n')}`,
    answer: String(answer),
    match: 'number',
    placeholder: '숫자',
    traceSteps: [
      { title: '노드 수', state: `N = ${nodes}` },
      { title: '간선 수', state: `E = ${next.map((to) => to.length).join(' + ')} = ${edges}`, note: '노드마다 나가는 간선을 더한다' },
      { title: '공식 적용', state: `V(G) = E - N + 2 = ${edges} - ${nodes} + 2 = ${answer}` },
      { title: '검산', state: `분기 노드 ${branches}개 + 1 = ${answer}`, note: '두 갈래로 나뉘는 노드의 수에 1을 더해도 같다' },
    ],
  }
}

// ---------- 파일 권한 ----------

const RWX = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx'] as const
const OWNERS = ['소유자', '그룹', '기타 사용자'] as const

function chmodProblem(rng: Rng): DrillProblem {
  const digits = [int(rng, 4, 7), int(rng, 0, 7), int(rng, 0, 7)]
  const symbol = digits.map((d) => RWX[d]).join('')
  const octal = digits.join('')
  const toOctal = rng() < 0.5
  const steps = digits.map((d, i): TraceStep => {
    const sum = [4, 2, 1].map((bit) => (d & bit ? bit : 0)).join(' + ')
    return toOctal
      ? { title: OWNERS[i]!, state: `${RWX[d]} → ${sum} = ${d}` }
      : { title: OWNERS[i]!, state: `${d} = ${sum} → ${RWX[d]}` }
  })
  return toOctal
    ? {
        kind: 'chmod',
        title: '기호 권한을 8진수로 변환',
        prompt: `리눅스에서 파일의 권한이 \`${symbol}\`로 표시되었다. chmod 명령에 쓸 3자리 8진수로 바꾸시오.`,
        answer: octal,
        match: 'symbol',
        placeholder: '예: 755',
        traceSteps: [...steps, { title: '이어 쓰기', state: octal, note: 'r은 4, w는 2, x는 1이다' }],
      }
    : {
        kind: 'chmod',
        title: '8진수 권한을 기호로 변환',
        prompt: `리눅스에서 \`chmod ${octal} data.txt\`를 실행했다. 파일의 권한을 rwx와 붙임표(-)로 된 9글자로 쓰시오.`,
        answer: symbol,
        match: 'symbol',
        placeholder: '예: rwxr-xr-x',
        traceSteps: [...steps, { title: '이어 쓰기', state: symbol, note: 'r은 4, w는 2, x는 1이고 없는 권한은 -로 쓴다' }],
      }
}

// ---------- 페이지 교체 ----------

function pagingProblem(rng: Rng): DrillProblem {
  const algorithm = choose(rng, ['FIFO', 'LRU'] as const)
  const frames = int(rng, 3, 4)
  const pages = frames + 2
  const length = int(rng, 10, 12)
  const references: number[] = []
  while (references.length < length) {
    const page = int(rng, 1, pages)
    // 같은 페이지를 잇달아 참조하면 항상 적중이라 연습이 되지 않는다.
    if (page !== references.at(-1)) references.push(page)
  }

  // 맨 앞이 다음에 내보낼 페이지가 되도록 늘어놓는다.
  let memory: number[] = []
  let faults = 0
  const traceSteps = references.map((page, i): TraceStep => {
    const title = `${i + 1}번째 참조: ${page}`
    if (memory.includes(page)) {
      if (algorithm === 'LRU') memory = [...memory.filter((p) => p !== page), page]
      return { title, state: `[${memory.join(', ')}]`, note: `적중, 부재 ${faults}회` }
    }
    faults += 1
    const out = memory.length === frames ? memory[0] : undefined
    memory = [...(out === undefined ? memory : memory.slice(1)), page]
    return { title, state: `[${memory.join(', ')}]`, note: `${out === undefined ? '부재' : `부재, ${out} 교체`}, 부재 ${faults}회` }
  })
  const rule = algorithm === 'FIFO' ? '먼저 들어온 순서' : '오래전에 참조한 순서'
  return {
    kind: 'paging',
    title: `${algorithm} 페이지 부재 횟수`,
    prompt: `페이지 프레임이 ${frames}개이고 처음에는 모두 비어 있다. 참조열이 다음과 같을 때 ${algorithm} 알고리즘의 페이지 부재 횟수를 구하시오.\n\n${references.join(', ')}`,
    answer: String(faults),
    match: 'number',
    placeholder: '숫자',
    traceSteps: [
      { title: '표기 방법', state: `[ ] 안은 ${rule}이다`, note: '프레임이 가득 차면 맨 앞의 페이지를 내보낸다' },
      ...traceSteps,
    ],
  }
}

// ---------- CPU 스케줄링 ----------

export type SchedulingAlgorithm = 'SJF' | 'SRT' | 'HRN' | 'RR'

export interface Process {
  name: string
  arrival: number
  burst: number
}

export interface Schedule {
  /** 실제로 실행한 구간. 같은 프로세스가 이어지면 하나로 합친다 */
  slices: Array<{ name: string; start: number; end: number; note?: string }>
  /** 프로세스별 완료 시각 */
  finish: Record<string, number>
}

/** 규칙이 같으면 먼저 도착한 프로세스, 도착 시각도 같으면 목록에서 앞선 프로세스를 고른다. */
export function schedule(algorithm: SchedulingAlgorithm, processes: readonly Process[], quantum = 2): Schedule {
  const jobs = processes.map((p) => ({ ...p, left: p.burst })).sort((a, b) => a.arrival - b.arrival)
  const slices: Schedule['slices'] = []
  const finish: Schedule['finish'] = {}
  const waiting = [...jobs]
  const ready: typeof jobs = []
  let time = 0
  const admit = () => {
    while (waiting[0] && waiting[0].arrival <= time) ready.push(waiting.shift()!)
  }
  const run = (job: (typeof jobs)[number], length: number, note?: string) => {
    const previous = slices.at(-1)
    if (previous?.name === job.name && previous.end === time) previous.end += length
    else slices.push({ name: job.name, start: time, end: time + length, ...(note ? { note } : {}) })
    time += length
    job.left -= length
    if (job.left === 0) finish[job.name] = time
  }

  while (ready.length > 0 || waiting.length > 0) {
    admit()
    if (ready.length === 0) {
      time = waiting[0]!.arrival
      continue
    }
    if (algorithm === 'RR') {
      const job = ready.shift()!
      run(job, Math.min(quantum, job.left))
      // 실행하는 동안 도착한 프로세스가 먼저 줄을 서고, 쓰던 프로세스는 그 뒤로 간다.
      admit()
      if (job.left > 0) ready.push(job)
      continue
    }
    const waited = (j: Process) => time - j.arrival
    const better = (a: (typeof jobs)[number], b: (typeof jobs)[number]) =>
      algorithm === 'HRN'
        ? // 나눗셈 오차가 없도록 (대기 + 실행) / 실행을 서로 곱해 비교한다.
          (waited(a) + a.burst) * b.burst > (waited(b) + b.burst) * a.burst
        : a.left < b.left
    // ready는 도착한 순서이므로 규칙이 같으면 앞의 것이 남는다.
    const job = ready.reduce((best, j) => (better(j, best) ? j : best))
    const note =
      algorithm === 'HRN' && ready.length > 1
        ? ready.map((j) => `${j.name} = (${waited(j)} + ${j.burst}) / ${j.burst}`).join(', ')
        : undefined
    run(job, algorithm === 'SRT' ? 1 : job.left, note)
    if (job.left === 0) ready.splice(ready.indexOf(job), 1)
  }
  return { slices, finish }
}

const RULES: Record<SchedulingAlgorithm, string> = {
  SJF: '비선점 SJF',
  SRT: 'SRT(선점형 SJF)',
  HRN: 'HRN',
  RR: 'RR(라운드 로빈)',
}

function schedulingProblem(rng: Rng): DrillProblem {
  const algorithm = choose(rng, ['SJF', 'SRT', 'HRN', 'RR'] as const)
  const quantum = int(rng, 2, 3)
  let arrival = 0
  const processes = Array.from({ length: 4 }, (_, i): Process => {
    if (i > 0) arrival += int(rng, 1, 2)
    return { name: `P${i + 1}`, arrival, burst: int(rng, 2, 9) }
  })
  const { slices, finish } = schedule(algorithm, processes, quantum)
  const waits = processes.map((p) => finish[p.name]! - p.arrival - p.burst)
  const total = waits.reduce((a, b) => a + b, 0)
  const order = [...processes].sort((a, b) => finish[a.name]! - finish[b.name]!).map((p) => p.name)
  const askOrder = rng() < 0.35
  const table = `| 프로세스 | 도착 시각 | 실행 시간 |\n|---|---|---|\n${processes.map((p) => `| ${p.name} | ${p.arrival} | ${p.burst} |`).join('\n')}`
  const rule = algorithm === 'RR' ? `, 시간 할당량이 ${quantum}` : ''
  const tie =
    algorithm === 'RR'
      ? '할당량을 다 쓴 시점에 새로 도착한 프로세스가 있으면 새 프로세스가 먼저 준비 큐에 들어간다.'
      : '조건이 같으면 먼저 도착한 프로세스를 실행한다.'
  return {
    kind: 'scheduling',
    title: `${algorithm} ${askOrder ? '완료 순서' : '평균 대기시간'}`,
    prompt: `스케줄링이 ${RULES[algorithm]}${rule}일 때 ${askOrder ? '프로세스가 끝나는 순서를 쓰시오' : '네 프로세스의 평균 대기시간을 구하시오'}. ${tie}\n\n${table}`,
    answer: askOrder ? order.join(', ') : String(total / 4),
    match: askOrder ? 'list' : 'number',
    placeholder: askOrder ? '예: P1, P2, P3, P4' : '숫자 (소수 가능)',
    traceSteps: [
      ...slices.map(
        (s): TraceStep => ({
          title: `${s.name} 실행`,
          state: `${s.start} ~ ${s.end}`,
          ...(s.note || finish[s.name] === s.end
            ? { note: [s.note && `응답률: ${s.note}`, finish[s.name] === s.end && `${s.name} 완료`].filter(Boolean).join(' · ') }
            : {}),
        }),
      ),
      askOrder
        ? { title: '완료 순서', state: order.join(' → '), note: order.map((n) => `${n} = ${finish[n]}`).join(', ') }
        : {
            title: '대기시간 계산',
            state: processes.map((p, i) => `${p.name} = ${finish[p.name]} - ${p.arrival} - ${p.burst} = ${waits[i]}`).join(', '),
            note: `완료 시각 - 도착 시각 - 실행 시간. 평균은 ${total} / 4 = ${total / 4}`,
          },
    ],
  }
}

// ---------- 공통 ----------

const GENERATORS: Record<DrillKind, (rng: Rng) => DrillProblem> = {
  subnet: subnetProblem,
  cyclomatic: cyclomaticProblem,
  chmod: chmodProblem,
  paging: pagingProblem,
  scheduling: schedulingProblem,
}

/** 같은 rng(시드)를 넘기면 언제나 같은 문제를 만든다. */
export function generateDrill(kind: DrillKind | 'all', rng: Rng = Math.random): DrillProblem {
  return GENERATORS[kind === 'all' ? choose(rng, DRILL_KINDS).value : kind](rng)
}

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‐‑‒–—−]/g, '-')
    .trim()

export function checkDrill(input: string, problem: Pick<DrillProblem, 'answer' | 'match'>): boolean {
  const text = normalize(input)
  const answer = normalize(problem.answer)
  switch (problem.match) {
    case 'number': {
      const value = /^(?:v\(g\)\s*=\s*)?(\d+(?:\.\d+)?|\.\d+)\s*(?:회|번|개|초|ms)?$/.exec(text)?.[1]
      return value !== undefined && Number(value) === Number(answer)
    }
    case 'list': {
      // P1 → P2, "1 2", "14개"처럼 구분 기호나 단위가 달라도 값의 순서만 비교한다.
      const values = (s: string) => s.match(/\d+(?:\.\d+)*/g)?.join(' ') ?? ''
      return values(text) === values(answer)
    }
    case 'symbol':
      return text.replace(/\s+/g, '') === answer
  }
}
