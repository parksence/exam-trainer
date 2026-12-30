import type { GradeHint } from './grading.ts'

/**
 * 셸 명령 두 개가 같은 일을 하는지 비교한다. 실행하지 않고 글자만 본다.
 * 위치 인자(서브커맨드, 리소스, 이름)의 순서는 지키고, 플래그는 표기와 순서가 달라도 같게 본다.
 */

// ---------- 토큰 ----------

interface Token {
  text: string
  /** 따옴표 밖에 쓴 파이프, 리다이렉션, 명령 구분 기호 */
  operator?: boolean
}

const OPERATOR = /^(?:\d*(?:>>|>|<<|<)(?:&\d)?|\|\||&&|\||;)/

/** 따옴표를 지키며 나눈다. 따옴표가 닫히지 않았으면 null. */
export function tokenize(command: string): Token[] | null {
  const text = command
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    // 모바일 키보드는 --를 줄표 하나로 바꾼다.
    .replace(/—/g, '--')
    .replace(/[‐‑‒–−]/g, '-')
    .replace(/[\u00a0\u3000]/g, ' ')
    .replace(/\\\r?\n/g, ' ')
    .trim()
    .replace(/^\$\s+/, '')
    .replace(/\s*;+\s*$/, '')
    .replace(/\s*\r?\n\s*/g, ' ; ')
  const tokens: Token[] = []
  let word: string | null = null
  const flush = () => {
    if (word !== null) tokens.push({ text: word })
    word = null
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (c === "'" || c === '"') {
      let j = i + 1
      let inner = ''
      for (; j < text.length && text[j] !== c; j++) {
        if (c === '"' && text[j] === '\\' && /["\\$`]/.test(text[j + 1] ?? '')) j += 1
        inner += text[j]
      }
      if (j >= text.length) return null
      word = (word ?? '') + inner
      i = j
      continue
    }
    if (/\s/.test(c)) {
      flush()
      continue
    }
    // 숫자로 시작하는 2> 같은 기호는 낱말의 첫머리에서만 찾는다.
    const operator = word === null || !/\d/.test(c) ? OPERATOR.exec(text.slice(i))?.[0] : undefined
    if (operator) {
      flush()
      tokens.push({ text: operator, operator: true })
      i += operator.length - 1
      continue
    }
    if (c === '\\' && i + 1 < text.length) i += 1
    word = (word ?? '') + text[i]
  }
  flush()
  return tokens
}

// ---------- 리소스와 플래그 이름 ----------

const RESOURCES: Record<string, string> = {
  pod: 'po pods',
  service: 'svc services',
  deployment: 'deploy deployments',
  namespace: 'ns namespaces',
  configmap: 'cm configmaps',
  networkpolicy: 'netpol networkpolicies',
  persistentvolume: 'pv persistentvolumes',
  persistentvolumeclaim: 'pvc persistentvolumeclaims',
  serviceaccount: 'sa serviceaccounts',
  ingress: 'ing ingresses',
  ingressclass: 'ingressclasses',
  node: 'no nodes',
  replicaset: 'rs replicasets',
  daemonset: 'ds daemonsets',
  statefulset: 'sts statefulsets',
  job: 'jobs',
  cronjob: 'cj cronjobs',
  storageclass: 'sc storageclasses',
  volumesnapshot: 'volumesnapshots',
  httproute: 'httproutes',
  gateway: 'gw gateways',
  gatewayclass: 'gc gatewayclasses',
  secret: 'secrets',
  endpoints: 'ep endpoint',
  endpointslice: 'endpointslices',
  event: 'ev events',
  role: 'roles',
  rolebinding: 'rolebindings',
  clusterrole: 'clusterroles',
  clusterrolebinding: 'clusterrolebindings',
  resourcequota: 'quota resourcequotas',
  limitrange: 'limits limitranges',
  priorityclass: 'pc priorityclasses',
  horizontalpodautoscaler: 'hpa horizontalpodautoscalers',
  poddisruptionbudget: 'pdb poddisruptionbudgets',
  certificatesigningrequest: 'csr certificatesigningrequests',
  customresourcedefinition: 'crd crds customresourcedefinitions',
}
const RESOURCE_OF = new Map(
  Object.entries(RESOURCES).flatMap(([name, aliases]) =>
    [name, ...aliases.split(' ')].map((alias) => [alias, name] as const),
  ),
)

/** 단축명과 복수형을 하나로 맞춘다. deployments.apps처럼 붙인 API 그룹은 뗀다. */
export function normalizeResource(name: string): string {
  const lower = name.toLowerCase()
  return RESOURCE_OF.get(lower) ?? RESOURCE_OF.get(lower.replace(/\..*$/, '')) ?? name
}
const isResource = (name: string) => RESOURCE_OF.has(normalizeResource(name))

const words = (list: string) => new Set(list.split(' '))

const SHORT_FLAGS: Record<string, string> = {
  n: 'namespace',
  o: 'output',
  f: 'filename',
  A: 'all-namespaces',
  l: 'selector',
  c: 'container',
  p: 'patch',
  w: 'watch',
  i: 'stdin',
  t: 'tty',
  k: 'kustomize',
  R: 'recursive',
  L: 'label-columns',
  q: 'quiet',
  r: 'replicas',
  s: 'server',
  h: 'help',
}
/** 같은 글자라도 서브커맨드나 도구에 따라 뜻이 다르다. */
const LOGS_FLAGS = { ...SHORT_FLAGS, f: 'follow', p: 'previous' }
const HELM_FLAGS = { ...SHORT_FLAGS, f: 'values', i: 'install' }

/** 값을 받지 않는 플래그. --watch=true처럼 써도 같게 본다. */
const BOOLEAN_FLAGS = words(
  'all all-containers all-namespaces allow-missing-template-keys attach atomic command containers ' +
    'create-namespace current debug delete-emptydir-data devel disable-eviction expose flatten follow force help ' +
    'ignore-daemonsets ignore-not-found install keep-annotations leave-stdin-open list local merge minify ' +
    'no-headers now overwrite prefix previous print-join-command privileged quiet record recursive ' +
    'reuse-values rm save-config server-side show-kind show-labels show-managed-fields stdin tls timestamps ' +
    'tty upload-certs wait watch watch-only',
)
/** 값을 =로만 받는 플래그. 띄어 쓴 뒷말은 값이 아니라 위치 인자가 된다. */
const EQUALS_ONLY = words('dry-run cascade')
/** 쉼표로 나열하거나 여러 번 써도 되고, 순서가 결과를 바꾸지 않는 플래그 */
const LIST_FLAGS = words('verb resource resource-name selector group label-columns')
/** 플래그와 위치 인자의 규칙을 아는 도구. 나머지 명령은 적은 순서대로 비교한다. */
const FLAG_AWARE = words('kubectl helm kubeadm etcdctl etcdutl crictl')

// ---------- 명령 해석 ----------

interface Command {
  tool: string
  /** 앞에 붙인 환경 변수 (ETCDCTL_API=3) */
  env: string[]
  positionals: string[]
  /** 플래그 이름마다 정렬한 값 목록 */
  flags: Map<string, string[]>
  /** -- 뒤에 그대로 넘기는 명령 */
  rest: string[] | null
  /** --dry-run client처럼 =가 빠진 플래그 */
  needsEquals?: string
}

/** 키 순서와 공백만 다른 JSON을 같게 본다. JSON이 아니면 그대로 둔다. */
function normalizeJson(value: string): string {
  if (!/^\s*[[{]/.test(value)) return value
  const sorted = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sorted)
      : v !== null && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v)
              .sort(([a], [b]) => (a < b ? -1 : 1))
              .map(([k, x]) => [k, sorted(x)]),
          )
        : v
  try {
    return JSON.stringify(sorted(JSON.parse(value)))
  } catch {
    return value
  }
}

function parseFlags(tokens: string[], short: Record<string, string>) {
  const positionals: string[] = []
  const flags = new Map<string, string[]>()
  let rest: string[] | null = null
  let needsEquals: string | undefined
  const add = (name: string, value: string) => flags.set(name, [...(flags.get(name) ?? []), value])

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token === '--') {
      rest = tokens.slice(i + 1)
      break
    }
    if (token.startsWith('--')) {
      const at = token.indexOf('=')
      const name = at < 0 ? token.slice(2) : token.slice(2, at)
      if (at >= 0) add(name, token.slice(at + 1))
      else if (BOOLEAN_FLAGS.has(name)) add(name, 'true')
      else if (EQUALS_ONLY.has(name)) {
        add(name, '')
        if (/^(client|server|none|background|foreground|orphan)$/.test(tokens[i + 1] ?? '')) {
          needsEquals = name
          i += 1
        }
      } else add(name, tokens[++i] ?? '')
      continue
    }
    if (/^-[A-Za-z]/.test(token)) {
      // -it처럼 묶어 쓴 플래그를 한 글자씩 풀고, 값을 받는 글자를 만나면 나머지를 값으로 읽는다.
      for (let k = 1; k < token.length; k++) {
        const name = short[token[k]!] ?? token[k]!
        const attached = token.slice(k + 1)
        if (BOOLEAN_FLAGS.has(name) && !attached.startsWith('=')) {
          add(name, 'true')
          continue
        }
        add(name, attached === '' ? (tokens[++i] ?? '') : attached.replace(/^=/, ''))
        break
      }
      continue
    }
    positionals.push(token)
  }
  return { positionals, flags, rest, needsEquals }
}

/** 리소스 이름이 오는 자리. 서브커맨드가 두 단계면 한 칸 뒤에 있다. */
const RESOURCE_AT: Record<string, number> = {
  ...Object.fromEntries(
    'get describe delete edit label annotate patch scale autoscale expose wait top create taint'
      .split(' ')
      .map((verb) => [verb, 1]),
  ),
  rollout: 2,
  set: 2,
}
/** 파드 이름을 바로 받는 서브커맨드. pod/web과 web이 같다. */
const POD_VERBS = words('logs exec port-forward attach debug')
const NODE_VERBS = words('drain cordon uncordon')

/** 리소스 단축명을 풀고, TYPE/NAME과 TYPE NAME을 같은 모양으로 만든다. */
function normalizePositionals(positionals: string[]): string[] {
  const [verb, ...others] = positionals
  if (verb === undefined) return []
  const out = [verb.toLowerCase(), ...others]
  if (POD_VERBS.has(verb) || NODE_VERBS.has(verb)) {
    const [type, name] = (out[1] ?? '').split('/')
    if (!name) return out
    const kind = normalizeResource(type!)
    out[1] = kind === (NODE_VERBS.has(verb) ? 'node' : 'pod') ? name : `${kind}/${name}`
    return out
  }
  if (verb === 'explain' && out[1]) {
    const [kind, ...path] = out[1].split('.')
    out[1] = [normalizeResource(kind!), ...path].join('.')
    return out
  }
  if (verb === 'auth' && out[1] === 'can-i' && out[3]) {
    const [kind, ...sub] = out[3].split('/')
    out[3] = [normalizeResource(kind!), ...sub].join('/')
    return out
  }
  const at = RESOURCE_AT[verb]
  const target = at === undefined ? undefined : out[at]
  if (at === undefined || target === undefined) return out
  if (!target.includes('/')) {
    out[at] = target.split(',').map(normalizeResource).sort().join(',')
    return out
  }
  // 종류가 같은 TYPE/NAME은 종류를 한 번만 쓴 모양으로 바꾼다. 라벨처럼 뒤에 오는 인자는 그대로 둔다.
  const kind = normalizeResource(target.split('/')[0]!)
  const names: string[] = []
  let end = at
  for (; end < out.length; end++) {
    const [type, name, ...more] = out[end]!.split('/')
    if (!name || more.length > 0 || !isResource(type!) || normalizeResource(type!) !== kind) break
    names.push(name)
  }
  return names.length === 0 ? out : [...out.slice(0, at), kind, ...names, ...out.slice(end)]
}

function normalizeFlags(flags: Map<string, string[]>): Map<string, string[]> {
  return new Map(
    [...flags].map(([name, values]) => {
      const list = LIST_FLAGS.has(name) ? values.flatMap((v) => v.split(',')) : values
      const normal = list.map((v) => (name === 'resource' ? normalizeResource(v) : normalizeJson(v.trim())))
      return [name, normal.sort()]
    }),
  )
}

function parseCommand(all: string[]): Command {
  // 관리자 권한으로 실행해도 하는 일은 같다.
  const tokens = all[0] === 'sudo' ? all.slice(1) : all
  const start = tokens.findIndex((t) => !/^[A-Z_][A-Z0-9_]*=/.test(t))
  const env = tokens.slice(0, start < 0 ? undefined : start).sort()
  const [first = '', ...args] = start < 0 ? [] : tokens.slice(start)
  const tool = first === 'k' ? 'kubectl' : first
  if (!FLAG_AWARE.has(tool)) {
    // 규칙을 모르는 도구는 플래그의 순서도 뜻이 있을 수 있다.
    const positionals = args.flatMap((a) => {
      const m = /^(--[\w-]+)=(.*)$/s.exec(a)
      return m ? [m[1]!, m[2]!] : [a]
    })
    return { tool, env, positionals, flags: new Map(), rest: null }
  }
  const table = tool === 'helm' ? HELM_FLAGS : SHORT_FLAGS
  let parsed = parseFlags(args, table)
  if (tool === 'kubectl' && parsed.positionals[0] === 'logs') parsed = parseFlags(args, LOGS_FLAGS)
  return {
    tool,
    env,
    positionals: tool === 'kubectl' ? normalizePositionals(parsed.positionals) : parsed.positionals,
    flags: normalizeFlags(parsed.flags),
    rest: parsed.rest,
    needsEquals: parsed.needsEquals,
  }
}

interface Pipeline {
  commands: Command[]
  operators: string[]
}

function parsePipeline(tokens: Token[]): Pipeline {
  const groups: string[][] = [[]]
  const operators: string[] = []
  for (const token of tokens) {
    if (token.operator) {
      operators.push(token.text)
      groups.push([])
    } else groups.at(-1)!.push(token.text)
  }
  return { commands: groups.map(parseCommand), operators }
}

// ---------- 비교 ----------

export interface CliComparison {
  isCorrect: boolean
  /** 0~1. 명령을 이루는 요소 중 일치한 비율 */
  similarity: number
  hint: GradeHint
  feedback: string
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i])

const flagText = (names: string[]) => names.map((n) => (n.length === 1 ? `-${n}` : `--${n}`)).join(', ')

/** 무엇이 다른지 한 가지씩 짚는다. 정답의 값은 적지 않고 플래그 이름까지만 알려 준다. */
function compareCommand(user: Command, answer: Command): CliComparison {
  const names = [...new Set([...user.flags.keys(), ...answer.flags.keys()])]
  const missing = names.filter((n) => !user.flags.has(n))
  const extra = names.filter((n) => !answer.flags.has(n))
  const changed = names.filter(
    (n) => user.flags.has(n) && answer.flags.has(n) && !same(user.flags.get(n)!, answer.flags.get(n)!),
  )
  const longest = Math.max(user.positionals.length, answer.positionals.length)
  const matched = answer.positionals.filter((p, i) => p === user.positionals[i]).length
  const restSame = same(user.rest ?? [], answer.rest ?? []) && (user.rest === null) === (answer.rest === null)
  const units = 2 + longest + names.length + (user.rest || answer.rest ? 1 : 0)
  const hits =
    (user.tool === answer.tool ? 1 : 0) +
    (same(user.env, answer.env) ? 1 : 0) +
    matched +
    (names.length - missing.length - extra.length - changed.length) +
    ((user.rest || answer.rest) && restSame ? 1 : 0)
  const similarity = hits / units
  const wrong = (hint: GradeHint, feedback: string): CliComparison => ({
    isCorrect: false,
    similarity: Math.min(similarity, 0.99),
    hint,
    feedback,
  })

  if (user.tool !== answer.tool) return wrong('subcommand', '사용한 도구가 다릅니다. 어떤 명령줄 도구로 하는 일인지 확인하세요.')
  if (user.needsEquals && answer.flags.has(user.needsEquals)) {
    return wrong('syntax', `--${user.needsEquals}은 값을 띄어 쓸 수 없습니다. 등호(=)로 붙여 쓰세요.`)
  }
  if (user.positionals[0] !== answer.positionals[0]) {
    return wrong(
      'subcommand',
      user.positionals.length === 0 ? '서브커맨드가 빠졌습니다.' : '서브커맨드가 다릅니다. 하려는 동작에 맞는지 확인하세요.',
    )
  }
  const verb = answer.positionals[0]!
  if (answer.tool === 'kubectl') {
    const kindAt = RESOURCE_AT[verb] ?? (verb === 'auth' ? 3 : 0)
    for (let i = 1; i <= kindAt; i++) {
      if (answer.positionals[i] === undefined || user.positionals[i] === answer.positionals[i]) continue
      return i < kindAt
        ? wrong('subcommand', `${verb} 뒤에 오는 세부 동작이 다릅니다.`)
        : wrong('argument', '리소스 종류가 빠졌거나 다릅니다.')
    }
  }

  const notes: string[] = []
  let hint: GradeHint = 'none'
  const note = (kind: GradeHint, text: string) => {
    if (hint === 'none') hint = kind
    notes.push(text)
  }
  if (missing.length > 0) note('missing-flag', `빠진 플래그가 있습니다: ${flagText(missing)}.`)
  if (changed.length > 0) note('flag-value', `값이 다른 플래그가 있습니다: ${flagText(changed)}.`)
  if (extra.length > 0) note('extra-flag', `필요 없는 플래그가 있습니다: ${flagText(extra)}.`)
  if (matched < longest) {
    note(
      'argument',
      user.positionals.length < answer.positionals.length
        ? '이름 같은 인자가 빠졌습니다.'
        : user.positionals.length > answer.positionals.length
          ? '필요 없는 인자가 있습니다.'
          : '이름 같은 인자의 값이나 순서가 다릅니다.',
    )
  }
  if (!restSame) {
    note(
      'argument',
      answer.rest === null
        ? '-- 뒤에 필요 없는 명령이 있습니다.'
        : user.rest === null
          ? '컨테이너에서 실행할 명령은 -- 뒤에 써야 합니다.'
          : '-- 뒤에 쓴 명령이 다릅니다.',
    )
  }
  if (!same(user.env, answer.env)) note('argument', '명령 앞에 쓰는 환경 변수를 확인하세요.')
  return notes.length === 0
    ? { isCorrect: true, similarity: 1, hint: 'none', feedback: '정답입니다.' }
    : wrong(hint, notes.join(' '))
}

function comparePipeline(user: Pipeline, answer: Pipeline): CliComparison {
  const results = answer.commands.map((c, i) => compareCommand(user.commands[i] ?? parseCommand([]), c))
  const similarity = results.reduce((sum, r) => sum + r.similarity, 0) / results.length
  const wrong = results.find((r) => !r.isCorrect)
  if (!same(user.operators, answer.operators)) {
    return {
      isCorrect: false,
      similarity: Math.min(similarity, 0.9),
      hint: 'syntax',
      feedback:
        answer.operators.length === 0
          ? '파이프나 리다이렉션 없이 명령 하나로 할 수 있습니다.'
          : '파이프(|)나 리다이렉션(>) 구성이 다릅니다.',
    }
  }
  return wrong ? { ...wrong, similarity } : results[0]!
}

/** 허용 정답 중 가장 가까운 것과 비교한 결과를 돌려준다. */
export function compareCli(userCommand: string, answers: readonly string[]): CliComparison & { matched?: string } {
  const tokens = tokenize(userCommand)
  if (tokens === null) {
    return { isCorrect: false, similarity: 0, hint: 'syntax', feedback: '따옴표가 닫히지 않았습니다.' }
  }
  const user = parsePipeline(tokens)
  let best: CliComparison | undefined
  for (const answer of answers) {
    const expected = tokenize(answer)
    if (!expected) continue
    const result = comparePipeline(user, parsePipeline(expected))
    if (result.isCorrect) return { ...result, matched: answer }
    if (!best || result.similarity > best.similarity) best = result
  }
  return best ?? { isCorrect: false, similarity: 0, hint: 'none', feedback: '오답입니다.' }
}
