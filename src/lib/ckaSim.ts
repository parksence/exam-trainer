import { blankLabels, fillBlanks, isBlankType, joinBlanks, splitBlanks } from './blanks.ts'
import { gradeAnswer } from './grading.ts'
import type { CategoryId, Question } from '../types/exam.ts'

export interface CkaSnippet {
  id: string
  title: string
  category: string
  tags: string
  code: string
}

export const EXTERNAL_LABS = [
  { label: 'KodeKloud Playground', url: 'https://kodekloud.com/playgrounds/', note: '보유 계정으로 실전 클러스터' },
  { label: 'Killercoda K8s', url: 'https://killercoda.com/playgrounds/scenario/kubernetes', note: '무료 온라인 K8s 샌드박스' },
] as const

export const CKA_SNIPPETS: readonly CkaSnippet[] = [
  {
    id: 'snip-aliases',
    title: '시험 시작 필수 별칭 · 단축 설정',
    category: '기본',
    tags: 'alias kubectl dry-run export bashrc vim speed',
    code: `alias k=kubectl
export do="--dry-run=client -o yaml"
export now="--force --grace-period=0"
# 예: k run nginx --image=nginx $do > pod.yaml`,
  },
  {
    id: 'snip-rollout',
    title: 'Deployment 롤링 업데이트 & 롤백',
    category: 'Workloads',
    tags: 'deployment rollout history undo set image revision scale',
    code: `kubectl rollout history deployment/<name> -n <ns>
kubectl set image deployment/<name> <container>=<image> -n <ns>
kubectl rollout undo deployment/<name> --to-revision=2 -n <ns>
kubectl rollout status deployment/<name> -n <ns>`,
  },
  {
    id: 'snip-config-secret',
    title: 'ConfigMap(envFrom) & Secret 볼륨 마운트',
    category: 'Workloads',
    tags: 'configmap secret envFrom configMapRef volumeMounts secretName create',
    code: `kubectl create configmap app-config --from-literal=KEY=VAL -n app
kubectl create secret generic db-cred --from-literal=password=pw -n app
---
envFrom:
  - configMapRef:
      name: app-config
volumeMounts:
  - name: creds
    mountPath: /etc/creds
    readOnly: true
volumes:
  - name: creds
    secret:
      secretName: db-cred`,
  },
  {
    id: 'snip-hpa',
    title: 'HorizontalPodAutoscaler (autoscaling/v2)',
    category: 'Workloads',
    tags: 'hpa autoscale metrics resource cpu memory target',
    code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api
  minReplicas: 2
  maxReplicas: 8
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70`,
  },
  {
    id: 'snip-netpol',
    title: 'NetworkPolicy 기본 차단 + 선택 허용',
    category: 'Networking',
    tags: 'networkpolicy netpol ingress egress podSelector namespaceSelector deny',
    code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-web-to-db
  namespace: prod
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - protocol: TCP
          port: 5432`,
  },
  {
    id: 'snip-gateway',
    title: 'Gateway API · HTTPRoute 트래픽 분할',
    category: 'Networking',
    tags: 'gateway httproute parentRefs backendRefs weight pathPrefix',
    code: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: app-route
spec:
  parentRefs:
    - name: main-gw
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /api
      backendRefs:
        - name: app-v1
          port: 80
          weight: 90
        - name: app-v2
          port: 80
          weight: 10`,
  },
  {
    id: 'snip-rbac',
    title: 'RBAC · Role / ClusterRoleBinding / auth can-i',
    category: 'Cluster',
    tags: 'rbac role rolebinding clusterrole clusterrolebinding serviceaccount auth can-i',
    code: `kubectl create role pod-reader --verb=get,list,watch --resource=pods -n dev
kubectl create rolebinding read-pods --role=pod-reader --serviceaccount=dev:bot -n dev
kubectl auth can-i get pods --as=system:serviceaccount:dev:bot -n dev`,
  },
  {
    id: 'snip-etcd',
    title: 'etcd 스냅샷 백업 & etcdutl 복원',
    category: 'Cluster',
    tags: 'etcd etcdctl etcdutl snapshot save restore cacert cert key data-dir',
    code: `ETCDCTL_API=3 etcdctl snapshot save /opt/backup/etcd.db \\
  --endpoints=https://127.0.0.1:2379 \\
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\
  --cert=/etc/kubernetes/pki/etcd/server.crt \\
  --key=/etc/kubernetes/pki/etcd/server.key

etcdutl snapshot restore /opt/backup/etcd.db --data-dir=/var/lib/etcd-restore`,
  },
  {
    id: 'snip-kubeadm',
    title: 'kubeadm 업그레이드 · 노드 Drain · Join 토큰',
    category: 'Cluster',
    tags: 'kubeadm upgrade plan apply node drain uncordon token join',
    code: `kubectl drain <node> --ignore-daemonsets --delete-emptydir-data
kubeadm upgrade plan
kubeadm upgrade apply v1.32.0   # 첫 컨트롤 플레인
kubeadm upgrade node            # 워커 / 추가 컨트롤 플레인
kubectl uncordon <node>
kubeadm token create --print-join-command`,
  },
  {
    id: 'snip-storage',
    title: 'PersistentVolume & PersistentVolumeClaim',
    category: 'Storage',
    tags: 'pv pvc storageclass accessModes reclaimPolicy volumeBindingMode hostPath',
    code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-pvc
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: standard
  resources:
    requests:
      storage: 5Gi`,
  },
  {
    id: 'snip-troubleshoot',
    title: '노드 NotReady · 파드 장애 진단 체크리스트',
    category: 'Troubleshooting',
    tags: 'troubleshooting notready kubelet systemctl journalctl describe logs events crictl',
    code: `kubectl get nodes -o wide
kubectl describe node <node>
systemctl status kubelet && journalctl -u kubelet -n 30 --no-pager
kubectl get pods -A --field-selector=status.phase!=Running
kubectl describe pod <pod> -n <ns>
kubectl logs <pod> -n <ns> --previous`,
  },
]

export function searchCkaSnippets(query: string): readonly CkaSnippet[] {
  const q = query.trim().toLowerCase()
  if (!q) return CKA_SNIPPETS
  const parts = q.split(/\s+/).filter(Boolean)
  return CKA_SNIPPETS.filter((s) => {
    const hay = `${s.title} ${s.category} ${s.tags} ${s.code}`.toLowerCase()
    return parts.every((p) => hay.includes(p))
  })
}

const CONTEXT_BY_CATEGORY: Partial<Record<CategoryId, string>> = {
  'cka-troubleshoot': 'k8s-c1-ts',
  'cka-arch': 'k8s-c2-arch',
  'cka-net': 'k8s-c3-net',
  'cka-workloads': 'k8s-c4-wl',
  'cka-storage': 'k8s-c5-st',
}

/** 문항의 영역에 맞는 현실적인 CKA 컨텍스트 이름을 돌려준다. */
export function clusterContextOf(question: Pick<Question, 'category'>): string {
  return CONTEXT_BY_CATEGORY[question.category] ?? 'k8s-cka-main'
}

/** 지문을 클릭해서 줄 그을 수 있는 요구사항 항목으로 나눈다. */
export function extractChecklist(prompt: string): string[] {
  const cleaned = prompt.replace(/\s+/g, ' ').trim()
  const sentences = cleaned
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)
  return sentences.length >= 2 ? sentences : [cleaned]
}

// ---------- YAML 에디터 <-> 빈칸 답안 2-way 브리지 ----------

const MARKER_RE = /\(\s*([㉠-㉭])\s*\)/g

/** 빈칸이 포함된 YAML 코드와 현재 답안(쉼표 구분)으로 에디터에 표시할 YAML을 만든다. */
export function buildYamlEditorText(question: Question, currentAnswer: string): string {
  if (!question.code) return ''
  const labels = blankLabels(question.code.content)
  if (labels.length === 0) return question.code.content
  const cells = splitBlanks(currentAnswer, labels.length)
  return fillBlanks(
    question.code.content,
    labels.map((label, i) => (cells[i]?.trim() ? cells[i]!.trim() : `<${label}>`)),
  )
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * 에디터에서 편집한 YAML 문자열에서 각 빈칸 위치의 값을 뽑아 쉼표 구분 답안으로 만든다.
 * 사용자가 빈칸 줄의 주변 텍스트를 유지한 경우 정확히 추출하고, 줄이 크게 바뀌었으면 빈칸별 폴백을 쓴다.
 */
export function extractYamlAnswers(editedYaml: string, templateYaml: string): string {
  const labels = blankLabels(templateYaml)
  if (labels.length === 0) return editedYaml.trim()
  const tplLines = templateYaml.split('\n')
  const edLines = editedYaml.split('\n')
  const found = new Map<string, string>()

  for (let i = 0; i < tplLines.length; i++) {
    const tLine = tplLines[i]!
    const lineLabels = [...tLine.matchAll(MARKER_RE)].map((m) => m[1]!)
    if (lineLabels.length === 0) continue

    const parts = tLine.split(MARKER_RE)
    let pattern = '^'
    for (let p = 0; p < parts.length; p++) {
      if (p % 2 === 0) pattern += escapeRegex(parts[p]!.trimStart()).replace(/ +/g, '\\s+')
      else pattern += '(.+?)'
    }
    pattern += '$'
    const re = new RegExp(pattern)

    // 같은 줄 번호 주변(±3줄)에서 먼저 매칭한다.
    const candidates: number[] = []
    for (let offset = 0; offset <= 3; offset++) {
      if (i + offset < edLines.length) candidates.push(i + offset)
      if (offset > 0 && i - offset >= 0 && i - offset < edLines.length) candidates.push(i - offset)
    }
    for (const idx of candidates) {
      const m = re.exec(edLines[idx]!.trim())
      if (!m) continue
      lineLabels.forEach((lbl, k) => {
        const val = (m[k + 1] ?? '').trim()
        if (!/^<[㉠-㉭]>$/.test(val)) found.set(lbl, val)
      })
      break
    }
  }

  return joinBlanks(labels.map((lbl) => found.get(lbl) ?? ''))
}

export interface YamlLintResult {
  valid: boolean
  lineCount: number
  remainingBlanks: string[]
  message: string
}

export function lintYamlEditor(text: string): YamlLintResult {
  const lines = text.split('\n')
  const remaining = [...text.matchAll(/<([㉠-㉭])>/g)].map((m) => m[1]!)
  if (text.includes('\t')) {
    return {
      valid: false,
      lineCount: lines.length,
      remainingBlanks: remaining,
      message: 'YAML에는 Tab 문자 대신 스페이스 2칸을 사용하세요.',
    }
  }
  if (remaining.length > 0) {
    return {
      valid: true,
      lineCount: lines.length,
      remainingBlanks: remaining,
      message: `남은 빈칸 ${remaining.length}개 (${remaining.join(', ')}) · Tab 키로 2스페이스 들여쓰기`,
    }
  }
  return {
    valid: true,
    lineCount: lines.length,
    remainingBlanks: [],
    message: `manifest.yaml · ${lines.length}줄 · 모든 빈칸 입력됨`,
  }
}

// ---------- 가상 kubectl / Linux 셸 시뮬레이터 ----------

export interface TerminalEntry {
  id: number
  context: string
  command: string
  output: string
  tone: 'normal' | 'ok' | 'warn' | 'err'
}

export interface ShellEvalResult {
  output: string
  tone: 'normal' | 'ok' | 'warn' | 'err'
  nextContext?: string
  /** 이 명령을 문제의 제출 답안으로 기록해야 할 때 */
  recordedAnswer?: string
  clear?: boolean
}

function extractNamespace(question: Question): string {
  const fromAnswer = question.answers[0]?.match(/(?:-n|--namespace(?:=|\s+))([a-z0-9-]+)/)?.[1]
  if (fromAnswer) return fromAnswer
  const fromPrompt = question.prompt.match(/([a-z0-9-]+)\s*네임스페이스/)?.[1]
  return fromPrompt ?? 'default'
}

function extractTargetName(question: Question): string {
  const fromYaml = question.code?.content.match(/name:\s*([a-z0-9-]+)/)?.[1]
  if (fromYaml) return fromYaml
  const fromAnswer = question.answers[0]?.match(/(?:deployment|deploy|pod|svc|service|secret|configmap|cm|node|role|rolebinding|pvc|pv|ingress|httproute)[/\s]+([a-z0-9-]+)/)?.[1]
  return fromAnswer ?? 'app'
}

const COMPLETIONS = [
  'kubectl ',
  'kubectl config use-context ',
  'kubectl config current-context',
  'kubectl get pods',
  'kubectl get nodes -o wide',
  'kubectl get deployments',
  'kubectl get svc',
  'kubectl get pv,pvc',
  'kubectl get netpol',
  'kubectl describe ',
  'kubectl logs ',
  'kubectl rollout history deployment/',
  'kubectl rollout undo deployment/',
  'kubectl rollout status deployment/',
  'kubectl set image deployment/',
  'kubectl create secret generic ',
  'kubectl create configmap ',
  'kubectl create role ',
  'kubectl create rolebinding ',
  'kubectl auth can-i ',
  'kubectl drain ',
  'kubectl uncordon ',
  'kubectl taint nodes ',
  'kubectl apply -f manifest.yaml',
  'kubeadm upgrade plan',
  'kubeadm upgrade apply ',
  'kubeadm upgrade node',
  'kubeadm token create --print-join-command',
  'etcdctl snapshot save ',
  'etcdutl snapshot restore ',
  'systemctl status kubelet',
  'sudo systemctl restart kubelet',
  'helm upgrade --install ',
]

export function completeCkaCommand(input: string, question: Question): string {
  const trimmed = input.trimStart()
  if (!trimmed) return input
  const ctx = clusterContextOf(question)
  const ns = extractNamespace(question)
  const pool = [
    `kubectl config use-context ${ctx}`,
    `k config use-context ${ctx}`,
    `kubectl get pods -n ${ns}`,
    `k get pods -n ${ns}`,
    ...COMPLETIONS,
    ...COMPLETIONS.filter((c) => c.startsWith('kubectl ')).map((c) => `k ${c.slice(8)}`),
  ]
  const hit = pool.find((c) => c.startsWith(trimmed) && c !== trimmed)
  if (hit) return hit
  if (trimmed.endsWith(' --dry')) return `${trimmed}-run=client -o yaml`
  if (trimmed.endsWith(' --ign')) return `${trimmed}ore-daemonsets`
  if (trimmed.endsWith(' --to-r')) return `${trimmed}evision=`
  return input
}

export function evalCkaShell(
  rawCommand: string,
  question: Question,
  currentContext: string,
  options: { yamlText?: string; revealGrade?: boolean } = {},
): ShellEvalResult {
  const trimmed = rawCommand.trim()
  if (!trimmed) return { output: '', tone: 'normal' }

  // alias k=kubectl, $do 확장
  const expanded = trimmed
    .replace(/\$do\b/g, '--dry-run=client -o yaml')
    .replace(/\$now\b/g, '--force --grace-period=0')
  const norm = expanded.replace(/^sudo\s+/, '').replace(/^k(?=\s|$)/, 'kubectl').replace(/\s+/g, ' ')

  if (norm === 'clear') return { output: '', tone: 'normal', clear: true }
  if (norm === 'help') {
    return {
      tone: 'normal',
      output: [
        'Nody Pass CKA 가상 터미널 (alias k=kubectl, $do="--dry-run=client -o yaml" 활성)',
        '- 컨텍스트: kubectl config use-context <name> | current-context | get-contexts',
        '- 조회: k get nodes/pods/deploy/svc/cm,secret/pv,pvc | k describe | k logs | k rollout history',
        '- 적용: kubectl apply -f manifest.yaml (YAML Editor 내용 검증·제출)',
        '- 단축키: Tab 자동완성 · ↑/↓ 명령 히스토리 · Ctrl+L 화면 지우기',
      ].join('\n'),
    }
  }
  if (norm === 'alias' || norm.startsWith('alias ') || norm.startsWith('export ')) {
    return { tone: 'ok', output: '환경 설정이 현재 터미널 세션에 적용되었습니다. (k=kubectl, $do 활성)' }
  }

  const requiredCtx = clusterContextOf(question)
  if (norm === 'kubectl config current-context') {
    return { tone: 'normal', output: currentContext }
  }
  if (norm === 'kubectl config get-contexts') {
    const all = [...new Set(['default', requiredCtx, 'k8s-c1-ts', 'k8s-c2-arch', 'k8s-c3-net', 'k8s-c4-wl', 'k8s-c5-st'])]
    const rows = all.map((c) => `${c === currentContext ? '*' : ' '}   ${c.padEnd(14)} ${c.padEnd(14)} admin`)
    return { tone: 'normal', output: `CURRENT   NAME           CLUSTER        AUTHINFO\n${rows.join('\n')}` }
  }
  const ctxMatch = norm.match(/^kubectl config use-context (\S+)$/)
  if (ctxMatch) {
    const nextContext = ctxMatch[1]!
    const matched = nextContext === requiredCtx
    return {
      nextContext,
      tone: matched ? 'ok' : 'warn',
      output: matched
        ? `Switched to context "${nextContext}".`
        : `Switched to context "${nextContext}". (참고: 이 문항의 지정 컨텍스트는 "${requiredCtx}"입니다)`,
    }
  }

  // 컨텍스트 전환 경고
  const needsCtxWarning =
    (norm.startsWith('kubectl ') || norm.startsWith('helm ')) && currentContext !== requiredCtx
  const ctxPrefix = needsCtxWarning
    ? `[주의] 현재 컨텍스트("${currentContext}")가 지정 컨텍스트("${requiredCtx}")와 다릅니다.\n먼저 실행: kubectl config use-context ${requiredCtx}\n\n`
    : ''

  // YAML Editor apply
  if (/^kubectl apply -f \S+$/.test(norm) && isBlankType(question.type) && question.code) {
    const yamlText = options.yamlText ?? ''
    const lint = lintYamlEditor(yamlText)
    if (!lint.valid) {
      return { tone: 'err', output: `${ctxPrefix}error: error parsing manifest.yaml: ${lint.message}` }
    }
    const extracted = extractYamlAnswers(yamlText, question.code.content)
    const target = extractTargetName(question)
    if (options.revealGrade) {
      const g = gradeAnswer(extracted, question)
      return {
        recordedAnswer: extracted,
        tone: g.isCorrect ? 'ok' : 'warn',
        output: g.isCorrect
          ? `${ctxPrefix}manifest.yaml applied (${target})\n✓ [채점 통과] ${g.feedback}`
          : `${ctxPrefix}manifest.yaml applied (${target})\n⚠ [점검 필요] ${g.feedback}`,
      }
    }
    return {
      recordedAnswer: extracted,
      tone: needsCtxWarning ? 'warn' : 'ok',
      output: `${ctxPrefix}manifest.yaml applied (${target}) — 답안이 자동 저장되었습니다.`,
    }
  }

  const ns = extractNamespace(question)
  const target = extractTargetName(question)

  // 조회/진단 명령 모의 출력 (답안으로 덮어쓰지 않고 상태 탐색 지원 — 단, 문항 자체가 get/logs/auth 조회 명령을 요구하면 답안으로 기록!)
  const answerIsReadOnly =
    question.type === 'cli-command' &&
    /^(?:kubectl|k)\s+(?:get|describe|logs|top|auth|explain|rollout\s+history|rollout\s+status|config)\b/.test(
      question.answers[0] ?? '',
    )

  const isReadInspect =
    !answerIsReadOnly &&
    /^(?:kubectl\s+(?:get|describe|logs|top|rollout\s+history|rollout\s+status|explain)|systemctl\s+status|journalctl|crictl\s+ps|helm\s+list)\b/.test(
      norm,
    )

  if (isReadInspect) {
    if (norm.startsWith('kubectl get node')) {
      const broken = question.category === 'cka-troubleshoot' && /노드|NotReady|kubelet/i.test(question.prompt)
      return {
        tone: needsCtxWarning ? 'warn' : 'normal',
        output: `${ctxPrefix}NAME           STATUS     ROLES           AGE   VERSION\ncontrolplane   Ready      control-plane   14d   v1.32.1\nworker-01      Ready      <none>          14d   v1.32.1\nworker-02      ${broken ? 'NotReady' : 'Ready   '}   <none>          14d   v1.32.1`,
      }
    }
    if (norm.startsWith('kubectl rollout history')) {
      return {
        tone: needsCtxWarning ? 'warn' : 'normal',
        output: `${ctxPrefix}deployment.apps/${target}\nREVISION  CHANGE-CAUSE\n1         initial release\n2         verified stable revision\n3         latest rollout (failing)`,
      }
    }
    if (norm.startsWith('kubectl get ')) {
      return {
        tone: needsCtxWarning ? 'warn' : 'normal',
        output: `${ctxPrefix}NAMESPACE   NAME            READY   STATUS    AGE\n${ns.padEnd(11)} ${target.padEnd(15)} 1/1     Running   12m`,
      }
    }
    if (norm.startsWith('kubectl describe ') || norm.startsWith('kubectl logs ')) {
      return {
        tone: needsCtxWarning ? 'warn' : 'normal',
        output: `${ctxPrefix}Name:         ${target}\nNamespace:    ${ns}\nLabels:       app=${target}\nEvents:       지문의 조건과 설정값을 확인한 뒤 조치 명령을 실행하세요.`,
      }
    }
    if (norm.startsWith('systemctl status kubelet')) {
      return {
        tone: 'warn',
        output: '○ kubelet.service - kubelet: The Kubernetes Node Agent\n   Active: inactive (dead) — 설정 파일 또는 서비스 상태를 확인하세요.',
      }
    }
    return {
      tone: needsCtxWarning ? 'warn' : 'normal',
      output: `${ctxPrefix}[조회 완료] (${norm}) — 확인한 정보를 바탕으로 최종 조치 명령을 입력하세요.`,
    }
  }

  // CLI 답안으로 기록
  if (question.type === 'cli-command' || question.type === 'short-answer') {
    if (options.revealGrade) {
      const g = gradeAnswer(expanded, question)
      return {
        recordedAnswer: expanded,
        tone: g.isCorrect ? 'ok' : 'warn',
        output: g.isCorrect
          ? `${ctxPrefix}✓ [채점 통과] ${g.feedback}`
          : `${ctxPrefix}⚠ [다시 확인] ${g.feedback}`,
      }
    }
    return {
      recordedAnswer: expanded,
      tone: needsCtxWarning ? 'warn' : 'ok',
      output: `${ctxPrefix}[실행 기록됨] 이 명령이 현재 문항의 최종 답안으로 자동 저장되었습니다.`,
    }
  }

  return {
    tone: 'warn',
    output: `${ctxPrefix}YAML 작성 문항입니다. 우측 'YAML Editor' 탭에서 매니페스트를 완성한 뒤 'kubectl apply -f manifest.yaml'을 실행하세요.`,
  }
}
