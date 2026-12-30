import { parseAllDocuments, stringify as toYaml } from 'yaml'
import {
  canPerformRbac,
  canonicalKind,
  checkNetworkPolicyAllow,
  deleteObject,
  dirExists,
  ensureNamespace,
  findObject,
  isClusterScoped,
  type K8sCluster,
  type K8sObject,
  listDir,
  listObjects,
  resolvePath,
  upsertObject,
} from './k8sCluster.ts'
import { tokenize } from './kubectl.ts'

export interface EditorOpenRequest {
  path: string
  content: string
  mode: 'file' | 'k8s-edit'
  k8sTarget?: { kind: string; name: string; namespace: string }
}

export interface ShellRunResult {
  output: string
  tone: 'normal' | 'ok' | 'warn' | 'err'
  clear?: boolean
  openEditor?: EditorOpenRequest
}

// ---------- Flag 파싱 헬퍼 ----------

interface ParsedArgs {
  positionals: string[]
  flags: Map<string, string[]>
  rest: string[]
}

const BOOL_FLAGS = new Set([
  'A', 'all-namespaces', 'all', 'a', 'l', 'p', 'previous', 'f', 'follow', 'i', 't', 'w', 'watch',
  'ignore-daemonsets', 'delete-emptydir-data', 'force', 'install', 'now', 'print-join-command',
  'no-pager', 'd', 'decode', 'n', 'r', 'rf', 'v', 'E', 'wide',
])

function parseCliArgs(args: string[], shortMap: Record<string, string> = {}, boolSet = BOOL_FLAGS): ParsedArgs {
  const positionals: string[] = []
  const flags = new Map<string, string[]>()
  const rest: string[] = []
  const add = (k: string, v: string) => flags.set(k, [...(flags.get(k) ?? []), v])

  for (let i = 0; i < args.length; i++) {
    const tok = args[i]!
    if (tok === '--') {
      rest.push(...args.slice(i + 1))
      break
    }
    if (tok.startsWith('--')) {
      const eq = tok.indexOf('=')
      if (eq >= 0) {
        add(tok.slice(2, eq), tok.slice(eq + 1))
      } else {
        const name = tok.slice(2)
        if (boolSet.has(name)) add(name, 'true')
        else add(name, args[++i] ?? '')
      }
      continue
    }
    if (/^-[A-Za-z]/.test(tok)) {
      for (let k = 1; k < tok.length; k++) {
        const ch = tok[k]!
        const mapped = shortMap[ch] ?? ch
        const tail = tok.slice(k + 1)
        if (boolSet.has(ch) && !shortMap[ch] && !tail.startsWith('=')) {
          add(mapped, 'true')
          continue
        }
        if (boolSet.has(mapped) && !tail.startsWith('=')) {
          add(mapped, 'true')
          continue
        }
        add(mapped, tail === '' ? (args[++i] ?? '') : tail.replace(/^=/, ''))
        break
      }
      continue
    }
    positionals.push(tok)
  }
  return { positionals, flags, rest }
}

const getFlag = (flags: Map<string, string[]>, name: string): string | undefined => flags.get(name)?.at(-1)
const hasFlag = (flags: Map<string, string[]>, name: string): boolean => flags.has(name)

const KUBECTL_SHORT: Record<string, string> = {
  n: 'namespace',
  o: 'output',
  f: 'filename',
  A: 'all-namespaces',
  l: 'selector',
  c: 'container',
  p: 'patch',
  r: 'replicas',
}

const KUBECTL_BOOL = new Set([
  'A', 'all-namespaces', 'ignore-daemonsets', 'delete-emptydir-data', 'force',
  'previous', 'follow', 'watch', 'show-labels', 'no-headers', 'i', 't', 'stdin', 'tty', 'rm',
])

// ---------- 간단한 JSONPath 평가기 (-o jsonpath='...') ----------

function evalJsonPath(obj: unknown, expr: string): string {
  const cleaned = expr.trim().replace(/^\{|\}$/g, '')
  if (!cleaned.startsWith('.')) return ''
  const segs = cleaned.slice(1).split('.')
  let cur: unknown = obj
  for (const seg of segs) {
    if (cur === null || cur === undefined) return ''
    const arrMatch = seg.match(/^([^[]+)\[(\d+|\*)\]$/)
    if (arrMatch) {
      const key = arrMatch[1]!
      const idx = arrMatch[2]!
      const next = (cur as Record<string, unknown>)[key]
      if (!Array.isArray(next)) return ''
      if (idx === '*') return next.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ')
      cur = next[Number(idx)]
    } else {
      cur = (cur as Record<string, unknown>)[seg]
    }
  }
  if (cur === null || cur === undefined) return ''
  return typeof cur === 'object' ? JSON.stringify(cur) : String(cur)
}

function deepMerge(target: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...target }
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k] as Record<string, unknown>, v as Record<string, unknown>)
    } else {
      out[k] = v
    }
  }
  return out
}

// ---------- 출력 테이블 포맷터 ----------

function padTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? '').length)))
  const fmt = (cols: string[]) => cols.map((c, i) => (i === cols.length - 1 ? c : c.padEnd(widths[i]! + 3))).join('')
  return [fmt(headers), ...rows.map(fmt)].join('\n')
}

function formatObjectTable(kind: string, objs: K8sObject[], wide: boolean, allNs: boolean): string {
  const k = canonicalKind(kind)
  if (objs.length === 0) return `No resources found.`

  if (k === 'Node') {
    const headers = wide
      ? ['NAME', 'STATUS', 'ROLES', 'AGE', 'VERSION', 'INTERNAL-IP']
      : ['NAME', 'STATUS', 'ROLES', 'AGE', 'VERSION']
    const rows = objs.map((n) => {
      const ready = n.status?.ready !== false
      const sched = n.spec?.unschedulable === true ? ',SchedulingDisabled' : ''
      const status = `${ready ? 'Ready' : 'NotReady'}${sched}`
      const base = [n.metadata.name, status, String(n.status?.role ?? '<none>'), '14d', String(n.status?.version ?? 'v1.37.2')]
      return wide ? [...base, String(n.status?.internalIP ?? '10.0.0.11')] : base
    })
    return padTable(headers, rows)
  }

  if (k === 'Pod') {
    const headers = [
      ...(allNs ? ['NAMESPACE'] : []),
      'NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE',
      ...(wide ? ['IP', 'NODE'] : []),
    ]
    const rows = objs.map((p) => {
      const st = p.status ?? {}
      return [
        ...(allNs ? [p.metadata.namespace ?? 'default'] : []),
        p.metadata.name,
        String(st.ready ?? '1/1'),
        String(st.phase ?? 'Running'),
        String(st.restarts ?? 0),
        '12m',
        ...(wide ? [String(st.podIP ?? '10.244.1.24'), String(st.nodeName ?? 'worker-1')] : []),
      ]
    })
    return padTable(headers, rows)
  }

  if (k === 'Deployment') {
    const headers = [
      ...(allNs ? ['NAMESPACE'] : []),
      'NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', 'AGE',
      ...(wide ? ['CONTAINERS', 'IMAGES'] : []),
    ]
    const rows = objs.map((d) => {
      const rep = Number(d.spec?.replicas ?? d.status?.replicas ?? 1)
      const ready = Number(d.status?.readyReplicas ?? rep)
      const containers = (((d.spec?.template as Record<string, unknown> | undefined)?.spec as Record<string, unknown> | undefined)?.containers as Array<{ name: string; image: string }> | undefined) ?? []
      return [
        ...(allNs ? [d.metadata.namespace ?? 'default'] : []),
        d.metadata.name,
        `${ready}/${rep}`,
        String(rep),
        String(ready),
        '18m',
        ...(wide ? [containers.map((c) => c.name).join(','), containers.map((c) => c.image).join(',')] : []),
      ]
    })
    return padTable(headers, rows)
  }

  if (k === 'Service') {
    const headers = [...(allNs ? ['NAMESPACE'] : []), 'NAME', 'TYPE', 'CLUSTER-IP', 'PORT(S)', 'AGE']
    const rows = objs.map((s) => {
      const ports = ((s.spec?.ports as Array<{ port?: number; nodePort?: number; protocol?: string }> | undefined) ?? [])
        .map((p) => `${p.port ?? 80}${p.nodePort ? `:${p.nodePort}` : ''}/${p.protocol ?? 'TCP'}`)
        .join(',') || '80/TCP'
      return [
        ...(allNs ? [s.metadata.namespace ?? 'default'] : []),
        s.metadata.name,
        String(s.spec?.type ?? 'ClusterIP'),
        String(s.spec?.clusterIP ?? '10.96.42.10'),
        ports,
        '15m',
      ]
    })
    return padTable(headers, rows)
  }

  if (k === 'PersistentVolume') {
    const headers = ['NAME', 'CAPACITY', 'ACCESS MODES', 'RECLAIM POLICY', 'STATUS', 'STORAGECLASS']
    const rows = objs.map((pv) => [
      pv.metadata.name,
      String((pv.spec?.capacity as Record<string, string> | undefined)?.storage ?? '5Gi'),
      ((pv.spec?.accessModes as string[] | undefined) ?? ['ReadWriteOnce']).join(','),
      String(pv.spec?.persistentVolumeReclaimPolicy ?? 'Retain'),
      String(pv.status?.phase ?? 'Available'),
      String(pv.spec?.storageClassName ?? 'manual'),
    ])
    return padTable(headers, rows)
  }

  if (k === 'PersistentVolumeClaim') {
    const headers = [...(allNs ? ['NAMESPACE'] : []), 'NAME', 'STATUS', 'CAPACITY', 'ACCESS MODES', 'STORAGECLASS']
    const rows = objs.map((pvc) => [
      ...(allNs ? [pvc.metadata.namespace ?? 'default'] : []),
      pvc.metadata.name,
      String(pvc.status?.phase ?? 'Bound'),
      String((pvc.spec?.resources as Record<string, Record<string, string>> | undefined)?.requests?.storage ?? pvc.status?.capacity ?? '5Gi'),
      ((pvc.spec?.accessModes as string[] | undefined) ?? ['ReadWriteOnce']).join(','),
      String(pvc.spec?.storageClassName ?? 'standard'),
    ])
    return padTable(headers, rows)
  }

  const scoped = isClusterScoped(k)
  const headers = [...(allNs && !scoped ? ['NAMESPACE'] : []), 'NAME', 'KIND', 'AGE']
  const rows = objs.map((o) => [
    ...(allNs && !scoped ? [o.metadata.namespace ?? 'default'] : []),
    o.metadata.name,
    o.kind,
    '10m',
  ])
  return padTable(headers, rows)
}

// ---------- kubectl 실행기 ----------

function splitKindName(args: string[], startIndex: number): { kind: string; name?: string; extra: string[] } {
  const first = args[startIndex] ?? ''
  if (first.includes('/')) {
    const [k, n] = first.split('/')
    return { kind: canonicalKind(k!), name: n, extra: args.slice(startIndex + 1) }
  }
  return { kind: canonicalKind(first), name: args[startIndex + 1], extra: args.slice(startIndex + 2) }
}

function runKubectl(cluster: K8sCluster, args: string[], stdin: string): ShellRunResult {
  const verb = (args[0] ?? '').toLowerCase()
  const shortMap = verb === 'logs' ? { ...KUBECTL_SHORT, f: 'follow', p: 'previous' } : KUBECTL_SHORT
  const parsed = parseCliArgs(args.slice(1), shortMap, KUBECTL_BOOL)
  const ns = getFlag(parsed.flags, 'namespace') ?? 'default'
  const allNs = hasFlag(parsed.flags, 'all-namespaces')
  const outputFmt = getFlag(parsed.flags, 'output') ?? ''
  const dryRun = getFlag(parsed.flags, 'dry-run') === 'client'

  if (!verb || verb === 'help') {
    return { tone: 'normal', output: 'kubectl: get, describe, logs, create, run, apply, edit, set, scale, rollout, expose, delete, label, taint, drain, cordon, uncordon, patch, auth, api-resources, exec, config' }
  }

  // config
  if (verb === 'config') {
    const sub = parsed.positionals[0]
    if (sub === 'current-context') return { tone: 'normal', output: cluster.context }
    if (sub === 'get-contexts') {
      const rows = cluster.contexts.map((c) => [c === cluster.context ? '*' : '', c, c, 'admin'])
      return { tone: 'normal', output: padTable(['CURRENT', 'NAME', 'CLUSTER', 'AUTHINFO'], rows) }
    }
    if (sub === 'use-context') {
      const target = parsed.positionals[1]
      if (!target) return { tone: 'err', output: 'error: context name required' }
      cluster.context = target
      if (!cluster.contexts.includes(target)) cluster.contexts.push(target)
      return { tone: 'ok', output: `Switched to context "${target}".` }
    }
    return { tone: 'err', output: `error: unknown config subcommand "${sub ?? ''}"` }
  }

  // api-resources
  if (verb === 'api-resources') {
    const group = getFlag(parsed.flags, 'api-group')
    if (group === 'gateway.networking.k8s.io') {
      return {
        tone: 'normal',
        output: padTable(
          ['NAME', 'SHORTNAMES', 'APIVERSION', 'NAMESPACED', 'KIND'],
          [
            ['gatewayclasses', 'gc', 'gateway.networking.k8s.io/v1', 'false', 'GatewayClass'],
            ['gateways', 'gtw', 'gateway.networking.k8s.io/v1', 'true', 'Gateway'],
            ['httproutes', '', 'gateway.networking.k8s.io/v1', 'true', 'HTTPRoute'],
          ],
        ),
      }
    }
    return {
      tone: 'normal',
      output: padTable(
        ['NAME', 'SHORTNAMES', 'APIVERSION', 'NAMESPACED', 'KIND'],
        [
          ['pods', 'po', 'v1', 'true', 'Pod'],
          ['services', 'svc', 'v1', 'true', 'Service'],
          ['deployments', 'deploy', 'apps/v1', 'true', 'Deployment'],
          ['networkpolicies', 'netpol', 'networking.k8s.io/v1', 'true', 'NetworkPolicy'],
          ['gateways', 'gtw', 'gateway.networking.k8s.io/v1', 'true', 'Gateway'],
          ['httproutes', '', 'gateway.networking.k8s.io/v1', 'true', 'HTTPRoute'],
        ],
      ),
    }
  }

  // get
  if (verb === 'get') {
    const rawKinds = (parsed.positionals[0] ?? '').split(',').filter(Boolean)
    if (rawKinds.length === 0) return { tone: 'err', output: 'error: you must specify the type of resource to get' }
    const targetName = parsed.positionals[1]
    const selector = getFlag(parsed.flags, 'selector')

    if (rawKinds.length === 1 && rawKinds[0]!.includes('/')) {
      const [k, n] = rawKinds[0]!.split('/')
      const obj = findObject(cluster, k!, n!, ns)
      if (!obj) return { tone: 'err', output: `Error from server (NotFound): ${k} "${n}" not found` }
      if (outputFmt === 'yaml') return { tone: 'normal', output: toYaml(obj).trimEnd() }
      if (outputFmt.startsWith('jsonpath=')) return { tone: 'normal', output: evalJsonPath(obj, outputFmt.slice(9)) }
      return { tone: 'normal', output: formatObjectTable(k!, [obj], outputFmt === 'wide', allNs) }
    }

    const blocks: string[] = []
    for (const rk of rawKinds) {
      const objs = targetName
        ? [findObject(cluster, rk, targetName, ns)].filter((x): x is K8sObject => Boolean(x))
        : listObjects(cluster, rk, { namespace: ns, allNamespaces: allNs, selector })
      if (targetName && objs.length === 0) {
        return { tone: 'err', output: `Error from server (NotFound): ${rk} "${targetName}" not found` }
      }
      if (outputFmt === 'yaml') {
        blocks.push(objs.length === 1 ? toYaml(objs[0]).trimEnd() : toYaml({ apiVersion: 'v1', kind: 'List', items: objs }).trimEnd())
      } else if (outputFmt === 'name') {
        blocks.push(objs.map((o) => `${o.kind.toLowerCase()}/${o.metadata.name}`).join('\n'))
      } else if (outputFmt.startsWith('jsonpath=')) {
        const expr = outputFmt.slice(9)
        blocks.push(objs.map((o) => evalJsonPath(o, expr)).join('\n'))
      } else {
        const tbl = formatObjectTable(rk, objs, outputFmt === 'wide', allNs)
        blocks.push(rawKinds.length > 1 ? `# ${canonicalKind(rk)}\n${tbl}` : tbl)
      }
    }
    return { tone: 'normal', output: blocks.join('\n\n') }
  }

  // describe
  if (verb === 'describe') {
    const { kind, name } = splitKindName(parsed.positionals, 0)
    if (!kind || !name) return { tone: 'err', output: 'error: describe requires resource type and name' }
    const obj = findObject(cluster, kind, name, ns)
    if (!obj) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    const lines = [
      `Name:         ${obj.metadata.name}`,
      ...(obj.metadata.namespace ? [`Namespace:    ${obj.metadata.namespace}`] : []),
      `Labels:       ${Object.entries(obj.metadata.labels ?? {}).map(([k, v]) => `${k}=${v}`).join(', ') || '<none>'}`,
    ]
    if (obj.kind === 'Node') {
      const taints = ((obj.spec?.taints as Array<{ key: string; value?: string; effect: string }> | undefined) ?? [])
        .map((t) => `${t.key}${t.value ? `=${t.value}` : ''}:${t.effect}`)
      lines.push(`Taints:       ${taints.join(', ') || '<none>'}`)
      lines.push(`Ready:        ${obj.status?.ready !== false ? 'True (KubeletReady)' : 'Unknown (Kubelet stopped posting node status)'}`)
    } else {
      lines.push(toYaml({ spec: obj.spec, data: obj.data, status: obj.status }).trimEnd())
    }
    return { tone: 'normal', output: lines.join('\n') }
  }

  // logs
  if (verb === 'logs') {
    const selector = getFlag(parsed.flags, 'selector')
    const prev = hasFlag(parsed.flags, 'previous')
    const container = getFlag(parsed.flags, 'container')
    if (selector) {
      const pods = listObjects(cluster, 'Pod', { namespace: ns, selector })
      if (pods.length === 0) return { tone: 'err', output: `No pods found matching selector "${selector}" in namespace "${ns}".` }
      const out = pods.map((p) => {
        const key = `${p.metadata.namespace ?? 'default'}/${p.metadata.name}`
        return cluster.podLogs[key]?.current ?? `[${p.metadata.name}] Ready and serving requests`
      })
      return { tone: 'normal', output: out.join('\n') }
    }
    const podName = (parsed.positionals[0] ?? '').replace(/^pod\//, '')
    const pod = findObject(cluster, 'Pod', podName, ns)
    if (!pod) return { tone: 'err', output: `Error from server (NotFound): pods "${podName}" not found` }
    const key = `${ns}/${podName}${container ? `:${container}` : ''}`
    const fallbackKey = `${ns}/${podName}`
    const entry = cluster.podLogs[key] ?? cluster.podLogs[fallbackKey]
    if (prev) {
      return { tone: 'normal', output: entry?.previous ?? `[${podName}] Previous container exited with code 1` }
    }
    return { tone: 'normal', output: entry?.current ?? `[${podName}] Container running normally` }
  }

  // edit (실제 오브젝트를 YAML로 열어 편집!)
  if (verb === 'edit') {
    const { kind, name } = splitKindName(parsed.positionals, 0)
    if (!kind || !name) return { tone: 'err', output: 'error: edit requires resource type and name' }
    const obj = findObject(cluster, kind, name, ns)
    if (!obj) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    return {
      tone: 'ok',
      output: `에디터에서 ${kind.toLowerCase()}/${name} YAML을 열었습니다. 수정 후 저장하면 클러스터에 즉시 반영됩니다.`,
      openEditor: {
        path: `${kind.toLowerCase()}-${name}.yaml`,
        content: toYaml(obj),
        mode: 'k8s-edit',
        k8sTarget: { kind, name, namespace: obj.metadata.namespace ?? ns },
      },
    }
  }

  // apply -f
  if (verb === 'apply') {
    const fileArg = getFlag(parsed.flags, 'filename')
    if (!fileArg) return { tone: 'err', output: 'error: must specify -f <filename>' }
    const rawYaml = fileArg === '-' ? stdin : cluster.files[resolvePath(cluster.cwd, fileArg)]
    if (rawYaml === undefined) {
      return { tone: 'err', output: `error: the path "${fileArg}" does not exist` }
    }
    return applyYamlToCluster(cluster, rawYaml)
  }

  // delete
  if (verb === 'delete') {
    const fileArg = getFlag(parsed.flags, 'filename')
    if (fileArg) {
      const rawYaml = cluster.files[resolvePath(cluster.cwd, fileArg)]
      if (!rawYaml) return { tone: 'err', output: `error: the path "${fileArg}" does not exist` }
      const docs = parseAllDocuments(rawYaml)
      const msgs: string[] = []
      for (const doc of docs) {
        const obj = doc.toJS() as K8sObject | null
        if (!obj?.kind || !obj.metadata?.name) continue
        deleteObject(cluster, obj.kind, obj.metadata.name, obj.metadata.namespace ?? ns)
        msgs.push(`${obj.kind.toLowerCase()} "${obj.metadata.name}" deleted`)
      }
      return { tone: 'ok', output: msgs.join('\n') || 'deleted' }
    }
    const { kind, name } = splitKindName(parsed.positionals, 0)
    if (!kind || !name) return { tone: 'err', output: 'error: delete requires resource type and name' }
    const ok = deleteObject(cluster, kind, name, ns)
    return ok
      ? { tone: 'ok', output: `${kind.toLowerCase()} "${name}" deleted` }
      : { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
  }

  // run
  if (verb === 'run') {
    const name = parsed.positionals[0]
    const image = getFlag(parsed.flags, 'image') ?? 'nginx'
    if (!name) return { tone: 'err', output: 'error: pod name required' }
    const pod: K8sObject = {
      apiVersion: 'v1',
      kind: 'Pod',
      metadata: { name, namespace: ns, labels: { run: name } },
      spec: {
        containers: [{ name, image, ...(parsed.rest.length ? { command: parsed.rest } : {}) }],
      },
    }
    if (dryRun) {
      return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(pod).trimEnd() : `pod/${name} created (dry run)` }
    }
    upsertObject(cluster, pod)
    return { tone: 'ok', output: `pod/${name} created` }
  }

  // create
  if (verb === 'create') {
    const sub = canonicalKind(parsed.positionals[0] ?? '')
    const name = parsed.positionals[1]
    if (sub === 'Namespace') {
      if (!name) return { tone: 'err', output: 'error: namespace name required' }
      const obj: K8sObject = { apiVersion: 'v1', kind: 'Namespace', metadata: { name } }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `namespace/${name} created (dry run)` }
      ensureNamespace(cluster, name)
      return { tone: 'ok', output: `namespace/${name} created` }
    }
    if (sub === 'Deployment') {
      if (!name) return { tone: 'err', output: 'error: deployment name required' }
      const images = parsed.flags.get('image') ?? ['nginx']
      const replicas = Number(getFlag(parsed.flags, 'replicas') ?? 1)
      const obj: K8sObject = {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: { name, namespace: ns, labels: { app: name } },
        spec: {
          replicas,
          selector: { matchLabels: { app: name } },
          template: {
            metadata: { labels: { app: name } },
            spec: { containers: images.map((img, i) => ({ name: i === 0 ? name : `sidecar-${i}`, image: img })) },
          },
        },
      }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `deployment.apps/${name} created (dry run)` }
      upsertObject(cluster, obj)
      cluster.rollouts[`${ns}/${name}`] = [{ revision: 1, image: images[0]!, cause: `initial ${images[0]}` }]
      return { tone: 'ok', output: `deployment.apps/${name} created` }
    }
    if (sub === 'ConfigMap') {
      if (!name) return { tone: 'err', output: 'error: configmap name required' }
      const data: Record<string, string> = {}
      for (const lit of parsed.flags.get('from-literal') ?? []) {
        const eq = lit.indexOf('=')
        if (eq > 0) data[lit.slice(0, eq)] = lit.slice(eq + 1)
      }
      const obj: K8sObject = { apiVersion: 'v1', kind: 'ConfigMap', metadata: { name, namespace: ns }, data }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `configmap/${name} created (dry run)` }
      upsertObject(cluster, obj)
      // ConfigMap이 없어서 CreateContainerConfigError 상태였던 파드 자동 정상화!
      for (const p of listObjects(cluster, 'Pod', { namespace: ns })) {
        if (p.status?.phase === 'CreateContainerConfigError') {
          p.status = { ...p.status, phase: 'Running', ready: '1/1' }
        }
      }
      return { tone: 'ok', output: `configmap/${name} created` }
    }
    if (sub === 'Secret') {
      const secretType = parsed.positionals[1] ?? 'generic'
      const secretName = parsed.positionals[2]
      if (!secretName) return { tone: 'err', output: 'error: secret name required (예: create secret generic <name>)' }
      const data: Record<string, string> = {}
      for (const lit of parsed.flags.get('from-literal') ?? []) {
        const eq = lit.indexOf('=')
        if (eq > 0) data[lit.slice(0, eq)] = lit.slice(eq + 1)
      }
      const obj: K8sObject = {
        apiVersion: 'v1',
        kind: 'Secret',
        type: secretType === 'generic' ? 'Opaque' : secretType,
        metadata: { name: secretName, namespace: ns },
        data,
      }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `secret/${secretName} created (dry run)` }
      upsertObject(cluster, obj)
      return { tone: 'ok', output: `secret/${secretName} created` }
    }
    if (sub === 'Role' || sub === 'ClusterRole') {
      if (!name) return { tone: 'err', output: `error: ${sub.toLowerCase()} name required` }
      const verbs = (parsed.flags.get('verb') ?? []).flatMap((v) => v.split(',')).filter(Boolean)
      const resources = (parsed.flags.get('resource') ?? []).flatMap((r) => r.split(',')).filter(Boolean)
      const obj: K8sObject = {
        apiVersion: 'rbac.authorization.k8s.io/v1',
        kind: sub,
        metadata: sub === 'Role' ? { name, namespace: ns } : { name },
        rules: [{ apiGroups: [''], resources, verbs }],
      }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `${sub.toLowerCase()}/${name} created (dry run)` }
      upsertObject(cluster, obj)
      return { tone: 'ok', output: `${sub.toLowerCase()}.rbac.authorization.k8s.io/${name} created` }
    }
    if (sub === 'RoleBinding' || sub === 'ClusterRoleBinding') {
      if (!name) return { tone: 'err', output: `error: ${sub.toLowerCase()} name required` }
      const clusterRole = getFlag(parsed.flags, 'clusterrole')
      const role = getFlag(parsed.flags, 'role')
      const subjects: Array<Record<string, unknown>> = []
      for (const sa of parsed.flags.get('serviceaccount') ?? []) {
        const [saNs, saName] = sa.includes(':') ? sa.split(':') : [ns, sa]
        subjects.push({ kind: 'ServiceAccount', name: saName, namespace: saNs })
      }
      for (const u of parsed.flags.get('user') ?? []) subjects.push({ kind: 'User', name: u })
      const obj: K8sObject = {
        apiVersion: 'rbac.authorization.k8s.io/v1',
        kind: sub,
        metadata: sub === 'RoleBinding' ? { name, namespace: ns } : { name },
        roleRef: {
          apiGroup: 'rbac.authorization.k8s.io',
          kind: clusterRole ? 'ClusterRole' : 'Role',
          name: clusterRole ?? role ?? '',
        },
        subjects,
      }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `${sub.toLowerCase()}/${name} created (dry run)` }
      upsertObject(cluster, obj)
      return { tone: 'ok', output: `${sub.toLowerCase()}.rbac.authorization.k8s.io/${name} created` }
    }
    if (sub === 'ServiceAccount') {
      if (!name) return { tone: 'err', output: 'error: serviceaccount name required' }
      const obj: K8sObject = { apiVersion: 'v1', kind: 'ServiceAccount', metadata: { name, namespace: ns } }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `serviceaccount/${name} created (dry run)` }
      upsertObject(cluster, obj)
      return { tone: 'ok', output: `serviceaccount/${name} created` }
    }
    if (sub === 'Ingress') {
      if (!name) return { tone: 'err', output: 'error: ingress name required' }
      const cls = getFlag(parsed.flags, 'class') ?? 'nginx'
      const rules = (parsed.flags.get('rule') ?? []).map((r) => {
        const [hostPath, svcPort] = r.split('=')
        const slash = (hostPath ?? '').indexOf('/')
        const host = slash >= 0 ? hostPath!.slice(0, slash) : hostPath
        const path = slash >= 0 ? hostPath!.slice(slash) : '/'
        const [svcName, portStr] = (svcPort ?? 'web:80').split(':')
        return {
          host,
          http: {
            paths: [{ path, pathType: 'Prefix', backend: { service: { name: svcName, port: { number: Number(portStr ?? 80) } } } }],
          },
        }
      })
      const obj: K8sObject = {
        apiVersion: 'networking.k8s.io/v1',
        kind: 'Ingress',
        metadata: { name, namespace: ns },
        spec: { ingressClassName: cls, rules },
      }
      if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(obj).trimEnd() : `ingress.networking.k8s.io/${name} created (dry run)` }
      upsertObject(cluster, obj)
      return { tone: 'ok', output: `ingress.networking.k8s.io/${name} created` }
    }
    return { tone: 'err', output: `error: unsupported create resource "${parsed.positionals[0] ?? ''}"` }
  }

  // expose
  if (verb === 'expose') {
    const { kind, name } = splitKindName(parsed.positionals, 0)
    if (!name) return { tone: 'err', output: 'error: expose requires resource and name' }
    const target = findObject(cluster, kind, name, ns)
    if (!target) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    const svcName = getFlag(parsed.flags, 'name') ?? name
    const port = Number(getFlag(parsed.flags, 'port') ?? 80)
    const targetPort = Number(getFlag(parsed.flags, 'target-port') ?? port)
    const type = getFlag(parsed.flags, 'type') ?? 'ClusterIP'
    const svc: K8sObject = {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: { name: svcName, namespace: ns },
      spec: {
        type,
        selector: target.metadata.labels ?? { app: name },
        ports: [{ port, targetPort, protocol: 'TCP', ...(type === 'NodePort' ? { nodePort: 30080 } : {}) }],
      },
    }
    if (dryRun) return { tone: 'normal', output: outputFmt === 'yaml' ? toYaml(svc).trimEnd() : `service/${svcName} exposed (dry run)` }
    upsertObject(cluster, svc)
    return { tone: 'ok', output: `service/${svcName} exposed` }
  }

  // set image
  if (verb === 'set' && parsed.positionals[0] === 'image') {
    const { kind, name, extra } = splitKindName(parsed.positionals, 1)
    if (!name) return { tone: 'err', output: 'error: set image requires deployment and container=image' }
    const dep = findObject(cluster, kind, name, ns)
    if (!dep) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    const containers = (((dep.spec?.template as Record<string, unknown> | undefined)?.spec as Record<string, unknown> | undefined)?.containers as Array<{ name: string; image: string }> | undefined) ?? []
    let changed = false
    for (const pair of extra) {
      const eq = pair.indexOf('=')
      if (eq <= 0) continue
      const cName = pair.slice(0, eq)
      const img = pair.slice(eq + 1)
      const hit = containers.find((c) => c.name === cName)
      if (!hit) return { tone: 'err', output: `error: unable to find container named "${cName}"` }
      hit.image = img
      changed = true
      const rKey = `${ns}/${name}`
      const hist = cluster.rollouts[rKey] ?? []
      hist.push({ revision: (hist.at(-1)?.revision ?? 0) + 1, image: img, cause: `set image ${cName}=${img}` })
      cluster.rollouts[rKey] = hist
    }
    return changed
      ? { tone: 'ok', output: `deployment.apps/${name} image updated` }
      : { tone: 'err', output: 'error: expected container=image argument' }
  }

  // scale
  if (verb === 'scale') {
    const { kind, name } = splitKindName(parsed.positionals, 0)
    const replicas = Number(getFlag(parsed.flags, 'replicas'))
    if (!name || Number.isNaN(replicas)) return { tone: 'err', output: 'error: scale requires resource and --replicas=N' }
    const dep = findObject(cluster, kind, name, ns)
    if (!dep) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    dep.spec = { ...dep.spec, replicas }
    dep.status = { ...dep.status, replicas, readyReplicas: replicas, availableReplicas: replicas }
    return { tone: 'ok', output: `deployment.apps/${name} scaled` }
  }

  // rollout
  if (verb === 'rollout') {
    const sub = parsed.positionals[0]
    const { kind, name } = splitKindName(parsed.positionals, 1)
    if (!name) return { tone: 'err', output: 'error: rollout requires deployment name' }
    const dep = findObject(cluster, kind, name, ns)
    if (!dep) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    const rKey = `${ns}/${name}`
    const hist = cluster.rollouts[rKey] ?? [{ revision: 1, image: 'nginx:1.26', cause: 'initial' }]
    if (sub === 'history') {
      return {
        tone: 'normal',
        output: `deployment.apps/${name}\n${padTable(['REVISION', 'CHANGE-CAUSE'], hist.map((r) => [String(r.revision), r.cause]))}`,
      }
    }
    if (sub === 'status') {
      return { tone: 'ok', output: `deployment "${name}" successfully rolled out` }
    }
    if (sub === 'undo') {
      const toRev = getFlag(parsed.flags, 'to-revision')
      const targetRev = toRev ? hist.find((r) => r.revision === Number(toRev)) : hist[hist.length - 2]
      if (!targetRev) return { tone: 'err', output: `error: unable to find revision ${toRev ?? ''}` }
      const containers = (((dep.spec?.template as Record<string, unknown> | undefined)?.spec as Record<string, unknown> | undefined)?.containers as Array<{ name: string; image: string }> | undefined) ?? []
      if (containers[0]) containers[0].image = targetRev.image
      dep.status = { ...dep.status, readyReplicas: dep.spec?.replicas ?? 2, availableReplicas: dep.spec?.replicas ?? 2 }
      hist.push({ revision: (hist.at(-1)?.revision ?? 0) + 1, image: targetRev.image, cause: `rollback to revision ${targetRev.revision} (${targetRev.image})` })
      cluster.rollouts[rKey] = hist
      for (const p of listObjects(cluster, 'Pod', { namespace: ns })) {
        if (p.metadata.labels?.app === name) p.status = { ...p.status, phase: 'Running', ready: '1/1' }
      }
      return { tone: 'ok', output: `deployment.apps/${name} rolled back` }
    }
    return { tone: 'err', output: `error: unknown rollout subcommand "${sub ?? ''}"` }
  }

  // label
  if (verb === 'label') {
    const { kind, name, extra } = splitKindName(parsed.positionals, 0)
    if (!name) return { tone: 'err', output: 'error: label requires resource and key=value' }
    const obj = findObject(cluster, kind, name, ns)
    if (!obj) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    obj.metadata.labels = { ...(obj.metadata.labels ?? {}) }
    for (const pair of extra) {
      if (pair.endsWith('-')) delete obj.metadata.labels[pair.slice(0, -1)]
      else {
        const eq = pair.indexOf('=')
        if (eq > 0) obj.metadata.labels[pair.slice(0, eq)] = pair.slice(eq + 1)
      }
    }
    // nodeSelector에 맞는 노드가 생겼으면 Pending 파드를 Running으로 전환!
    if (kind === 'Node') {
      for (const p of cluster.objects.filter((o) => o.kind === 'Pod' && o.status?.phase === 'Pending')) {
        const sel = p.spec?.nodeSelector as Record<string, string> | undefined
        if (sel && Object.entries(sel).every(([k, v]) => obj.metadata.labels?.[k] === v)) {
          p.status = { ...p.status, phase: 'Running', ready: '1/1', nodeName: obj.metadata.name }
        }
      }
    }
    return { tone: 'ok', output: `${kind.toLowerCase()}/${name} labeled` }
  }

  // taint
  if (verb === 'taint') {
    const { kind, name, extra } = splitKindName(parsed.positionals, 0)
    if (kind !== 'Node' || !name) return { tone: 'err', output: 'error: taint requires nodes <name> key=val:Effect[-]' }
    const node = findObject(cluster, 'Node', name)
    if (!node) return { tone: 'err', output: `Error from server (NotFound): nodes "${name}" not found` }
    const taints = [...((node.spec?.taints as Array<{ key: string; value?: string; effect: string }> | undefined) ?? [])]
    for (const expr of extra) {
      if (expr.endsWith('-')) {
        const raw = expr.slice(0, -1)
        const [kv, eff] = raw.split(':')
        const [k] = (kv ?? '').split('=')
        const filtered = taints.filter((t) => !(t.key === k && (!eff || t.effect === eff)))
        taints.length = 0
        taints.push(...filtered)
      } else {
        const [kv, eff] = expr.split(':')
        const [k, v] = (kv ?? '').split('=')
        if (k && eff) taints.push({ key: k, ...(v ? { value: v } : {}), effect: eff })
      }
    }
    node.spec = { ...node.spec, taints }
    return { tone: 'ok', output: `node/${name} untainted/tainted` }
  }

  // cordon / uncordon / drain
  if (verb === 'cordon' || verb === 'uncordon' || verb === 'drain') {
    const name = (parsed.positionals[0] ?? '').replace(/^node\//, '')
    const node = findObject(cluster, 'Node', name)
    if (!node) return { tone: 'err', output: `Error from server (NotFound): nodes "${name}" not found` }
    if (verb === 'drain' && !hasFlag(parsed.flags, 'ignore-daemonsets')) {
      return { tone: 'err', output: `error: cannot delete DaemonSet-managed Pods (use --ignore-daemonsets)` }
    }
    node.spec = { ...node.spec, unschedulable: verb !== 'uncordon' }
    if (verb === 'drain') {
      node.metadata.annotations = { ...(node.metadata.annotations ?? {}), 'cka.nody.dev/drained': 'true' }
      return { tone: 'ok', output: `node/${name} cordoned\nevicting pods on ${name}...\nnode/${name} drained` }
    }
    return { tone: 'ok', output: `node/${name} ${verb === 'cordon' ? 'cordoned' : 'uncordoned'}` }
  }

  // patch
  if (verb === 'patch') {
    const { kind, name } = splitKindName(parsed.positionals, 0)
    const patchStr = getFlag(parsed.flags, 'patch')
    if (!name || !patchStr) return { tone: 'err', output: 'error: patch requires resource, name, and -p <json>' }
    const obj = findObject(cluster, kind, name, ns)
    if (!obj) return { tone: 'err', output: `Error from server (NotFound): ${kind.toLowerCase()} "${name}" not found` }
    try {
      const parsedPatch = JSON.parse(patchStr) as Record<string, unknown>
      const merged = deepMerge(obj as unknown as Record<string, unknown>, parsedPatch) as unknown as K8sObject
      upsertObject(cluster, merged)
      return { tone: 'ok', output: `${kind.toLowerCase()}/${name} patched` }
    } catch {
      return { tone: 'err', output: 'error: invalid JSON in -p flag' }
    }
  }

  // auth can-i
  if (verb === 'auth' && parsed.positionals[0] === 'can-i') {
    const v = parsed.positionals[1] ?? ''
    const r = parsed.positionals[2] ?? ''
    const asUser = getFlag(parsed.flags, 'as')
    const ok = canPerformRbac(cluster, v, r, ns, asUser)
    return { tone: ok ? 'ok' : 'normal', output: ok ? 'yes' : 'no' }
  }

  // exec (NetworkPolicy / ConfigMap / Secret 검증!)
  if (verb === 'exec') {
    const podName = (parsed.positionals[0] ?? '').replace(/^pod\//, '')
    const pod = findObject(cluster, 'Pod', podName, ns)
    if (!pod) return { tone: 'err', output: `Error from server (NotFound): pods "${podName}" not found` }
    const inner = parsed.rest.join(' ')
    const curlMatch = inner.match(/curl\s+.*?([a-z0-9.-]+)(?::(\d+))?/i)
    if (curlMatch) {
      const host = curlMatch[1]!.replace(/^https?:\/\//, '').split('/')[0]!
      const port = Number(curlMatch[2] ?? 80)
      const [svcName, targetNs = ns] = host.split('.')
      const targetPod =
        listObjects(cluster, 'Pod', { namespace: targetNs }).find((p) => p.metadata.name === svcName || p.metadata.labels?.app === svcName) ??
        findObject(cluster, 'Pod', svcName!, targetNs)
      if (!targetPod) return { tone: 'err', output: `curl: (6) Could not resolve host: ${host}` }
      const net = checkNetworkPolicyAllow(cluster, pod, targetPod, port)
      return net.allowed
        ? { tone: 'ok', output: `HTTP/1.1 200 OK (${net.reason})` }
        : { tone: 'err', output: `curl: (28) Connection timed out (${net.reason})` }
    }
    return { tone: 'normal', output: `[exec ${podName}] ${inner || 'ok'}` }
  }

  return { tone: 'warn', output: `kubectl: "${verb}" 명령은 이 가상 클러스터에서 기본 실행만 지원합니다. (help 입력)` }
}

/** YAML 문서를 파싱해 실제 클러스터에 적용하고 결과 메시지를 반환한다. */
export function applyYamlToCluster(cluster: K8sCluster, rawYaml: string, defaultNs = 'default'): ShellRunResult {
  const docs = parseAllDocuments(rawYaml)
  const msgs: string[] = []
  for (const doc of docs) {
    if (doc.errors.length > 0) {
      return { tone: 'err', output: `error: YAML 문법 오류: ${doc.errors[0]!.message}` }
    }
    const obj = doc.toJS() as K8sObject | null
    if (!obj || typeof obj !== 'object') continue
    if (!obj.apiVersion || !obj.kind || !obj.metadata?.name) {
      return { tone: 'err', output: 'error: apiVersion, kind, metadata.name 필드가 모두 필요합니다.' }
    }
    if (!isClusterScoped(obj.kind) && !obj.metadata.namespace) {
      obj.metadata.namespace = defaultNs
    }
    const action = upsertObject(cluster, obj)
    msgs.push(`${obj.kind.toLowerCase()}/${obj.metadata.name} ${action}`)
  }
  return msgs.length > 0
    ? { tone: 'ok', output: msgs.join('\n') }
    : { tone: 'warn', output: '적용할 리소스가 없습니다.' }
}

// ---------- 시스템 관리 도구 (kubeadm / etcdctl / systemctl / crictl / helm) ----------

function runSystemTool(cluster: K8sCluster, tool: string, args: string[]): ShellRunResult {
  if (tool === 'kubeadm') {
    if (args[0] === 'upgrade' && args[1] === 'plan') {
      return {
        tone: 'normal',
        output: `Components that must be upgraded manually:\n  kubelet   ${cluster.clusterVersion} -> v1.38.0\n\nYou can now apply the upgrade by executing:\n  kubeadm upgrade apply v1.38.0`,
      }
    }
    if (args[0] === 'upgrade' && args[1] === 'apply') {
      const ver = args[2] ?? 'v1.38.0'
      cluster.clusterVersion = ver
      const cp = findObject(cluster, 'Node', 'controlplane')
      if (cp) cp.status = { ...cp.status, version: ver }
      return { tone: 'ok', output: `[upgrade/successful] SUCCESS! Your cluster was upgraded to "${ver}". Enjoy!` }
    }
    if (args[0] === 'upgrade' && args[1] === 'node') {
      const w1 = findObject(cluster, 'Node', 'worker-1')
      if (w1) w1.status = { ...w1.status, version: 'v1.38.0' }
      return { tone: 'ok', output: '[upgrade] The configuration for this node was successfully updated!' }
    }
    if (args[0] === 'token' && args[1] === 'list') {
      return { tone: 'normal', output: `TOKEN                     TTL   EXPIRES\n${cluster.kubeadmTokens.map((t) => `${t}   23h   2026-12-31T22:00:00Z`).join('\n')}` }
    }
    if (args[0] === 'token' && args[1] === 'create') {
      const tok = 'k9p2m1.9876543210fedcba'
      cluster.kubeadmTokens.push(tok)
      if (args.includes('--print-join-command')) {
        return { tone: 'ok', output: `kubeadm join 10.0.0.10:6443 --token ${tok} --discovery-token-ca-cert-hash sha256:4a9b1c2d3e4f5a6b7c8d9e0f1a2b3c4d` }
      }
      return { tone: 'ok', output: tok }
    }
    if (args[0] === 'certs' && args[1] === 'check-expiration') {
      return {
        tone: 'normal',
        output: padTable(
          ['CERTIFICATE', 'EXPIRES', 'RESIDUAL TIME', 'CA'],
          [
            ['apiserver', 'Dec 30, 2027 10:00 UTC', '364d', 'ca'],
            ['apiserver-etcd-client', 'Dec 30, 2027 10:00 UTC', '364d', 'etcd-ca'],
            ['etcd-server', 'Dec 30, 2027 10:00 UTC', '364d', 'etcd-ca'],
          ],
        ),
      }
    }
    return { tone: 'warn', output: `kubeadm: ${args.join(' ')} 실행됨` }
  }

  if (tool === 'etcdctl' || tool === 'etcdutl') {
    const parsed = parseCliArgs(args)
    if (parsed.positionals[0] === 'snapshot' && parsed.positionals[1] === 'save') {
      const dest = parsed.positionals[2]
      const cacert = getFlag(parsed.flags, 'cacert')
      const cert = getFlag(parsed.flags, 'cert')
      const key = getFlag(parsed.flags, 'key')
      if (!dest) return { tone: 'err', output: 'Error: snapshot destination path required' }
      if (!cacert || !cert || !key) return { tone: 'err', output: 'Error: TLS 인증서(--cacert, --cert, --key)가 필요합니다.' }
      const full = resolvePath(cluster.cwd, dest)
      cluster.files[full] = `ETCD-SNAPSHOT-V3|hash=9f8e7d6c|rev=1428|keys=612|endpoints=${getFlag(parsed.flags, 'endpoints') ?? 'https://127.0.0.1:2379'}`
      return { tone: 'ok', output: `Snapshot saved at ${full}` }
    }
    if (parsed.positionals[0] === 'snapshot' && parsed.positionals[1] === 'status') {
      const src = resolvePath(cluster.cwd, parsed.positionals[2] ?? '')
      if (!cluster.files[src]) return { tone: 'err', output: `Error: snapshot file "${src}" not found` }
      return {
        tone: 'normal',
        output: '+----------+----------+------------+------------+\n|   HASH   | REVISION | TOTAL KEYS | TOTAL SIZE |\n+----------+----------+------------+------------+\n| 9f8e7d6c |     1428 |        612 |     4.2 MB |\n+----------+----------+------------+------------+',
      }
    }
    if (parsed.positionals[0] === 'snapshot' && parsed.positionals[1] === 'restore') {
      if (tool === 'etcdctl') return { tone: 'warn', output: 'Deprecated: v3.5+ 에서는 etcdutl snapshot restore 를 사용하세요.' }
      const src = resolvePath(cluster.cwd, parsed.positionals[2] ?? '')
      const dataDir = getFlag(parsed.flags, 'data-dir')
      if (!cluster.files[src]) return { tone: 'err', output: `Error: snapshot file "${src}" not found` }
      if (!dataDir) return { tone: 'err', output: 'Error: --data-dir 플래그가 필요합니다.' }
      const fullDir = resolvePath(cluster.cwd, dataDir)
      cluster.files[`${fullDir}/member/snap/db`] = cluster.files[src]!
      return { tone: 'ok', output: `Restored snapshot ${src} to ${fullDir}` }
    }
    return { tone: 'warn', output: `${tool}: 지원 명령은 snapshot save / status / restore 입니다.` }
  }

  if (tool === 'systemctl') {
    const parsed = parseCliArgs(args)
    const action = parsed.positionals[0]
    const unitName = (parsed.positionals[1] ?? '').replace(/\.service$/, '')
    if (action === 'daemon-reload') return { tone: 'ok', output: 'systemd daemon reloaded.' }
    const unit = cluster.systemd[unitName]
    if (!unit) return { tone: 'err', output: `Unit ${unitName}.service could not be found.` }
    if (action === 'status') {
      return {
        tone: unit.active ? 'ok' : 'err',
        output: `● ${unitName}.service\n   Loaded: loaded (${unit.enabled ? 'enabled' : 'disabled'})\n   Active: ${unit.active ? 'active (running)' : 'inactive (dead)'}`,
      }
    }
    if (action === 'start' || action === 'restart' || action === 'enable') {
      if (action === 'enable') unit.enabled = true
      if (action === 'start' || action === 'restart' || hasFlag(parsed.flags, 'now')) unit.active = true
      if (unitName === 'kubelet' && unit.active) {
        for (const n of listObjects(cluster, 'Node')) {
          if (n.status?.ready === false) n.status = { ...n.status, ready: true }
        }
      }
      return { tone: 'ok', output: `${unitName}.service ${action}${hasFlag(parsed.flags, 'now') ? ' --now' : ''} completed.` }
    }
    if (action === 'stop') {
      unit.active = false
      return { tone: 'warn', output: `${unitName}.service stopped.` }
    }
    return { tone: 'err', output: `Unknown systemctl operation "${action ?? ''}"` }
  }

  if (tool === 'journalctl') {
    const parsed = parseCliArgs(args, { u: 'unit' })
    const unitName = (getFlag(parsed.flags, 'unit') ?? 'kubelet').replace(/\.service$/, '')
    const unit = cluster.systemd[unitName]
    return { tone: 'normal', output: (unit?.logs ?? ['No journal entries found.']).join('\n') }
  }

  if (tool === 'crictl') {
    if (args[0] === 'ps') {
      const showAll = args.includes('-a') || args.includes('--all')
      const rows = [
        ['9c2f1a8e4b10', 'kube-apiserver', 'Running', 'kube-apiserver-controlplane'],
        ['4d8e2c7a1f33', 'etcd', 'Running', 'etcd-controlplane'],
        ...(showAll ? [['7b1e9a4c2d05', 'kube-scheduler', 'Exited (1)', 'kube-scheduler-controlplane']] : []),
      ]
      return { tone: 'normal', output: padTable(['CONTAINER', 'NAME', 'STATE', 'POD'], rows) }
    }
    return { tone: 'normal', output: 'crictl: ps [-a], logs, inspect' }
  }

  if (tool === 'helm') {
    const parsed = parseCliArgs(args, { n: 'namespace', f: 'values', i: 'install' })
    const sub = parsed.positionals[0]
    const ns = getFlag(parsed.flags, 'namespace') ?? 'default'
    if (sub === 'repo') {
      if (parsed.positionals[1] === 'add' && parsed.positionals[2] && parsed.positionals[3]) {
        cluster.helmRepos[parsed.positionals[2]] = parsed.positionals[3]
        return { tone: 'ok', output: `"${parsed.positionals[2]}" has been added to your repositories` }
      }
      return { tone: 'ok', output: 'Update Complete. ⎈Happy Helming!⎈' }
    }
    if (sub === 'upgrade' || sub === 'install') {
      const name = parsed.positionals[1]
      const chart = parsed.positionals[2] ?? ''
      const version = getFlag(parsed.flags, 'version') ?? 'latest'
      if (!name || !chart) return { tone: 'err', output: 'Error: release name and chart required' }
      const existing = cluster.helmReleases.find((r) => r.name === name && r.namespace === ns)
      if (existing) {
        existing.chart = chart
        existing.version = version
        existing.status = 'deployed'
      } else {
        cluster.helmReleases.push({ name, namespace: ns, chart, version, status: 'deployed' })
      }
      return { tone: 'ok', output: `Release "${name}" has been upgraded/installed in namespace "${ns}".` }
    }
    if (sub === 'list' || sub === 'ls') {
      const list = hasFlag(parsed.flags, 'A') ? cluster.helmReleases : cluster.helmReleases.filter((r) => r.namespace === ns)
      return {
        tone: 'normal',
        output: padTable(['NAME', 'NAMESPACE', 'STATUS', 'CHART', 'VERSION'], list.map((r) => [r.name, r.namespace, r.status, r.chart, r.version])),
      }
    }
    if (sub === 'template') {
      const rel = parsed.positionals[1] ?? 'release'
      return { tone: 'normal', output: `---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: ${rel}\n` }
    }
    return { tone: 'warn', output: `helm: "${sub ?? ''}" 실행됨` }
  }

  return { tone: 'err', output: `${tool}: command not found` }
}

// ---------- Linux 파일시스템 기본 명령 ----------

function runUnixBuiltin(cluster: K8sCluster, cmd: string, args: string[], stdin: string): ShellRunResult | null {
  if (cmd === 'clear') return { tone: 'normal', output: '', clear: true }
  if (cmd === 'pwd') return { tone: 'normal', output: cluster.cwd }
  if (cmd === 'whoami') return { tone: 'normal', output: 'candidate' }
  if (cmd === 'hostname') return { tone: 'normal', output: cluster.context }
  if (cmd === 'cd') {
    const target = resolvePath(cluster.cwd, args[0] ?? '~')
    if (!dirExists(cluster.files, target)) return { tone: 'err', output: `cd: ${args[0]}: No such file or directory` }
    cluster.cwd = target
    return { tone: 'normal', output: '' }
  }
  if (cmd === 'ls') {
    const parsed = parseCliArgs(args)
    const long = hasFlag(parsed.flags, 'l') || args.some((a) => a.startsWith('-') && a.includes('l'))
    const target = resolvePath(cluster.cwd, parsed.positionals[0] ?? '.')
    if (cluster.files[target] !== undefined) return { tone: 'normal', output: parsed.positionals[0] ?? target }
    const entries = listDir(cluster.files, target)
    if (entries.length === 0 && !dirExists(cluster.files, target)) {
      return { tone: 'err', output: `ls: cannot access '${parsed.positionals[0]}': No such file or directory` }
    }
    if (long) {
      return {
        tone: 'normal',
        output: entries.map((e) => `${e.isDir ? 'drwxr-xr-x' : '-rw-r--r--'}  1 candidate  ${String(e.size).padStart(6)}  ${e.name}${e.isDir ? '/' : ''}`).join('\n'),
      }
    }
    return { tone: 'normal', output: entries.map((e) => (e.isDir ? `${e.name}/` : e.name)).join('  ') }
  }
  if (cmd === 'cat') {
    if (args.length === 0) return { tone: 'normal', output: stdin }
    const out: string[] = []
    for (const a of args) {
      const p = resolvePath(cluster.cwd, a)
      if (cluster.files[p] === undefined) return { tone: 'err', output: `cat: ${a}: No such file or directory` }
      out.push(cluster.files[p]!)
    }
    return { tone: 'normal', output: out.join('\n').trimEnd() }
  }
  if (cmd === 'head' || cmd === 'tail') {
    const parsed = parseCliArgs(args, { n: 'lines' })
    const count = Number(getFlag(parsed.flags, 'lines') ?? 10)
    const text = parsed.positionals[0]
      ? cluster.files[resolvePath(cluster.cwd, parsed.positionals[0])] ?? ''
      : stdin
    const lines = text.split('\n')
    return { tone: 'normal', output: (cmd === 'head' ? lines.slice(0, count) : lines.slice(-count)).join('\n') }
  }
  if (cmd === 'grep') {
    const parsed = parseCliArgs(args)
    const ignoreCase = hasFlag(parsed.flags, 'i')
    const showNum = hasFlag(parsed.flags, 'n')
    const invert = hasFlag(parsed.flags, 'v')
    const pat = parsed.positionals[0] ?? ''
    const file = parsed.positionals[1]
    const text = file ? cluster.files[resolvePath(cluster.cwd, file)] : stdin
    if (text === undefined) return { tone: 'err', output: `grep: ${file}: No such file or directory` }
    const re = new RegExp(pat, ignoreCase ? 'i' : '')
    const matched = text
      .split('\n')
      .map((line, i) => ({ line, num: i + 1 }))
      .filter(({ line }) => (invert ? !re.test(line) : re.test(line)))
      .map(({ line, num }) => (showNum ? `${num}:${line}` : line))
    return { tone: 'normal', output: matched.join('\n') }
  }
  if (cmd === 'wc') {
    const text = args.find((a) => !a.startsWith('-'))
      ? cluster.files[resolvePath(cluster.cwd, args.find((a) => !a.startsWith('-'))!)] ?? ''
      : stdin
    const lines = text ? text.split('\n').length : 0
    return { tone: 'normal', output: String(lines) }
  }
  if (cmd === 'echo') return { tone: 'normal', output: args.join(' ') }
  if (cmd === 'mkdir') {
    const p = resolvePath(cluster.cwd, args.find((a) => !a.startsWith('-')) ?? '')
    if (p !== '/') cluster.files[`${p}/.keep`] = ''
    return { tone: 'normal', output: '' }
  }
  if (cmd === 'touch') {
    const p = resolvePath(cluster.cwd, args[0] ?? '')
    if (p && cluster.files[p] === undefined) cluster.files[p] = ''
    return { tone: 'normal', output: '' }
  }
  if (cmd === 'cp' || cmd === 'mv') {
    const src = resolvePath(cluster.cwd, args[0] ?? '')
    const dst = resolvePath(cluster.cwd, args[1] ?? '')
    if (cluster.files[src] === undefined) return { tone: 'err', output: `${cmd}: cannot stat '${args[0]}': No such file or directory` }
    cluster.files[dst] = cluster.files[src]!
    if (cmd === 'mv') delete cluster.files[src]
    return { tone: 'normal', output: '' }
  }
  if (cmd === 'rm') {
    const target = resolvePath(cluster.cwd, args.find((a) => !a.startsWith('-')) ?? '')
    delete cluster.files[target]
    return { tone: 'normal', output: '' }
  }
  if (cmd === 'base64') {
    const decode = args.includes('-d') || args.includes('--decode')
    try {
      return { tone: 'normal', output: decode ? atob(stdin.trim()) : btoa(stdin.trim()) }
    } catch {
      return { tone: 'normal', output: stdin.trim() }
    }
  }
  if (cmd === 'export') {
    for (const a of args) {
      const eq = a.indexOf('=')
      if (eq > 0) cluster.env[a.slice(0, eq)] = a.slice(eq + 1)
    }
    return { tone: 'ok', output: '' }
  }
  if (cmd === 'env') {
    return { tone: 'normal', output: Object.entries(cluster.env).map(([k, v]) => `${k}=${v}`).join('\n') }
  }
  if (cmd === 'alias') {
    if (args.length === 0) {
      return { tone: 'normal', output: Object.entries(cluster.aliases).map(([k, v]) => `alias ${k}='${v}'`).join('\n') }
    }
    for (const a of args) {
      const eq = a.indexOf('=')
      if (eq > 0) cluster.aliases[a.slice(0, eq)] = a.slice(eq + 1)
    }
    return { tone: 'ok', output: '' }
  }
  if (cmd === 'vi' || cmd === 'vim' || cmd === 'nano') {
    const target = args[0]
    if (!target) return { tone: 'err', output: `${cmd}: 편집할 파일 경로를 지정하세요. (예: vi pod.yaml)` }
    const full = resolvePath(cluster.cwd, target)
    const content = cluster.files[full] ?? ''
    return {
      tone: 'ok',
      output: `${cmd}: ${full} 파일을 에디터에서 열었습니다.`,
      openEditor: { path: full, content, mode: 'file' },
    }
  }
  if (cmd === 'help') {
    return {
      tone: 'normal',
      output: [
        'Nody Pass 인메모리 Kubernetes + 가상 리눅스 셸',
        '- 파일/편집: ls, cd, pwd, cat, grep, head, tail, cp, mv, rm, echo, vi <파일>, 파이프(|), 리다이렉션(>, >>)',
        '- 쿠버네티스: kubectl(별칭 k) get(-o wide/yaml/jsonpath), describe, logs, exec, create, run, expose, apply -f, edit, set image, scale, rollout, label, taint, drain, patch, auth can-i, config',
        '- 시스템: kubeadm, etcdctl, etcdutl, systemctl, journalctl, crictl, helm',
        '- 단축키: Tab 자동완성 · ↑/↓ 히스토리 · Ctrl+L 화면 지우기 · ⌘K/Ctrl+K 공식 스니펫',
      ].join('\n'),
    }
  }
  return null
}

// ---------- 셸 파이프라인 실행기 (;, &&, |, >, >>) ----------

function expandEnvAndAlias(raw: string, cluster: K8sCluster): string {
  return raw.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_, name: string) => cluster.env[name] ?? '')
}

function runSingleCommand(cluster: K8sCluster, rawTokens: string[], stdin: string): ShellRunResult {
  const tokens = rawTokens[0] === 'sudo' ? rawTokens.slice(1) : rawTokens
  let i = 0
  while (i < tokens.length && /^[A-Z_][A-Z0-9_]*=/.test(tokens[i]!)) {
    const eq = tokens[i]!.indexOf('=')
    cluster.env[tokens[i]!.slice(0, eq)] = tokens[i]!.slice(eq + 1)
    i++
  }
  const headRaw = tokens[i]
  if (!headRaw) return { tone: 'normal', output: '' }
  const expandedHead = cluster.aliases[headRaw] ?? headRaw
  const headParts = expandedHead.split(/\s+/)
  const cmd = headParts[0]!
  const args = [...headParts.slice(1), ...tokens.slice(i + 1)]

  const unix = runUnixBuiltin(cluster, cmd, args, stdin)
  if (unix) return unix
  if (cmd === 'kubectl') return runKubectl(cluster, args, stdin)
  if (['kubeadm', 'etcdctl', 'etcdutl', 'systemctl', 'journalctl', 'crictl', 'helm'].includes(cmd)) {
    return runSystemTool(cluster, cmd, args)
  }
  return { tone: 'err', output: `bash: ${cmd}: command not found (help 입력 시 지원 명령 확인)` }
}

/**
 * 전체 셸 한 줄(파이프 `|`, 리다이렉션 `>` / `>>`, 체인 `;` / `&&` 포함)을 실제 클러스터와 VFS에 실행한다.
 */
export function runClusterShell(cluster: K8sCluster, rawLine: string): ShellRunResult {
  const expanded = expandEnvAndAlias(rawLine.trim(), cluster)
  if (!expanded) return { tone: 'normal', output: '' }
  cluster.executedCommands.push(expanded)

  const tokens = tokenize(expanded)
  if (tokens === null) return { tone: 'err', output: 'bash: syntax error: 닫히지 않은 따옴표가 있습니다.' }

  // `;` 와 `&&` 로 문장 분리
  const statements: Array<{ tokens: typeof tokens; op?: string }> = [{ tokens: [] }]
  for (const tok of tokens) {
    if (tok.operator && (tok.text === ';' || tok.text === '&&')) {
      statements.push({ tokens: [], op: tok.text })
    } else {
      statements.at(-1)!.tokens.push(tok)
    }
  }

  const outputs: string[] = []
  let lastTone: ShellRunResult['tone'] = 'normal'
  let openEditor: EditorOpenRequest | undefined

  for (const stmt of statements) {
    if (stmt.op === '&&' && lastTone === 'err') break
    if (stmt.tokens.length === 0) continue

    // 리다이렉션(>, >>) 분리
    let redirectPath: string | undefined
    let append = false
    const pipeSegments: string[][] = [[]]

    for (let i = 0; i < stmt.tokens.length; i++) {
      const tok = stmt.tokens[i]!
      if (tok.operator && tok.text === '|') {
        pipeSegments.push([])
      } else if (tok.operator && (tok.text === '>' || tok.text === '>>')) {
        append = tok.text === '>>'
        redirectPath = stmt.tokens[++i]?.text
      } else {
        pipeSegments.at(-1)!.push(tok.text)
      }
    }

    let stdin = ''
    let segRes: ShellRunResult = { tone: 'normal', output: '' }
    for (const seg of pipeSegments) {
      segRes = runSingleCommand(cluster, seg, stdin)
      if (segRes.clear) return { tone: 'normal', output: '', clear: true }
      if (segRes.openEditor) openEditor = segRes.openEditor
      stdin = segRes.output
      lastTone = segRes.tone
      if (segRes.tone === 'err') break
    }

    if (redirectPath && segRes.tone !== 'err') {
      const full = resolvePath(cluster.cwd, redirectPath)
      const prev = append ? (cluster.files[full] ?? '') : ''
      cluster.files[full] = `${prev}${prev && !prev.endsWith('\n') ? '\n' : ''}${segRes.output}\n`
      outputs.push(`[파일 저장됨] ${full}`)
      lastTone = 'ok'
    } else if (segRes.output) {
      outputs.push(segRes.output)
    }
  }

  return {
    output: outputs.join('\n'),
    tone: lastTone,
    ...(openEditor ? { openEditor } : {}),
  }
}

const KUBECTL_VERBS = [
  'get',
  'describe',
  'logs',
  'apply',
  'create',
  'edit',
  'delete',
  'run',
  'expose',
  'set',
  'scale',
  'rollout',
  'label',
  'taint',
  'cordon',
  'uncordon',
  'drain',
  'patch',
  'auth',
  'exec',
  'config',
  'api-resources',
]

const KUBECTL_KINDS = [
  'pods',
  'deployments',
  'services',
  'nodes',
  'namespaces',
  'configmaps',
  'secrets',
  'roles',
  'rolebindings',
  'clusterroles',
  'clusterrolebindings',
  'serviceaccounts',
  'pv',
  'pvc',
  'storageclasses',
  'networkpolicies',
  'ingress',
  'gateways',
  'httproutes',
]

/** 현재 클러스터의 네임스페이스·리소스·가상 파일시스템(VFS)을 기준으로 실시간 Tab 자동완성을 수행한다. */
export function completeClusterCommand(input: string, cluster: K8sCluster): string | null {
  const trailingSpace = /\s$/.test(input)
  const parts = input.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return null

  const last = trailingSpace ? '' : (parts.at(-1) ?? '')
  const prev = trailingSpace ? parts.at(-1) : parts.at(-2)
  const prefix = trailingSpace ? input : input.slice(0, input.length - last.length)

  const pick = (candidates: string[]): string | null => {
    const match = candidates.find((c) => c.startsWith(last) && c !== last)
    return match ? `${prefix}${match}` : null
  }

  // -n / --namespace 뒤에는 실제 네임스페이스 목록
  if (prev === '-n' || prev === '--namespace') {
    return pick(cluster.namespaces)
  }

  // -f / vi / vim / nano / cat 뒤에는 실제 VFS 파일 경로
  if (prev === '-f' || prev === 'vi' || prev === 'vim' || prev === 'nano' || prev === 'cat' || prev === 'head' || prev === 'tail') {
    const fileCandidates = Object.keys(cluster.files).flatMap((p) => {
      const rel = p.startsWith(`${cluster.cwd}/`) ? p.slice(cluster.cwd.length + 1) : null
      return rel ? [rel, p] : [p]
    })
    return pick(fileCandidates)
  }

  const cmd = parts[0]
  if (cmd === 'k' || cmd === 'kubectl') {
    if (parts.length === 1 && trailingSpace) return `${prefix}get `
    if (parts.length === 2 && !trailingSpace) return pick(KUBECTL_VERBS)
    const verb = parts[1]
    if (verb === 'config' && (parts.length === 2 || (parts.length === 3 && !trailingSpace))) {
      return pick(['use-context', 'current-context', 'get-contexts'])
    }
    if (
      ['get', 'describe', 'edit', 'delete', 'scale', 'label', 'patch'].includes(verb ?? '') &&
      (parts.length === 2 || (parts.length === 3 && !trailingSpace))
    ) {
      return pick(KUBECTL_KINDS)
    }
    // 리소스 이름 자동완성 (현재 네임스페이스 우선)
    const nsIdx = parts.findIndex((p) => p === '-n' || p === '--namespace')
    const targetNs = nsIdx >= 0 ? parts[nsIdx + 1] : undefined
    const names = Array.from(
      new Set(
        cluster.objects
          .filter((o) => !targetNs || o.metadata.namespace === targetNs || !o.metadata.namespace)
          .map((o) => o.metadata.name),
      ),
    )
    const matchedName = pick(names)
    if (matchedName) return matchedName
  }

  return null
}
