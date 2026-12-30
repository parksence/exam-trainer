import { parseAllDocuments } from 'yaml'
import { isBlankType } from './blanks.ts'
import { buildYamlEditorText, clusterContextOf, extractYamlAnswers } from './ckaSim.ts'
import { gradeAnswer } from './grading.ts'
import {
  createBaseCluster,
  ensureNamespace,
  findObject,
  type K8sCluster,
  type K8sObject,
  upsertObject,
} from './k8sCluster.ts'
import { normalizeResource } from './kubectl.ts'
import type { Question } from '../types/exam.ts'

export interface StateCheckItem {
  label: string
  ok: boolean
}

export interface ClusterGradeResult {
  /** 상태 기반 검증을 수행했는지 여부 */
  stateGraded: boolean
  passed: boolean
  checks: StateCheckItem[]
  /** 상태 검증을 통과했을 때 MockSession에 기록할 대표 답안 */
  canonicalAnswer?: string
}

/** 문항에 맞는 실제 초기 클러스터 상태(고장 난 Pod/Node/Deployment/Manifest 포함)를 시딩한다. */
export function seedClusterForQuestion(question: Question, initialAnswer = ''): K8sCluster {
  const cluster = createBaseCluster('default')
  const requiredCtx = clusterContextOf(question)
  if (!cluster.contexts.includes(requiredCtx)) cluster.contexts.push(requiredCtx)

  // YAML 빈칸 문항이면 /home/candidate/manifest.yaml을 VFS에 미리 생성한다.
  if (isBlankType(question.type) && question.code) {
    cluster.files['/home/candidate/manifest.yaml'] = buildYamlEditorText(question, initialAnswer)
  }

  switch (question.id) {
    case 'cka-wl-01': {
      ensureNamespace(cluster, 'prod')
      upsertObject(cluster, {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: { name: 'web', namespace: 'prod', labels: { app: 'web' } },
        spec: {
          replicas: 2,
          selector: { matchLabels: { app: 'web' } },
          template: {
            metadata: { labels: { app: 'web' } },
            spec: { containers: [{ name: 'nginx', image: 'nginx:no-such-tag' }] },
          },
        },
        status: { replicas: 2, readyReplicas: 0, availableReplicas: 0 },
      })
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'web-7b8d9c4f2-x4p9n', namespace: 'prod', labels: { app: 'web' } },
        spec: { containers: [{ name: 'nginx', image: 'nginx:no-such-tag' }] },
        status: { phase: 'ImagePullBackOff', ready: '0/1', restarts: 0, podIP: '10.244.1.40', nodeName: 'worker-1' },
      })
      cluster.rollouts['prod/web'] = [
        { revision: 1, image: 'nginx:1.25', cause: 'initial nginx:1.25' },
        { revision: 2, image: 'nginx:1.26', cause: 'stable nginx:1.26 (verified healthy)' },
        { revision: 3, image: 'nginx:no-such-tag', cause: 'broken image tag' },
      ]
      break
    }

    case 'cka-wl-02': {
      ensureNamespace(cluster, 'prod')
      upsertObject(cluster, {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: { name: 'api', namespace: 'prod', labels: { app: 'api' } },
        spec: {
          replicas: 2,
          selector: { matchLabels: { app: 'api' } },
          template: {
            metadata: { labels: { app: 'api' } },
            spec: {
              containers: [
                { name: 'app', image: 'registry.example.com/api:2.0' },
                { name: 'log-agent', image: 'fluent/fluent-bit:3.0' },
              ],
            },
          },
        },
      })
      cluster.rollouts['prod/api'] = [{ revision: 1, image: 'registry.example.com/api:2.0', cause: 'initial' }]
      break
    }

    case 'cka-wl-03': {
      ensureNamespace(cluster, 'app')
      break
    }

    case 'cka-wl-04': {
      ensureNamespace(cluster, 'app')
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'ConfigMap',
        metadata: { name: 'app-config', namespace: 'app' },
        data: { LOG_LEVEL: 'info', APP_ENV: 'prod' },
      })
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Secret',
        type: 'Opaque',
        metadata: { name: 'db-cred', namespace: 'app' },
        data: { username: 'admin', password: 'S3cret-pw' },
      })
      break
    }

    case 'cka-arch-01': {
      ensureNamespace(cluster, 'dev')
      break
    }

    case 'cka-arch-02':
    case 'cka-arch-03': {
      ensureNamespace(cluster, 'ci')
      ensureNamespace(cluster, 'staging')
      upsertObject(cluster, { apiVersion: 'v1', kind: 'ServiceAccount', metadata: { name: 'deployer', namespace: 'ci' } })
      if (question.id === 'cka-arch-03') {
        upsertObject(cluster, {
          apiVersion: 'rbac.authorization.k8s.io/v1',
          kind: 'RoleBinding',
          metadata: { name: 'deployer-edit', namespace: 'staging' },
          roleRef: { apiGroup: 'rbac.authorization.k8s.io', kind: 'ClusterRole', name: 'edit' },
          subjects: [{ kind: 'ServiceAccount', name: 'deployer', namespace: 'ci' }],
        })
      }
      break
    }

    case 'cka-arch-06': {
      upsertObject(cluster, {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: { name: 'web', namespace: 'default', labels: { app: 'web' } },
        spec: { replicas: 2, template: { spec: { containers: [{ name: 'nginx', image: 'nginx:1.27' }] } } },
      })
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'web-worker-1', namespace: 'default', labels: { app: 'web' } },
        spec: { containers: [{ name: 'nginx', image: 'nginx:1.27' }] },
        status: { phase: 'Running', ready: '1/1', restarts: 0, nodeName: 'worker-1' },
      })
      break
    }

    case 'cka-arch-10':
    case 'cka-arch-11': {
      cluster.files['/opt/backup/etcd.db'] = 'ETCD-SNAPSHOT-V3|hash=9f8e7d6c|rev=1428|keys=612'
      break
    }

    case 'cka-net-01':
    case 'cka-net-02': {
      ensureNamespace(cluster, 'prod')
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'frontend', namespace: 'prod', labels: { app: 'frontend', role: 'frontend' } },
        spec: { containers: [{ name: 'web', image: 'nginx:1.27' }] },
      })
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'db', namespace: 'prod', labels: { app: 'db', role: 'db' } },
        spec: { containers: [{ name: 'postgres', image: 'postgres:16' }] },
      })
      break
    }

    case 'cka-net-06': {
      ensureNamespace(cluster, 'shop')
      upsertObject(cluster, {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: { name: 'web', namespace: 'shop', labels: { app: 'web' } },
        spec: { replicas: 2, template: { spec: { containers: [{ name: 'web', image: 'nginx:1.27' }] } } },
      })
      break
    }

    case 'cka-st-06': {
      ensureNamespace(cluster, 'data')
      upsertObject(cluster, {
        apiVersion: 'storage.k8s.io/v1',
        kind: 'StorageClass',
        metadata: { name: 'fast' },
        provisioner: 'kubernetes.io/csi-hostpath',
        allowVolumeExpansion: true,
      })
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'PersistentVolumeClaim',
        metadata: { name: 'db-pvc', namespace: 'data' },
        spec: {
          accessModes: ['ReadWriteOnce'],
          storageClassName: 'fast',
          resources: { requests: { storage: '5Gi' } },
        },
        status: { phase: 'Bound', capacity: '5Gi' },
      })
      break
    }

    case 'cka-ts-01': {
      ensureNamespace(cluster, 'payments')
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'api', namespace: 'payments', labels: { app: 'api' } },
        spec: {
          containers: [
            { name: 'app', image: 'payments/api:1.4' },
            { name: 'sidecar', image: 'envoyproxy/envoy:v1.31' },
          ],
        },
        status: { phase: 'CrashLoopBackOff', ready: '1/2', restarts: 5, nodeName: 'worker-1' },
      })
      cluster.podLogs['payments/api:app'] = {
        current: 'Starting payments API v1.4...\nConnecting to db...',
        previous: '2026-12-30T10:12:04Z FATAL: dial tcp 10.96.14.8:5432: connection refused\nexit status 1',
      }
      break
    }

    case 'cka-ts-04': {
      ensureNamespace(cluster, 'prod')
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'api', namespace: 'prod', labels: { app: 'api' } },
        spec: { containers: [{ name: 'app', image: 'nginx:1.27' }] },
        status: { phase: 'CreateContainerConfigError', ready: '0/1', restarts: 0, nodeName: 'worker-1' },
      })
      break
    }

    case 'cka-ts-06': {
      upsertObject(cluster, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: { name: 'ssd-app', namespace: 'default', labels: { app: 'ssd-app' } },
        spec: { nodeSelector: { disk: 'ssd' }, containers: [{ name: 'app', image: 'nginx:1.27' }] },
        status: { phase: 'Pending', ready: '0/1', restarts: 0, nodeName: '<none>' },
      })
      break
    }

    case 'cka-ts-07': {
      const w1 = findObject(cluster, 'Node', 'worker-1')
      if (w1) {
        w1.spec = { ...w1.spec, taints: [{ key: 'maintenance', value: 'true', effect: 'NoSchedule' }] }
      }
      break
    }

    case 'cka-ts-10': {
      const w2 = findObject(cluster, 'Node', 'worker-2')
      if (w2) w2.status = { ...w2.status, ready: false }
      cluster.systemd.kubelet = {
        active: false,
        enabled: false,
        logs: ['systemd: kubelet.service: Stopped Kubernetes Node Agent.', 'kubelet: process exited manually'],
      }
      break
    }

    default: {
      // 지문에 언급된 네임스페이스가 있으면 미리 만들어 둔다.
      const nsMatch = question.prompt.match(/([a-z0-9-]+)\s*네임스페이스/)?.[1]
      if (nsMatch) ensureNamespace(cluster, nsMatch)
      break
    }
  }

  return cluster
}

function getContainerImage(dep: K8sObject | undefined, containerName?: string): string | undefined {
  const containers = (
    ((dep?.spec?.template as Record<string, unknown> | undefined)?.spec as Record<string, unknown> | undefined)
      ?.containers as Array<{ name: string; image: string }> | undefined
  ) ?? []
  if (containerName) return containers.find((c) => c.name === containerName)?.image
  return containers[0]?.image
}

/**
 * 실제 클러스터 상태(오브젝트·VFS·systemd·버전·Helm)를 조회해 KodeKloud/killer.sh처럼 상태 기반 채점을 수행한다.
 * 어떤 풀이 경로(명령형/선언형 YAML/edit)로 풀었든 최종 클러스터 상태가 요구 조건을 만족하면 통과한다.
 */
export function evaluateClusterState(
  cluster: K8sCluster,
  question: Question,
  currentAnswer = '',
): ClusterGradeResult {
  const passIf = (checks: StateCheckItem[]): ClusterGradeResult => {
    const passed = checks.length > 0 && checks.every((c) => c.ok)
    return {
      stateGraded: true,
      passed,
      checks,
      ...(passed ? { canonicalAnswer: question.answers[0] } : {}),
    }
  }

  switch (question.id) {
    case 'cka-wl-01': {
      const dep = findObject(cluster, 'Deployment', 'web', 'prod')
      const img = getContainerImage(dep)
      return passIf([
        { label: 'prod/web 디플로이먼트 존재', ok: Boolean(dep) },
        { label: '정상 리비전 2 이미지(nginx:1.26)로 복구됨', ok: img === 'nginx:1.26' },
      ])
    }

    case 'cka-wl-02': {
      const dep = findObject(cluster, 'Deployment', 'api', 'prod')
      return passIf([
        { label: 'app 컨테이너가 registry.example.com/api:2.1로 변경됨', ok: getContainerImage(dep, 'app') === 'registry.example.com/api:2.1' },
        { label: 'log-agent 컨테이너는 기존 이미지 유지', ok: getContainerImage(dep, 'log-agent') === 'fluent/fluent-bit:3.0' },
      ])
    }

    case 'cka-wl-03': {
      const sec = findObject(cluster, 'Secret', 'db-cred', 'app')
      const d = { ...(sec?.data ?? {}), ...(sec?.stringData ?? {}) }
      return passIf([
        { label: 'app 네임스페이스에 Secret db-cred 존재', ok: Boolean(sec) },
        { label: 'username=admin 키 포함', ok: d.username === 'admin' },
        { label: 'password=S3cret-pw 키 포함', ok: d.password === 'S3cret-pw' },
      ])
    }

    case 'cka-arch-01': {
      const role = findObject(cluster, 'Role', 'pod-reader', 'dev')
      const rules = role?.rules ?? []
      const verbs = rules.flatMap((r) => (r.verbs as string[] | undefined) ?? [])
      const resources = rules.flatMap((r) => ((r.resources as string[] | undefined) ?? []).map(normalizeResource))
      return passIf([
        { label: 'dev 네임스페이스에 Role pod-reader 존재', ok: Boolean(role) },
        { label: 'pods 리소스 대상 지정', ok: resources.includes('pod') },
        { label: 'get, list, watch 동사 모두 포함', ok: ['get', 'list', 'watch'].every((v) => verbs.includes(v)) },
      ])
    }

    case 'cka-arch-02': {
      const rb = findObject(cluster, 'RoleBinding', 'deployer-edit', 'staging')
      const subOk = (rb?.subjects ?? []).some((s) => s.kind === 'ServiceAccount' && s.name === 'deployer' && s.namespace === 'ci')
      return passIf([
        { label: 'staging 네임스페이스에 RoleBinding deployer-edit 존재', ok: Boolean(rb) },
        { label: 'ClusterRole edit 참조', ok: rb?.roleRef?.kind === 'ClusterRole' && rb?.roleRef?.name === 'edit' },
        { label: 'ci:deployer ServiceAccount 바인딩', ok: subOk },
      ])
    }

    case 'cka-arch-05': {
      return passIf([
        { label: '컨트롤 플레인 버전이 v1.38.0으로 업그레이드됨', ok: cluster.clusterVersion === 'v1.38.0' },
      ])
    }

    case 'cka-arch-06': {
      const w1 = findObject(cluster, 'Node', 'worker-1')
      return passIf([
        { label: 'worker-1 노드가 스케줄링 중지(cordoned) 상태', ok: w1?.spec?.unschedulable === true },
        { label: 'worker-1 노드 drain 완료', ok: w1?.metadata.annotations?.['cka.nody.dev/drained'] === 'true' },
      ])
    }

    case 'cka-arch-09': {
      const snap = cluster.files['/opt/backup/etcd.db']
      return passIf([
        { label: '/opt/backup/etcd.db 스냅샷 파일 생성됨', ok: Boolean(snap && snap.startsWith('ETCD-SNAPSHOT')) },
      ])
    }

    case 'cka-arch-10': {
      const restored = cluster.files['/var/lib/etcd-restore/member/snap/db']
      return passIf([
        { label: '/var/lib/etcd-restore 디렉터리에 스냅샷 복원됨', ok: Boolean(restored) },
      ])
    }

    case 'cka-arch-12': {
      const rel = cluster.helmReleases.find((r) => r.name === 'metrics-server' && r.namespace === 'kube-system')
      return passIf([
        { label: 'kube-system에 metrics-server Helm 릴리스 배포됨', ok: Boolean(rel) },
        { label: '차트 버전 3.13.1 지정', ok: rel?.version === '3.13.1' },
      ])
    }

    case 'cka-net-06': {
      const svc = findObject(cluster, 'Service', 'web-svc', 'shop')
      const portObj = (svc?.spec?.ports as Array<{ port?: number; targetPort?: number }> | undefined)?.[0]
      return passIf([
        { label: 'shop 네임스페이스에 Service web-svc 존재', ok: Boolean(svc) },
        { label: '타입이 NodePort', ok: svc?.spec?.type === 'NodePort' },
        { label: 'port 80 -> targetPort 8080 매핑', ok: Number(portObj?.port) === 80 && Number(portObj?.targetPort) === 8080 },
      ])
    }

    case 'cka-ts-04': {
      const cm = findObject(cluster, 'ConfigMap', 'app-config', 'prod')
      const pod = findObject(cluster, 'Pod', 'api', 'prod')
      return passIf([
        { label: 'prod 네임스페이스에 ConfigMap app-config 생성됨', ok: Boolean(cm) },
        { label: 'LOG_LEVEL=info 키 포함', ok: cm?.data?.LOG_LEVEL === 'info' },
        { label: 'prod/api 파드가 Running 상태로 회복됨', ok: pod?.status?.phase === 'Running' },
      ])
    }

    case 'cka-ts-06': {
      const w2 = findObject(cluster, 'Node', 'worker-2')
      const pod = findObject(cluster, 'Pod', 'ssd-app', 'default')
      return passIf([
        { label: 'worker-2 노드에 disk=ssd 라벨 추가됨', ok: w2?.metadata.labels?.disk === 'ssd' },
        { label: 'Pending이던 ssd-app 파드가 Running으로 스케줄됨', ok: pod?.status?.phase === 'Running' },
      ])
    }

    case 'cka-ts-07': {
      const w1 = findObject(cluster, 'Node', 'worker-1')
      const taints = (w1?.spec?.taints as Array<{ key: string }> | undefined) ?? []
      return passIf([
        { label: 'worker-1에서 maintenance 테인트 제거됨', ok: !taints.some((t) => t.key === 'maintenance') },
      ])
    }

    case 'cka-ts-10': {
      const w2 = findObject(cluster, 'Node', 'worker-2')
      return passIf([
        { label: 'kubelet 서비스 실행 중(active)', ok: cluster.systemd.kubelet?.active === true },
        { label: 'kubelet 부팅 자동 시작(enabled)', ok: cluster.systemd.kubelet?.enabled === true },
        { label: 'worker-2 노드 Ready 복구', ok: w2?.status?.ready === true },
      ])
    }

    default:
      break
  }

  // YAML 빈칸 문항: VFS manifest.yaml + 실제 클러스터 적용 여부 함께 검사
  if (isBlankType(question.type) && question.code) {
    const manifest = cluster.files['/home/candidate/manifest.yaml'] ?? ''
    const extracted = currentAnswer.trim() || extractYamlAnswers(manifest, question.code.content)
    const graded = gradeAnswer(extracted, question)
    let appliedOk = false
    if (manifest.trim()) {
      try {
        const docs = parseAllDocuments(manifest)
        const obj = docs[0]?.toJS() as K8sObject | undefined
        if (obj?.kind && obj.metadata?.name) {
          appliedOk = Boolean(findObject(cluster, obj.kind, obj.metadata.name, obj.metadata.namespace ?? 'default'))
        }
      } catch {}
    }
    return {
      stateGraded: true,
      passed: graded.isCorrect,
      checks: [
        { label: 'YAML 필수 필드 완성', ok: graded.isCorrect },
        { label: '클러스터에 apply 반영 (선택 권장)', ok: appliedOk },
      ],
      ...(graded.isCorrect ? { canonicalAnswer: extracted } : {}),
    }
  }

  // 조회/단답 문항: 터미널 실행 이력 또는 현재 답안에서 정답 명령 확인
  const candidates = [currentAnswer, ...[...cluster.executedCommands].reverse()].filter((s) => s.trim() !== '')
  const hit = candidates.find((cmd) => gradeAnswer(cmd, question).isCorrect)
  return {
    stateGraded: false,
    passed: Boolean(hit),
    checks: [{ label: hit ? '요구한 명령/답안이 확인되었습니다' : '요구한 명령 또는 답안을 입력해 주세요', ok: Boolean(hit) }],
    ...(hit ? { canonicalAnswer: hit } : {}),
  }
}

/** 클러스터에 존재하는 주요 파일 목록을 에디터 빠른 열기용으로 반환한다. */
export function editableClusterFiles(cluster: K8sCluster): string[] {
  const priority = [
    '/home/candidate/manifest.yaml',
    '/etc/kubernetes/manifests/etcd.yaml',
    '/etc/kubernetes/manifests/kube-apiserver.yaml',
    '/etc/kubernetes/manifests/kube-scheduler.yaml',
  ]
  const userFiles = Object.keys(cluster.files).filter(
    (p) => p.startsWith('/home/candidate/') && !p.endsWith('/.keep') && !p.endsWith('/.bashrc'),
  )
  return [...new Set([...userFiles, ...priority])].filter((p) => cluster.files[p] !== undefined)
}
