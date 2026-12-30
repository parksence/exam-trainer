// CKA 실습 스크립트를 실제 kind 클러스터에서 한 줄씩 모두 실행하고, 출력이 설명과 같은지 확인한다.
// 오래 걸리고 Docker가 필요해 CI에서는 돌리지 않는다.
//   pnpm verify:cka-labs                 전체 실행. 클러스터를 함께 쓰고 실습마다 정리한다
//   pnpm verify:cka-labs --fresh         실습마다 클러스터를 새로 만든다
//   pnpm verify:cka-labs cka-net-01 …    고른 실습만 실행
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CKA } from '../src/data/tracks/cka/index.ts'
import { blankLabels, fillBlanks } from '../src/lib/blanks.ts'

const CLUSTER = 'cka-lab'
const NODE = `${CLUSTER}-control-plane`
const CREATE = `kind create cluster --name ${CLUSTER}`
const DELETE = `kind delete cluster --name ${CLUSTER}`
const STEP_TIMEOUT = 300_000

// ---------- 실습마다 확인할 것 ----------

/** 0으로 끝나야 하는 명령. text가 든 명령을 순서대로 찾아 출력을 비교한다. */
const ok = (text, output) => ({ text, output, fails: false })
/** 일부러 실패를 보여 주는 명령. 0이 아닌 값으로 끝나고 출력이 맞아야 한다. */
const fails = (text, output) => ({ text, output, fails: true })

const PENDING = (reason) => ok('describe pod', new RegExp(`FailedScheduling.*${reason}`, 's'))

const CHECKS = {
  'cka-ts-01': [ok('get pod api', /api\s+0\/1\s+CrashLoopBackOff\s+[1-9]/), ok('--previous', /^db connection refused$/m)],
  'cka-ts-02': [ok('describe pod report', /Reason:\s+OOMKilled\s+Exit Code:\s+137/)],
  'cka-ts-04': [ok('get pod api', /CreateContainerConfigError/), ok('kubectl logs', /^level=info$/m)],
  'cka-ts-05': [PENDING('Insufficient cpu'), ok('describe node', /Allocated resources[\s\S]*cpu\s+\d+m/)],
  'cka-ts-06': [PENDING("didn't match Pod's node affinity/selector"), ok('wait pod/fast', /condition met/)],
  'cka-ts-07': [PENDING('untolerated taint'), ok('NoSchedule-', /untainted/), ok('wait pod/web', /condition met/)],
  'cka-ts-08': [ok('wait pod/legacy-api', /condition met/), ok('get pod legacy-api', /1\/1\s+Running\s+0\s/)],
  'cka-ts-09': [
    ok('get pod web', /0\/1\s+Running\s+0\s/),
    ok('describe pod web', /Readiness probe failed: HTTP probe failed with statuscode: 404/),
    ok('endpointslices', /^false$/),
  ],
  'cka-ts-10': [ok('get nodes', /NotReady/), ok('enable --now', /.*/), ok('condition=Ready ', /condition met/)],
  'cka-ts-11': [
    ok('get pods', /coredns.*Running/),
    ok('kubectl logs', /CoreDNS-/),
    ok('get service', /kube-dns\s+ClusterIP/),
    ok('nslookup', /Name:\s+kubernetes\.default\.svc\.cluster\.local/),
  ],
  'cka-ts-12': [
    ok('component=kube-scheduler', /kube-scheduler.*0\/1/),
    ok('get pod web', /web\s+0\/1\s+Pending/),
    ok('wait pod/web', /condition met/),
  ],
  'cka-ts-13': [
    ok('grep -E', /client-ca-file=\/etc\/kubernetes\/pki\/ca\.crt[\s\S]*etcd-servers=https:\/\/127\.0\.0\.1:2379[\s\S]*secure-port=6443/),
    ok('hostPath', /path: \/etc\/kubernetes\/pki/),
    ok('crictl ps', /Running\s+kube-apiserver/),
  ],
  'cka-ts-14': [ok('crictl ps -a', /kube-apiserver/), ok('crictl logs', /\S/)],
  'cka-ts-15': [ok('check-expiration', /apiserver-etcd-client/), ok('openssl', /^notAfter=/m)],
  'cka-ts-16': [
    ok('"tier":"frontend"', /patched/),
    ok('get endpointslices', /<unset>/),
    ok('--show-labels', /Running.*app=web/),
    ok('"tier":null', /patched/),
    ok('get endpointslices', /\s80\s+10\.244\./),
  ],
  'cka-ts-17': [
    fails('kubectl run t1', /can't connect.*Connection refused/),
    ok('patch service', /patched/),
    ok('kubectl run t2', /^ok$/m),
  ],
  'cka-arch-01': [ok('can-i list', /^yes$/m), fails('can-i delete', /^no$/m)],
  'cka-arch-02': [ok('-n staging --as', /^yes$/m), fails('-n default --as', /^no$/m)],
  'cka-arch-03': [
    fails('can-i create', /^no$/m),
    ok('can-i create', /^yes$/m),
    ok('can-i --list', /Resources/),
  ],
  'cka-arch-04': [ok('-o yaml', /roleRef:[\s\S]*name: node-reader[\s\S]*kind: ServiceAccount/), ok('can-i', /^yes$/m)],
  'cka-arch-06': [
    fails('kubectl drain', /cannot delete DaemonSet-managed Pods/),
    ok('--ignore-daemonsets', /drained/),
    ok('get nodes,pods', /SchedulingDisabled[\s\S]*pod\/web-.*Pending/),
    ok('uncordon', /uncordoned/),
    ok('rollout status', /successfully rolled out/),
  ],
  'cka-arch-08': [ok('token list', /TOKEN/), ok('--print-join-command', /^kubeadm join \S+:6443 --token \S+ --discovery-token-ca-cert-hash sha256:/m)],
  'cka-arch-09': [ok('snapshot save', /Snapshot saved at/), ok('snapshot status', /TOTAL KEYS/)],
  'cka-arch-11': [ok('data-dir', /--data-dir=\/var\/lib\/etcd/), ok('volumeMounts', /mountPath: \/var\/lib\/etcd/)],
  'cka-arch-12': [
    ok('upgrade --install', /STATUS: deployed/),
    ok('helm list', /metrics-server-3\.13\.1/),
    ok('rollout status', /successfully rolled out/),
    ok('top nodes', new RegExp(`${NODE}\\s+\\d+m`)),
  ],
  'cka-arch-13': [ok('grep -n', /kind: Deployment[\s\S]*replicas: 3/), ok('apply -f demo.yaml', /deployment\.apps\/\S+ created/), ok('helm list', /^NAME[^\n]*\n?$/)],
  'cka-arch-14': [ok('/etc/cni/net.d', /10-kindnet\.conflist/), ok('get daemonset', /kindnet/), ok('get nodes', /containerd:\/\//)],
  'cka-arch-15': [ok('kubectl kustomize', /name: stg-web-v2[\s\S]*namespace: staging[\s\S]*image: nginx:1\.27/), ok('get deployments', /^stg-web-v2\s/m)],
  'cka-net-01': [
    ok('kubectl run before', /5432\) open/),
    ok('kubectl run ok', /5432\) open/),
    fails('kubectl run blocked', /timed out/),
  ],
  'cka-net-02': [
    ok('kubectl run before', /Welcome to nginx/),
    ok('nslookup', /Name:\s+web\.secure\.svc\.cluster\.local/),
    fails('wget', /timed out/),
  ],
  'cka-net-04': [ok('--dry-run=client', /pathType: Prefix/), ok('describe ingress', /\/api\s+api:8080/)],
  'cka-net-05': [ok('jsonpath', /^Prefix$/)],
  'cka-net-06': [ok('get service', /NodePort.*80:3\d{4}\/TCP/), ok('kubectl run t1', /^web-\S+-\S+/m)],
  'cka-net-07': [ok('nslookup', /Name:\s+db\.prod\.svc\.cluster\.local/), ok('resolv.conf', /search dev\.svc\.cluster\.local svc\.cluster\.local cluster\.local/)],
  'cka-net-08': [ok('get gateway', /edge\s+nginx\s+Unknown/), ok('kubectl explain', /certificateRefs/)],
  'cka-net-09': [ok('get httproute', /shop-api\s+\["shop\.example\.com"\]/), ok('kubectl explain', /PathPrefix/)],
  'cka-net-10': [ok('get httproute', /^web-v1=90\nweb-v2=10$/m)],
  'cka-net-11': [ok('describe httproute', /Headers:\s+Name:\s+X-Env\s+Type:\s+Exact\s+Value:\s+canary/), ok('kubectl explain', /RegularExpression/)],
  'cka-net-12': [
    ok('api-resources', /^(?!.*httproutes)/s),
    ok('api-resources', /gatewayclasses[\s\S]*gateways[\s\S]*httproutes/),
    ok('get crd', /gateways\.gateway\.networking\.k8s\.io/),
  ],
  'cka-wl-01': [ok('rollout history', /\n1\s[\s\S]*\n2\s[\s\S]*\n3\s/), ok('rollout undo', /rolled back/), ok('rollout status', /successfully rolled out/)],
  'cka-wl-02': [ok('get deployment', /nginx:1\.26,redis:7/), ok('rollout status', /successfully rolled out/), ok('get deployment', /nginx:1\.27,redis:7/)],
  'cka-wl-03': [ok('base64 -d', /^S3cret-pw$/)],
  'cka-wl-04': [ok('kubectl exec', /^info\npassword\nS3cret-pw$/)],
  'cka-wl-05': [ok('get hpa', /cpu: <unknown>\/60%, memory: <unknown>\/500Mi\s+2\s+10/), ok('describe hpa', /\S/)],
  'cka-wl-06': [PENDING("didn't match Pod's node affinity/selector"), ok('wait pod/cache', /condition met/)],
  'cka-wl-07': [ok('rollout status daemonset', /successfully rolled out/), ok('get pods -A', /web\s+0\/1\s+Pending[\s\S]*log-agent-\S+\s+1\/1\s+Running/)],
  'cka-wl-08': [ok('get pod api', /2\/2\s+Running/), ok('kubectl logs', /shipping/)],
  'cka-st-01': [ok('get storageclass', /standard \(default\).*WaitForFirstConsumer/), ok('describe pvc', /Status:\s+Pending[\s\S]*WaitForFirstConsumer/)],
  'cka-st-02': [ok('get pv', /2Gi\s+RWO\s+Retain\s+Available/), ok('wait pvc/data', /condition met/), ok('get pv', /Retain\s+Released/)],
  'cka-st-03': [ok('get pv,pvc', /pv-logs[\s\S]*persistentvolumeclaim\/logs\s+Bound\s+pv-logs\s+5Gi\s+RWX/)],
  'cka-st-04': [
    ok('get storageclass', /fast\s+ebs\.csi\.aws\.com\s+Retain\s+WaitForFirstConsumer\s+true[\s\S]*standard \(default\)/),
    ok('get storageclass', /fast \(default\)[\s\S]*standard\s+rancher/),
  ],
  'cka-st-05': [ok('delete pod', /deleted/), ok('cat /usr/share', /^hello$/)],
}

/** 노드나 컨트롤 플레인을 건드려, 정리하는 대신 클러스터를 새로 만들어야 하는 실습 */
const DISRUPTIVE = new Set(['cka-ts-06', 'cka-ts-10', 'cka-ts-12', 'cka-arch-06', 'cka-arch-09', 'cka-wl-06', 'cka-wl-07', 'cka-st-04'])

// ---------- 명령 실행 ----------

const root = mkdtempSync(join(tmpdir(), 'cka-labs-'))
// 원래 쓰던 kubeconfig와 Helm 설정은 건드리지 않는다.
const env = {
  ...process.env,
  KUBECONFIG: join(root, 'kubeconfig'),
  KUBECACHEDIR: join(root, 'kube-cache'),
  HELM_CONFIG_HOME: join(root, 'helm-config'),
  HELM_CACHE_HOME: join(root, 'helm-cache'),
  HELM_DATA_HOME: join(root, 'helm-data'),
}
const running = new Set()

function sh(command, { cwd = root, timeout = STEP_TIMEOUT } = {}) {
  return new Promise((resolve) => {
    // 파이프 앞쪽의 실패도 알 수 있게 한다. 묶음으로 띄워 시간이 지나면 자식까지 함께 끝낸다.
    const child = spawn('bash', ['-o', 'pipefail', '-c', command], { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    running.add(child)
    let stdout = ''
    let stderr = ''
    let timedOut = false
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.on('data', (d) => (stderr += d))
    const timer = setTimeout(() => {
      timedOut = true
      process.kill(-child.pid, 'SIGKILL')
    }, timeout)
    child.on('error', (error) => (stderr += error.message))
    child.on('close', (code) => {
      clearTimeout(timer)
      running.delete(child)
      // 141은 head처럼 먼저 끝난 명령 때문에 앞쪽이 멈춘 것이라 실패가 아니다.
      resolve({ code: timedOut ? 'timeout' : code === 141 ? 0 : code, stdout, output: `${stdout}\n${stderr}`.trim() })
    })
  })
}

async function must(command, options) {
  const result = await sh(command, options)
  if (result.code !== 0) throw new Error(`${command.split('\n')[0]}\n${result.output}`)
  return result.stdout
}

// ---------- 준비 상태 ----------

async function preflight() {
  const tools = [
    ['Docker', 'docker info', 'Docker를 설치하고 실행하세요. macOS에서 Colima를 쓰면 `colima start`를 실행합니다'],
    ['kind', 'kind version', 'https://kind.sigs.k8s.io/ 를 보고 설치하세요. NetworkPolicy 실습에는 0.24 이상이 필요합니다'],
    ['kubectl', 'kubectl version --client', 'https://kubernetes.io/docs/tasks/tools/ 를 보고 설치하세요'],
    ['helm', 'helm version', 'https://helm.sh/docs/intro/install/ 을 보고 설치하세요'],
  ]
  const problems = []
  for (const [name, command, help] of tools) {
    if ((await sh(command, { timeout: 20_000 })).code !== 0) problems.push(`- ${name}: 설치되지 않았거나 실행 중이 아닙니다. ${help}.`)
  }
  if (problems.length > 0) return problems
  // 사용자가 연습 중인 클러스터를 지우지 않는다.
  if ((await must('kind get clusters')).split('\n').includes(CLUSTER)) {
    return [`- ${CLUSTER} 클러스터가 이미 있습니다. 필요 없으면 \`${DELETE}\`로 지운 뒤 다시 실행하세요.`]
  }
  return []
}

// ---------- 클러스터 상태 ----------

let created = false
let baseline

const SKIP_TYPES = /^(events|leases|endpoints|endpointslices|componentstatuses|controllerrevisions|apiservices)(\.|$)|\.metrics\.k8s\.io$/
const FIELDS = '{range .items[*]}{.apiVersion}|{.kind}|{.metadata.namespace}|{.metadata.name}|{.metadata.ownerReferences[0].kind}{"\\n"}{end}'

/** 클러스터에 있는 모든 오브젝트. kube-system의 파드는 이름이 바뀔 수 있어 뺀다. */
async function listObjects() {
  const types = (await must('kubectl api-resources --verbs=list,delete -o name')).trim().split('\n').filter((t) => !SKIP_TYPES.test(t))
  const text = await must(`kubectl get ${types.join(',')} -A -o jsonpath='${FIELDS}'`)
  return text.trim().split('\n').filter((line) => !/^v1\|Pod\|kube-system\|/.test(line))
}

/** 오브젝트 목록에 나타나지 않는 상태: 노드의 라벨과 테인트, 기본 StorageClass, 정적 파드, 노드의 디렉토리 */
const fingerprint = async () =>
  [
    await must(`kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.labels}{.spec.taints}{.spec.unschedulable}{end}'`),
    await must(`kubectl get storageclass -o jsonpath='{.items[*].metadata.annotations}'`),
    await must(`docker exec ${NODE} sh -c 'md5sum /etc/kubernetes/manifests/*; ls /mnt'`),
  ].join('\n')

async function deleteCluster() {
  if (!created) return
  created = false
  await must(DELETE)
}

/** 실습의 첫 줄을 그대로 실행한다. 준비를 기다리는 것도 실습에 적힌 옵션만 쓴다. */
async function createCluster(command) {
  created = true
  await must(command, { timeout: 600_000 })
  baseline = undefined
}

/** 실습이 만든 것을 모두 지운다. 처음 상태로 돌아가지 않으면 false. */
async function cleanUp() {
  const known = new Set(baseline.objects)
  await must(`docker exec ${NODE} rm -rf /mnt/data /mnt/logs`)
  // 서비스가 없는 APIService가 남으면 네임스페이스 삭제가 끝나지 않는다. 자동으로 관리되는 것은 목록에서 빼므로 여기서 지운다.
  await must(`kubectl delete apiservices -l '!kube-aggregator.kubernetes.io/automanaged'`)
  let left = []
  const until = Date.now() + 90_000
  while (Date.now() < until) {
    left = (await listObjects()).filter((line) => !known.has(line))
    if (left.length === 0) return (await fingerprint()) === baseline.state
    const rows = left.map((line) => line.split('|'))
    const gone = new Set(rows.filter(([, kind]) => kind === 'Namespace').map((r) => r[3]))
    const targets = rows.filter(([, , namespace, , owner]) => !owner && !gone.has(namespace))
    // 종료 신호를 무시하는 컨테이너가 있어 유예 시간(30초)을 줄인다.
    for (const namespace of new Set(['default', ...gone])) {
      if (rows.some((r) => r[2] === namespace && r[1] === 'Pod')) await sh(`kubectl delete pods --all -n ${namespace} --grace-period=1 --wait=false`)
    }
    // CRD를 먼저 지우면 그 종류의 오브젝트를 지울 수 없으므로 마지막에 지운다.
    for (const last of [false, true]) {
      await Promise.all(
        targets
          .filter(([, kind]) => (kind === 'CustomResourceDefinition') === last)
          .map(([apiVersion, kind, namespace, name]) => {
            const [group, version] = apiVersion.includes('/') ? apiVersion.split('/') : ['', apiVersion]
            const type = group ? `${kind}.${version}.${group}` : kind
            return sh(`kubectl delete ${type} ${name} ${namespace ? `-n ${namespace}` : ''} --ignore-not-found --timeout=30s`)
          }),
      )
    }
    await sh('sleep 1')
  }
  console.log(`    정리하지 못해 클러스터를 새로 만듭니다: ${left.slice(0, 3).join(', ')}`)
  return false
}

// ---------- 실습 실행 ----------

/** 스크립트를 명령 단위로 나눈다. heredoc은 한 명령으로 묶고 주석은 뺀다. */
function splitCommands(script) {
  const lines = script.split('\n')
  const commands = []
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(#|$)/.test(lines[i])) continue
    const end = /<<'(\w+)'/.exec(lines[i])?.[1]
    const start = i
    if (end) while (lines[i] !== end) if (++i >= lines.length) throw new Error(`heredoc이 ${end}로 끝나지 않습니다`)
    commands.push(lines.slice(start, i + 1).join('\n'))
  }
  return commands
}

/** 정답을 채운 YAML */
const completed = (q) =>
  q.type === 'yaml-blank' ? fillBlanks(q.code.content, q.answers[0].split(',').map((a) => a.trim())) : q.code.content.replace('( ? )', q.answers[0])

const verifiedYaml = new Set()

async function runLab(q) {
  const checks = [...(CHECKS[q.id] ?? [])]
  if (checks.length === 0) throw new Error('확인할 내용이 CHECKS에 없습니다')
  const [create, ...steps] = splitCommands(q.localLab)
  if (!create.startsWith(CREATE) || steps.at(-1) !== DELETE) throw new Error('클러스터를 만들고 지우는 줄이 다릅니다')
  // 줄마다 따로 실행하므로 셸 상태를 바꾸는 명령은 쓸 수 없고, 입력을 기다리는 명령은 붙여 넣은 다음 줄을 삼킨다.
  for (const step of steps) {
    if (/^(cd|export|alias|set|source)\b|^\w+=/.test(step)) throw new Error(`셸 상태를 바꾸는 명령입니다: ${step}`)
    if (/^kubectl .*?(\s-it?\b|\s-ti\b|--stdin|--watch\b|\s-w\b)/.test(step.split(' -- ')[0])) throw new Error(`입력을 기다리거나 끝나지 않는 명령입니다: ${step}`)
  }

  if (!created) await createCluster(create)
  const cwd = join(root, q.id)
  mkdirSync(cwd)
  const file = q.type === 'yaml-blank' && /kubectl apply -f (\S+\.yaml)$/m.exec(q.localLab)?.[1]
  if (file) {
    const source = completed(q)
    if (blankLabels(source).length > 0) throw new Error('채우지 못한 빈칸이 있습니다')
    writeFileSync(join(cwd, file), `${source}\n`)
  }
  for (const [i, step] of steps.slice(0, -1).entries()) {
    const { code, output } = await sh(step, { cwd })
    const check = checks[0] && step.includes(checks[0].text) ? checks.shift() : undefined
    const problem =
      check?.fails && code === 0
        ? '실패해야 하는 명령이 성공했습니다'
        : !check?.fails && code !== 0
          ? `명령이 실패했습니다 (${code})`
          : check && !check.output.test(output)
            ? `출력이 설명과 다릅니다 (기대 ${check.output})`
            : undefined
    if (problem) throw new Error(`${problem}\n      $ ${step.split('\n')[0]}\n${output.replace(/^/gm, '      ')}`)
    // 준비를 확인하는 첫 명령까지 끝나야 처음 상태로 볼 수 있다.
    if (i === 0) baseline ??= { objects: await listObjects(), state: await fingerprint() }
    if (file && step === `kubectl apply -f ${file}`) verifiedYaml.add(q.id)
  }
  if (checks.length > 0) throw new Error(`확인할 명령이 스크립트에 없습니다: ${checks[0].text}`)
  return steps.length - 1
}

/** 실습에서 적용하지 않은 YAML은 API 서버의 dry-run으로 확인한다. */
async function verifyRemainingYaml(questions) {
  for (const q of questions) {
    if (verifiedYaml.has(q.id)) continue
    const path = join(root, `${q.id}.yaml`)
    const source = completed(q)
    writeFileSync(path, `${source}\n`)
    for (const [, namespace] of source.matchAll(/^ {2}namespace: (\S+)$/gm)) {
      if ((await sh(`kubectl get namespace ${namespace}`)).code === 0) continue
      await must(`kubectl create namespace ${namespace}`)
      await must(`kubectl wait serviceaccount/default -n ${namespace} --for=create --timeout=60s`)
    }
    const { code, output } = await sh(`kubectl apply --dry-run=server --validate=strict -f '${path}'`)
    if (code === 0) verifiedYaml.add(q.id)
    else errors.push(`${q.id} YAML: ${output}`)
  }
}

// ---------- 시작 ----------

const errors = []
const started = Date.now()
const seconds = (from) => `${Math.round((Date.now() - from) / 1000)}초`

async function finish() {
  await deleteCluster().catch((error) => errors.push(`클러스터 삭제: ${error.message}`))
  rmSync(root, { recursive: true, force: true })
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    console.error('\n중단했습니다. 임시 클러스터를 지웁니다.')
    for (const child of running) process.kill(-child.pid, 'SIGKILL')
    await finish()
    process.exit(130)
  })
}

const args = process.argv.slice(2).filter((a) => a !== '--')
const fresh = args.includes('--fresh')
const only = args.filter((a) => a !== '--fresh')
const all = CKA.questions.filter((q) => q.localLab)
const unknown = only.filter((id) => !all.some((q) => q.id === id))
const problems = unknown.length > 0 ? [`- 실습이 없는 문항입니다: ${unknown.join(', ')}`] : await preflight()
if (problems.length > 0) {
  console.error(`실습을 검증할 수 없습니다.\n${problems.join('\n')}`)
  rmSync(root, { recursive: true, force: true })
  process.exit(1)
}

// 클러스터를 새로 만들어야 하는 실습은 뒤로 미뤄 받은 이미지를 오래 쓴다.
const labs = all
  .filter((q) => only.length === 0 || only.includes(q.id))
  .sort((a, b) => Number(DISRUPTIVE.has(a.id)) - Number(DISRUPTIVE.has(b.id)))
console.log(`CKA 실습 ${labs.length}개를 kind 클러스터 ${CLUSTER}에서 실행합니다${fresh ? ' (실습마다 새 클러스터)' : ''}.`)
let passed = 0
let clusters = 0
try {
  for (const [i, q] of labs.entries()) {
    const from = Date.now()
    const label = `[${String(i + 1).padStart(2)}/${labs.length}] ${q.id}`
    const isNew = !created
    if (isNew) clusters += 1
    let clean = false
    try {
      const count = await runLab(q)
      passed += 1
      console.log(`${label} 통과 (명령 ${count}개, ${seconds(from)}${isNew ? ', 새 클러스터' : ''})`)
      clean = !fresh && !DISRUPTIVE.has(q.id) && (await cleanUp())
    } catch (error) {
      errors.push(`${q.id}: ${error.message}`)
      console.log(`${label} 실패 (${seconds(from)})\n    ${error.message}`)
    }
    if (!clean) await deleteCluster()
  }
  const yamls = CKA.questions.filter(
    (q) => q.code?.language === 'yaml' && !q.code.content.includes('kind: Kustomization') && (only.length === 0 || only.includes(q.id)),
  )
  if (yamls.some((q) => !verifiedYaml.has(q.id))) {
    if (!created) {
      const steps = splitCommands(all[0].localLab)
      await createCluster(steps[0])
      await must(steps[1])
      clusters += 1
    }
    await verifyRemainingYaml(yamls)
  }
  console.log(`\nYAML API 서버 검증: ${yamls.filter((q) => verifiedYaml.has(q.id)).length}/${yamls.length}`)
} catch (error) {
  errors.push(error.message)
} finally {
  await finish()
}
console.log(`실습 실행: ${passed}/${labs.length} 통과 (클러스터 ${clusters}개, ${seconds(started)})`)
if (errors.length > 0) {
  console.error(`\n오류 ${errors.length}건\n${errors.map((e) => `- ${e}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log('오류 0건')
}
