import { normalizeResource } from './kubectl.ts'

export interface K8sMetadata {
  name: string
  namespace?: string
  labels?: Record<string, string>
  annotations?: Record<string, string>
  creationTimestamp?: string
}

export interface K8sObject {
  apiVersion: string
  kind: string
  metadata: K8sMetadata
  spec?: Record<string, unknown>
  data?: Record<string, string>
  stringData?: Record<string, string>
  type?: string
  rules?: Array<Record<string, unknown>>
  roleRef?: Record<string, unknown>
  subjects?: Array<Record<string, unknown>>
  provisioner?: string
  reclaimPolicy?: string
  allowVolumeExpansion?: boolean
  volumeBindingMode?: string
  status?: Record<string, unknown>
}

export interface RolloutRevision {
  revision: number
  image: string
  cause: string
}

export interface SystemdUnit {
  active: boolean
  enabled: boolean
  logs: string[]
}

export interface HelmRelease {
  name: string
  namespace: string
  chart: string
  version: string
  status: string
}

export interface K8sCluster {
  context: string
  contexts: string[]
  clusterVersion: string
  cwd: string
  env: Record<string, string>
  aliases: Record<string, string>
  files: Record<string, string>
  namespaces: string[]
  objects: K8sObject[]
  rollouts: Record<string, RolloutRevision[]>
  systemd: Record<string, SystemdUnit>
  podLogs: Record<string, { current: string; previous?: string }>
  helmRepos: Record<string, string>
  helmReleases: HelmRelease[]
  kubeadmTokens: string[]
  executedCommands: string[]
  events: string[]
}

export const CLUSTER_SCOPED_KINDS = new Set([
  'Node',
  'Namespace',
  'PersistentVolume',
  'StorageClass',
  'ClusterRole',
  'ClusterRoleBinding',
  'PriorityClass',
  'IngressClass',
  'GatewayClass',
  'CustomResourceDefinition',
])

const CANONICAL_KIND: Record<string, string> = {
  pod: 'Pod',
  deployment: 'Deployment',
  service: 'Service',
  configmap: 'ConfigMap',
  secret: 'Secret',
  namespace: 'Namespace',
  node: 'Node',
  role: 'Role',
  rolebinding: 'RoleBinding',
  clusterrole: 'ClusterRole',
  clusterrolebinding: 'ClusterRoleBinding',
  serviceaccount: 'ServiceAccount',
  persistentvolume: 'PersistentVolume',
  persistentvolumeclaim: 'PersistentVolumeClaim',
  storageclass: 'StorageClass',
  networkpolicy: 'NetworkPolicy',
  ingress: 'Ingress',
  gateway: 'Gateway',
  httproute: 'HTTPRoute',
  horizontalpodautoscaler: 'HorizontalPodAutoscaler',
  daemonset: 'DaemonSet',
  replicaset: 'ReplicaSet',
  statefulset: 'StatefulSet',
  job: 'Job',
  cronjob: 'CronJob',
  endpoints: 'Endpoints',
}

export function canonicalKind(input: string): string {
  const norm = normalizeResource(input).toLowerCase()
  return CANONICAL_KIND[norm] ?? input
}

export function isClusterScoped(kind: string): boolean {
  return CLUSTER_SCOPED_KINDS.has(canonicalKind(kind))
}

// ---------- 가상 리눅스 파일시스템 (VFS) ----------

export function resolvePath(cwd: string, target: string): string {
  if (!target || target === '~') return '/home/candidate'
  let p = target.startsWith('~/') ? `/home/candidate/${target.slice(2)}` : target
  if (!p.startsWith('/')) p = `${cwd.replace(/\/+$/, '')}/${p}`
  const parts = p.split('/')
  const out: string[] = []
  for (const seg of parts) {
    if (!seg || seg === '.') continue
    if (seg === '..') out.pop()
    else out.push(seg)
  }
  return `/${out.join('/')}`
}

export function listDir(files: Record<string, string>, dirPath: string): Array<{ name: string; isDir: boolean; size: number }> {
  const prefix = dirPath === '/' ? '/' : `${dirPath.replace(/\/+$/, '')}/`
  const entries = new Map<string, { name: string; isDir: boolean; size: number }>()
  for (const [fullPath, content] of Object.entries(files)) {
    if (!fullPath.startsWith(prefix)) continue
    const rest = fullPath.slice(prefix.length)
    if (!rest) continue
    const slash = rest.indexOf('/')
    if (slash < 0) {
      if (rest !== '.keep') entries.set(rest, { name: rest, isDir: false, size: content.length })
    } else {
      const name = rest.slice(0, slash)
      if (!entries.has(name)) entries.set(name, { name, isDir: true, size: 4096 })
    }
  }
  return [...entries.values()].sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1))
}

export function dirExists(files: Record<string, string>, dirPath: string): boolean {
  if (dirPath === '/' || dirPath === '/home/candidate') return true
  const prefix = `${dirPath.replace(/\/+$/, '')}/`
  return Object.keys(files).some((p) => p.startsWith(prefix))
}

// ---------- 클러스터 오브젝트 조회 / 변경 ----------

export function ensureNamespace(cluster: K8sCluster, ns: string): void {
  if (!ns || cluster.namespaces.includes(ns)) return
  cluster.namespaces.push(ns)
  upsertObject(cluster, {
    apiVersion: 'v1',
    kind: 'Namespace',
    metadata: { name: ns, labels: { 'kubernetes.io/metadata.name': ns } },
    status: { phase: 'Active' },
  })
}

export function findObject(cluster: K8sCluster, kind: string, name: string, namespace = 'default'): K8sObject | undefined {
  const k = canonicalKind(kind)
  const scoped = isClusterScoped(k)
  return cluster.objects.find(
    (o) =>
      canonicalKind(o.kind) === k &&
      o.metadata.name === name &&
      (scoped || (o.metadata.namespace ?? 'default') === namespace),
  )
}

export function listObjects(
  cluster: K8sCluster,
  kind: string,
  options: { namespace?: string; allNamespaces?: boolean; selector?: string } = {},
): K8sObject[] {
  const k = canonicalKind(kind)
  const scoped = isClusterScoped(k)
  const ns = options.namespace ?? 'default'
  return cluster.objects.filter((o) => {
    if (canonicalKind(o.kind) !== k) return false
    if (!scoped && !options.allNamespaces && (o.metadata.namespace ?? 'default') !== ns) return false
    if (options.selector && !matchesLabelString(o.metadata.labels, options.selector)) return false
    return true
  })
}

export function upsertObject(cluster: K8sCluster, obj: K8sObject): 'created' | 'configured' {
  const kind = canonicalKind(obj.kind)
  const scoped = isClusterScoped(kind)
  const ns = scoped ? undefined : obj.metadata.namespace ?? 'default'
  if (ns) ensureNamespace(cluster, ns)
  const normalized: K8sObject = {
    ...obj,
    kind,
    metadata: {
      ...obj.metadata,
      ...(scoped ? {} : { namespace: ns }),
      creationTimestamp: obj.metadata.creationTimestamp ?? '2026-12-30T10:00:00Z',
    },
  }
  // Pod가 생성될 때 기본 status 부여
  if (kind === 'Pod' && !normalized.status) {
    normalized.status = { phase: 'Running', ready: '1/1', restarts: 0, podIP: '10.244.1.24', nodeName: 'worker-1' }
  }
  if (kind === 'Deployment' && !normalized.status) {
    const rep = Number(normalized.spec?.replicas ?? 1)
    normalized.status = { replicas: rep, readyReplicas: rep, availableReplicas: rep }
  }
  if (kind === 'PersistentVolumeClaim' && !normalized.status) {
    normalized.status = { phase: 'Bound', capacity: (normalized.spec?.resources as Record<string, Record<string, string>> | undefined)?.requests?.storage ?? '1Gi' }
  }
  const idx = cluster.objects.findIndex(
    (o) =>
      canonicalKind(o.kind) === kind &&
      o.metadata.name === normalized.metadata.name &&
      (scoped || (o.metadata.namespace ?? 'default') === ns),
  )
  if (idx >= 0) {
    cluster.objects[idx] = normalized
    return 'configured'
  }
  cluster.objects.push(normalized)
  return 'created'
}

export function deleteObject(cluster: K8sCluster, kind: string, name: string, namespace = 'default'): boolean {
  const k = canonicalKind(kind)
  const scoped = isClusterScoped(k)
  const idx = cluster.objects.findIndex(
    (o) =>
      canonicalKind(o.kind) === k &&
      o.metadata.name === name &&
      (scoped || (o.metadata.namespace ?? 'default') === namespace),
  )
  if (idx < 0) return false
  cluster.objects.splice(idx, 1)
  return true
}

export function matchesLabelString(labels: Record<string, string> | undefined, selector: string): boolean {
  if (!selector.trim()) return true
  const map = labels ?? {}
  return selector
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .every((clause) => {
      const [k, v] = clause.split('=')
      if (!k) return true
      if (v === undefined) return k in map
      return map[k.trim()] === v.trim()
    })
}

export function matchesSelectorObj(
  labels: Record<string, string> | undefined,
  selector: Record<string, unknown> | undefined,
): boolean {
  if (!selector || Object.keys(selector).length === 0) return true
  const matchLabels = selector.matchLabels as Record<string, string> | undefined
  if (!matchLabels) return true
  const map = labels ?? {}
  return Object.entries(matchLabels).every(([k, v]) => map[k] === v)
}

/** 클러스터 안의 Role/ClusterRole + Binding을 실제로 검사해 RBAC 권한(yes/no)을 판정한다. */
export function canPerformRbac(
  cluster: K8sCluster,
  verb: string,
  resource: string,
  namespace: string,
  asUser?: string,
): boolean {
  if (!asUser) return true // cluster-admin 기본
  const normRes = normalizeResource(resource)
  const saMatch = asUser.match(/^system:serviceaccount:([^:]+):([^:]+)$/)
  const saNs = saMatch?.[1]
  const saName = saMatch?.[2]

  const matchSubject = (subjects?: Array<Record<string, unknown>>) =>
    (subjects ?? []).some((s) => {
      if (saMatch && s.kind === 'ServiceAccount') {
        return s.name === saName && (s.namespace ?? namespace) === saNs
      }
      return s.name === asUser
    })

  const matchRules = (rules?: Array<Record<string, unknown>>) =>
    (rules ?? []).some((r) => {
      const verbs = (r.verbs as string[] | undefined) ?? []
      const resources = ((r.resources as string[] | undefined) ?? []).map((x) => normalizeResource(x))
      const verbOk = verbs.includes('*') || verbs.includes(verb)
      const resOk = resources.includes('*') || resources.includes(normRes)
      return verbOk && resOk
    })

  // RoleBindings in target namespace
  for (const rb of listObjects(cluster, 'RoleBinding', { namespace })) {
    if (!matchSubject(rb.subjects)) continue
    const refKind = String(rb.roleRef?.kind ?? 'Role')
    const refName = String(rb.roleRef?.name ?? '')
    const role =
      refKind === 'ClusterRole'
        ? findObject(cluster, 'ClusterRole', refName)
        : findObject(cluster, 'Role', refName, namespace)
    if (role && matchRules(role.rules)) return true
  }

  // ClusterRoleBindings
  for (const crb of listObjects(cluster, 'ClusterRoleBinding')) {
    if (!matchSubject(crb.subjects)) continue
    const refName = String(crb.roleRef?.name ?? '')
    const role = findObject(cluster, 'ClusterRole', refName)
    if (role && matchRules(role.rules)) return true
  }
  return false
}

/** 실제 NetworkPolicy 규칙으로 Pod 간 통신 허용 여부를 계산한다. */
export function checkNetworkPolicyAllow(
  cluster: K8sCluster,
  fromPod: K8sObject,
  toPod: K8sObject,
  port: number,
): { allowed: boolean; reason: string } {
  const targetNs = toPod.metadata.namespace ?? 'default'
  const sourceNs = fromPod.metadata.namespace ?? 'default'
  const ingressPolicies = listObjects(cluster, 'NetworkPolicy', { namespace: targetNs }).filter((np) => {
    const spec = np.spec ?? {}
    const types = (spec.policyTypes as string[] | undefined) ?? (spec.ingress ? ['Ingress'] : [])
    return types.includes('Ingress') && matchesSelectorObj(toPod.metadata.labels, spec.podSelector as Record<string, unknown> | undefined)
  })
  if (ingressPolicies.length === 0) return { allowed: true, reason: '적용된 Ingress NetworkPolicy 없음' }

  const srcNsObj = findObject(cluster, 'Namespace', sourceNs)
  for (const np of ingressPolicies) {
    const rules = (np.spec?.ingress as Array<Record<string, unknown>> | undefined) ?? []
    for (const rule of rules) {
      const ports = rule.ports as Array<{ port?: number }> | undefined
      const portOk = !ports || ports.length === 0 || ports.some((p) => Number(p.port) === port)
      if (!portOk) continue
      const fromList = rule.from as Array<Record<string, unknown>> | undefined
      if (!fromList || fromList.length === 0) return { allowed: true, reason: `${np.metadata.name} 허용` }
      const peerOk = fromList.some((peer) => {
        const podSel = peer.podSelector as Record<string, unknown> | undefined
        const nsSel = peer.namespaceSelector as Record<string, unknown> | undefined
        if (podSel && nsSel) {
          return matchesSelectorObj(fromPod.metadata.labels, podSel) && matchesSelectorObj(srcNsObj?.metadata.labels, nsSel)
        }
        if (podSel) return sourceNs === targetNs && matchesSelectorObj(fromPod.metadata.labels, podSel)
        if (nsSel) return matchesSelectorObj(srcNsObj?.metadata.labels, nsSel)
        return false
      })
      if (peerOk) return { allowed: true, reason: `${np.metadata.name} 허용` }
    }
  }
  return { allowed: false, reason: `NetworkPolicy(${ingressPolicies.map((p) => p.metadata.name).join(', ')})에 의해 차단됨` }
}

/** 기본 클러스터 생성 (Control Plane 1 + Worker 2 + 기본 시스템 리소스 + VFS) */
export function createBaseCluster(defaultContext = 'default'): K8sCluster {
  const cluster: K8sCluster = {
    context: defaultContext,
    contexts: ['default', 'k8s-c1-ts', 'k8s-c2-arch', 'k8s-c3-net', 'k8s-c4-wl', 'k8s-c5-st'],
    clusterVersion: 'v1.37.2',
    cwd: '/home/candidate',
    env: {
      HOME: '/home/candidate',
      do: '--dry-run=client -o yaml',
      now: '--force --grace-period=0',
      ETCDCTL_API: '3',
    },
    aliases: { k: 'kubectl' },
    files: {
      '/home/candidate/.bashrc': 'alias k=kubectl\nexport do="--dry-run=client -o yaml"\nexport now="--force --grace-period=0"\n',
      '/opt/backup/.keep': '',
      '/etc/cni/net.d/10-calico.conflist': '{\n  "name": "k8s-pod-network",\n  "cniVersion": "0.3.1"\n}\n',
      '/etc/kubernetes/pki/etcd/ca.crt': '-----BEGIN CERTIFICATE-----\nCKA-ETCD-CA\n-----END CERTIFICATE-----\n',
      '/etc/kubernetes/pki/etcd/server.crt': '-----BEGIN CERTIFICATE-----\nCKA-ETCD-SERVER\n-----END CERTIFICATE-----\n',
      '/etc/kubernetes/pki/etcd/server.key': '-----BEGIN PRIVATE KEY-----\nCKA-ETCD-KEY\n-----END PRIVATE KEY-----\n',
      '/etc/kubernetes/pki/apiserver.crt': '-----BEGIN CERTIFICATE-----\nCKA-APISERVER\n-----END CERTIFICATE-----\n',
      '/var/lib/kubelet/config.yaml': 'apiVersion: kubelet.config.k8s.io/v1beta1\nkind: KubeletConfiguration\nstaticPodPath: /etc/kubernetes/manifests\n',
      '/etc/kubernetes/manifests/etcd.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: etcd
  namespace: kube-system
spec:
  containers:
    - name: etcd
      image: registry.k8s.io/etcd:3.5.16-0
      command:
        - etcd
        - --data-dir=/var/lib/etcd
        - --listen-client-urls=https://127.0.0.1:2379
        - --trusted-ca-file=/etc/kubernetes/pki/etcd/ca.crt
        - --cert-file=/etc/kubernetes/pki/etcd/server.crt
        - --key-file=/etc/kubernetes/pki/etcd/server.key
      volumeMounts:
        - mountPath: /var/lib/etcd
          name: etcd-data
  volumes:
    - hostPath:
        path: /var/lib/etcd
        type: DirectoryOrCreate
      name: etcd-data
`,
      '/etc/kubernetes/manifests/kube-apiserver.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: kube-apiserver
  namespace: kube-system
spec:
  containers:
    - name: kube-apiserver
      image: registry.k8s.io/kube-apiserver:v1.37.2
      command:
        - kube-apiserver
        - --etcd-servers=https://127.0.0.1:2379
        - --secure-port=6443
      volumeMounts:
        - mountPath: /etc/kubernetes/pki
          name: k8s-certs
          readOnly: true
`,
      '/etc/kubernetes/manifests/kube-scheduler.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: kube-scheduler
  namespace: kube-system
spec:
  containers:
    - name: kube-scheduler
      image: registry.k8s.io/kube-scheduler:v1.37.2
`,
      '/etc/kubernetes/manifests/kube-controller-manager.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: kube-controller-manager
  namespace: kube-system
spec:
  containers:
    - name: kube-controller-manager
      image: registry.k8s.io/kube-controller-manager:v1.37.2
`,
    },
    namespaces: [],
    objects: [],
    rollouts: {},
    systemd: {
      kubelet: {
        active: true,
        enabled: true,
        logs: ['kubelet: Started Kubernetes Node Agent', 'kubelet: SyncLoop (PLEG) healthy'],
      },
      containerd: {
        active: true,
        enabled: true,
        logs: ['containerd: runtime healthy'],
      },
    },
    podLogs: {
      'kube-system/coredns-5dd5756b68-k9x2m': {
        current: '[INFO] plugin/ready: Still waiting on: "kubernetes"\n.:53\nCoreDNS-1.11.3\n[INFO] Reloading complete',
      },
    },
    helmRepos: { 'metrics-server': 'https://kubernetes-sigs.github.io/metrics-server/' },
    helmReleases: [],
    kubeadmTokens: ['abcdef.0123456789abcdef'],
    executedCommands: [],
    events: [],
  }

  ensureNamespace(cluster, 'default')
  ensureNamespace(cluster, 'kube-system')

  // 기본 노드 3대
  const baseNodes: Array<{ name: string; role: string; ip: string; taints?: Array<Record<string, string>> }> = [
    {
      name: 'controlplane',
      role: 'control-plane',
      ip: '10.0.0.10',
      taints: [{ key: 'node-role.kubernetes.io/control-plane', effect: 'NoSchedule' }],
    },
    { name: 'worker-1', role: '<none>', ip: '10.0.0.11' },
    { name: 'worker-2', role: '<none>', ip: '10.0.0.12' },
  ]
  for (const n of baseNodes) {
    upsertObject(cluster, {
      apiVersion: 'v1',
      kind: 'Node',
      metadata: {
        name: n.name,
        labels: {
          'kubernetes.io/hostname': n.name,
          ...(n.role === 'control-plane' ? { 'node-role.kubernetes.io/control-plane': '' } : {}),
        },
      },
      spec: { unschedulable: false, ...(n.taints ? { taints: n.taints } : {}) },
      status: { ready: true, version: cluster.clusterVersion, internalIP: n.ip, role: n.role },
    })
  }

  // 기본 ClusterRole (edit) & CoreDNS Pod
  upsertObject(cluster, {
    apiVersion: 'rbac.authorization.k8s.io/v1',
    kind: 'ClusterRole',
    metadata: { name: 'edit' },
    rules: [{ apiGroups: ['', 'apps'], resources: ['pods', 'deployments', 'services', 'configmaps'], verbs: ['get', 'list', 'watch', 'create', 'update', 'patch', 'delete'] }],
  })
  upsertObject(cluster, {
    apiVersion: 'v1',
    kind: 'Pod',
    metadata: { name: 'coredns-5dd5756b68-k9x2m', namespace: 'kube-system', labels: { 'k8s-app': 'kube-dns' } },
    spec: { containers: [{ name: 'coredns', image: 'registry.k8s.io/coredns/coredns:v1.11.3' }] },
    status: { phase: 'Running', ready: '1/1', restarts: 0, podIP: '10.244.0.2', nodeName: 'controlplane' },
  })
  upsertObject(cluster, {
    apiVersion: 'v1',
    kind: 'Pod',
    metadata: { name: 'etcd-controlplane', namespace: 'kube-system', labels: { component: 'etcd' } },
    spec: { containers: [{ name: 'etcd', image: 'registry.k8s.io/etcd:3.5.16-0' }] },
    status: { phase: 'Running', ready: '1/1', restarts: 0, podIP: '10.0.0.10', nodeName: 'controlplane' },
  })

  return cluster
}
