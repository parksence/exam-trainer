import { buildQuestions } from './build.ts'

const DEBUG_SERVICE = 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/'
const PROBES =
  'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/'

/** 트러블슈팅 18문항 (30%) */
export const TROUBLESHOOT = buildQuestions('cka-troubleshoot', [
  {
    id: 'cka-ts-01',
    sub: 'cka-debug',
    kind: 'cli',
    level: 1,
    title: '재시작한 컨테이너의 직전 로그',
    prompt:
      'payments 네임스페이스의 파드 api는 컨테이너가 app과 sidecar 두 개이다. app 컨테이너가 CrashLoopBackOff 상태로 재시작을 반복한다. 재시작하기 직전에 종료된 app 컨테이너의 로그를 출력하는 kubectl 명령을 쓰시오.',
    answers: ['kubectl logs api -c app -n payments --previous', 'kubectl logs api app -n payments --previous'],
    hints: ['지금 떠 있는 컨테이너가 아니라 바로 앞 컨테이너의 기록이 필요하다.', '네임스페이스, 컨테이너 이름, 직전 인스턴스를 고르는 플래그가 하나씩 필요하다.'],
    explanation:
      '컨테이너가 재시작하면 kubectl logs는 새로 뜬 컨테이너의 로그만 보여 준다. 종료된 직전 컨테이너의 로그는 --previous(-p)로 본다. 컨테이너가 여러 개인 파드에서는 -c로 이름을 지정한다. 로그가 비어 있으면 kubectl describe pod의 Last State에서 종료 코드와 이유(OOMKilled 등)를 확인한다.',
    docs: ['Debug Running Pods', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/', 'logs previous'],
    lab: `kubectl create namespace payments
# 메시지를 남기고 바로 종료하는 컨테이너를 띄운다
kubectl run api -n payments --image=busybox:1.36 -- sh -c 'echo db connection refused; exit 1'
# 다시 시작했다가 또 종료될 때까지 기다린다
kubectl wait pod/api -n payments --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CrashLoopBackOff --timeout=120s
kubectl get pod api -n payments
# 이 파드는 컨테이너가 하나이고 이름이 파드와 같은 api이다
kubectl logs api -c api -n payments --previous`,
    tags: ['kubectl logs', 'CrashLoopBackOff', '트러블슈팅'],
  },
  {
    id: 'cka-ts-02',
    sub: 'cka-debug',
    kind: 'short',
    level: 1,
    title: '종료 코드 137의 이유 읽기',
    prompt:
      '파드 report가 재시작을 반복한다. 다음은 kubectl describe pod report의 일부이다. 컨테이너가 메모리 제한을 넘겨 커널이 강제로 종료했을 때 ( ? )에 표시되는 이유(Reason)를 쓰시오.',
    code: {
      language: 'bash',
      content: `State:          Waiting
  Reason:       CrashLoopBackOff
Last State:     Terminated
  Reason:       ( ? )
  Exit Code:    137
Restart Count:  6
Limits:
  memory:  128Mi`,
    },
    answers: ['OOMKilled', 'OOM Killed'],
    hints: ['메모리가 부족하다는 뜻의 영어 약자로 시작한다.', '137은 128에 SIGKILL의 번호 9를 더한 값이다.'],
    explanation:
      '컨테이너가 resources.limits.memory를 넘기면 커널이 SIGKILL로 프로세스를 종료하고 이유가 OOMKilled로 남는다. State의 CrashLoopBackOff는 재시작을 기다리는 상태일 뿐이고 실제 원인은 Last State에 있다. 메모리 제한을 올리거나 애플리케이션의 메모리 사용을 줄여야 한다. CPU 제한을 넘긴 컨테이너는 종료되지 않고 느려진다.',
    docs: ['Assign Memory Resources to Containers and Pods', 'https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/', 'exceed a container memory limit OOMKilled'],
    steps: [
      { line: 2, title: '지금 상태', state: 'CrashLoopBackOff', note: '재시작 간격을 늘리며 기다리는 중이라는 뜻이고 원인은 아니다' },
      { line: 5, title: '종료 코드', state: '137 = 128 + 9', note: '9번 신호 SIGKILL로 강제 종료되었다' },
      { line: 8, title: '메모리 제한', state: '128Mi', note: '이 값을 넘긴 순간 종료되었다' },
      { line: 4, title: '이유', state: 'OOMKilled' },
    ],
    lab: `# 제한보다 많은 메모리를 쓰는 파드를 띄운다
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: report
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: [sh, -c, "tail /dev/zero"]
      resources:
        limits:
          memory: 32Mi
EOF
kubectl wait pod/report --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled --timeout=120s
kubectl describe pod report | grep -A 4 'Last State'`,
    tags: ['OOMKilled', '메모리 제한', '트러블슈팅'],
  },
  {
    id: 'cka-ts-03',
    sub: 'cka-debug',
    kind: 'short',
    level: 2,
    title: '비공개 레지스트리에서 이미지를 못 받을 때',
    prompt:
      '파드가 ImagePullBackOff 상태이고 이벤트가 다음과 같다. 이미지 이름과 태그는 맞다. 레지스트리 자격 증명이 든 Secret regcred는 이미 같은 네임스페이스에 만들어 두었다. 파드가 이 Secret으로 이미지를 받게 하려면 파드의 spec 바로 아래에 어떤 필드를 추가해야 하는지 필드 이름을 쓰시오.',
    code: {
      language: 'bash',
      content: `Warning  Failed   kubelet  Failed to pull image "registry.example.com/team/api:1.4":
         failed to authorize: 401 Unauthorized
Warning  Failed   kubelet  Error: ErrImagePull
Warning  Failed   kubelet  Error: ImagePullBackOff`,
    },
    answers: ['imagePullSecrets', 'spec.imagePullSecrets'],
    hints: ['컨테이너마다 적는 필드가 아니라 파드 전체에 적용되는 목록이다.', '이미지, 받기, 비밀을 뜻하는 영어 단어를 이어 쓴 이름이다.'],
    explanation:
      '401 Unauthorized는 이미지가 없는 것이 아니라 인증에 실패했다는 뜻이다. docker-registry 유형의 Secret을 만들고 spec.imagePullSecrets에 name으로 적는다. Secret은 파드와 같은 네임스페이스에 있어야 한다. 이름이나 태그가 틀렸을 때는 이벤트에 not found가 나오므로 메시지를 먼저 읽는다.',
    docs: ['Pull an Image from a Private Registry', 'https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/', 'private registry regcred'],
    steps: [
      { line: 4, title: '상태 확인', state: 'ImagePullBackOff', note: '이미지를 받지 못해 재시도 간격을 늘리는 중이다' },
      { line: 2, title: '메시지에서 원인 찾기', state: '401 Unauthorized', note: 'not found가 아니므로 이름이 아니라 인증 문제이다' },
      { title: '파드에 자격 증명 연결', state: 'imagePullSecrets: [{ name: regcred }]' },
    ],
    tags: ['ImagePullBackOff', 'Secret', '트러블슈팅'],
  },
  {
    id: 'cka-ts-04',
    sub: 'cka-debug',
    kind: 'cli',
    level: 2,
    title: 'CreateContainerConfigError 해결하기',
    prompt:
      'prod 네임스페이스의 파드가 CreateContainerConfigError 상태이고, 이벤트에 Error: configmap "app-config" not found가 나온다. 파드는 이 ConfigMap의 LOG_LEVEL 키를 환경 변수로 읽는다. LOG_LEVEL 값이 info인 ConfigMap을 만드는 kubectl 명령을 한 줄로 쓰시오.',
    answers: ['kubectl create configmap app-config --from-literal=LOG_LEVEL=info -n prod'],
    hints: ['파드가 있는 네임스페이스에 만들어야 한다.', '파일 없이 키와 값을 명령줄에 바로 적는 플래그가 있다.'],
    explanation:
      'CreateContainerConfigError는 컨테이너가 참조하는 ConfigMap이나 Secret, 또는 그 안의 키가 없을 때 나온다. 이미지는 이미 받은 뒤의 단계이다. ConfigMap을 만들면 kubelet이 다시 시도하므로 파드를 지우지 않아도 컨테이너가 시작된다. ConfigMap은 네임스페이스마다 따로 있으므로 -n을 빠뜨리지 않는다.',
    docs: ['Configure a Pod to Use a ConfigMap', 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/', 'create configmap from-literal'],
    lab: `kubectl create namespace prod
kubectl apply -n prod -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: api
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: [sh, -c, "echo level=$LOG_LEVEL; sleep 3600"]
      env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: LOG_LEVEL
EOF
kubectl wait pod/api -n prod --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError --timeout=120s
kubectl get pod api -n prod
kubectl create configmap app-config --from-literal=LOG_LEVEL=info -n prod
kubectl wait pod/api -n prod --for=condition=Ready --timeout=120s
kubectl logs api -n prod`,
    tags: ['CreateContainerConfigError', 'ConfigMap', '트러블슈팅'],
  },
  {
    id: 'cka-ts-05',
    sub: 'cka-debug',
    kind: 'short',
    level: 3,
    title: 'Pending 파드가 뜰 수 있는 CPU 요청',
    prompt:
      '파드 batch는 CPU 600m를 요청하고 Pending 상태이다. 이벤트와 노드의 자원은 다음과 같다. 노드와 다른 파드는 그대로 두고 batch의 CPU 요청만 줄여 스케줄링되게 하려고 한다. 요청할 수 있는 가장 큰 값을 m 단위로 쓰시오. 메모리는 충분하고 batch에는 톨러레이션이 없다.',
    code: {
      language: 'bash',
      content: `0/3 nodes are available: 1 node(s) had untolerated taint
{node-role.kubernetes.io/control-plane: }, 2 Insufficient cpu.

NODE      Allocatable cpu   Allocated requests (cpu)
cp-1      2                 850m
worker-1  2                 1700m
worker-2  2                 1500m`,
    },
    answers: ['500m', '500', '0.5'],
    hints: ['테인트가 있는 노드는 남은 자원이 많아도 후보가 아니다.', '노드마다 할당 가능한 양에서 이미 잡힌 요청을 뺀다. CPU 1개는 1000m이다.'],
    explanation:
      '스케줄러는 실제 사용량이 아니라 요청(requests)의 합으로 자리를 계산한다. cp-1은 1150m가 남지만 테인트 때문에 제외되고, worker-1은 300m, worker-2는 500m가 남는다. 따라서 500m까지 요청하면 worker-2에 배치된다. 요청을 줄이는 대신 다른 파드의 요청을 줄이거나 노드를 늘려도 된다.',
    docs: ['Resource Management for Pods and Containers', 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/', 'insufficient cpu troubleshooting'],
    steps: [
      { line: 5, title: 'cp-1 제외', state: '2000m - 850m = 1150m', note: 'control-plane 테인트를 견디지 못해 후보에서 빠진다' },
      { line: 6, title: 'worker-1의 여유', state: '2000m - 1700m = 300m' },
      { line: 7, title: 'worker-2의 여유', state: '2000m - 1500m = 500m' },
      { title: '가장 큰 여유', state: 'max(300m, 500m) = 500m', note: '파드 하나는 노드 하나에 모두 들어가야 하므로 여유를 더하지 않는다' },
    ],
    lab: `# 노드보다 큰 CPU를 요청해 Pending을 만든다
kubectl run batch --image=nginx:1.27 --overrides='{"spec":{"containers":[{"name":"batch","image":"nginx:1.27","resources":{"requests":{"cpu":"500"}}}]}}'
kubectl wait pod/batch --for=condition=PodScheduled=false --timeout=60s
kubectl describe pod batch | tail -n 5
# 노드의 할당 가능한 양과 이미 잡힌 요청을 비교한다
kubectl describe node cka-lab-control-plane | grep -A 8 'Allocated resources'`,
    tags: ['Pending', '리소스 요청', '스케줄링'],
  },
  {
    id: 'cka-ts-06',
    sub: 'cka-debug',
    kind: 'cli',
    level: 1,
    title: 'nodeSelector에 맞는 노드가 없을 때',
    prompt:
      'nodeSelector로 disk=ssd를 지정한 파드가 Pending이고, 이벤트에 node(s) didn\'t match Pod\'s node affinity/selector가 나온다. 노드 worker-2에는 실제로 SSD가 달려 있지만 라벨이 없다. 파드를 고치지 않고 스케줄링되도록 worker-2에 라벨을 붙이는 kubectl 명령을 쓰시오.',
    answers: ['kubectl label node worker-2 disk=ssd'],
    hints: ['파드가 찾는 키와 값을 노드에 그대로 달아 준다.', '리소스 종류, 이름, 키=값의 순서로 쓴다.'],
    explanation:
      'nodeSelector는 노드의 라벨과 키와 값이 모두 같아야 통과한다. 라벨을 붙이면 스케줄러가 기다리던 파드를 다시 살펴 배치한다. 이미 다른 값의 라벨이 있으면 --overwrite가 필요하고, 라벨을 떼려면 disk-처럼 키 뒤에 빼기 기호를 붙인다. 지금 라벨은 kubectl get nodes --show-labels로 본다.',
    docs: ['Assign Pods to Nodes', 'https://kubernetes.io/docs/tasks/configure-pod-container/assign-pods-nodes/', 'add a label to a node nodeSelector'],
    lab: `kubectl run fast --image=nginx:1.27 --overrides='{"spec":{"nodeSelector":{"disk":"ssd"}}}'
kubectl wait pod/fast --for=condition=PodScheduled=false --timeout=60s
kubectl describe pod fast | tail -n 4
kubectl label node cka-lab-control-plane disk=ssd
kubectl wait pod/fast --for=condition=Ready --timeout=120s`,
    tags: ['Pending', 'nodeSelector', 'kubectl label'],
  },
  {
    id: 'cka-ts-07',
    sub: 'cka-debug',
    kind: 'cli',
    level: 2,
    title: '남아 있는 테인트 제거하기',
    prompt:
      '점검이 끝난 노드 worker-1에 maintenance=true:NoSchedule 테인트가 남아 있어 새 파드가 배치되지 않는다. 이 테인트를 제거하는 kubectl 명령을 쓰시오.',
    answers: [
      'kubectl taint nodes worker-1 maintenance=true:NoSchedule-',
      'kubectl taint nodes worker-1 maintenance:NoSchedule-',
      'kubectl taint nodes worker-1 maintenance-',
    ],
    hints: ['테인트를 붙일 때와 같은 서브커맨드를 쓴다.', '끝에 기호 하나를 붙이면 추가가 아니라 제거가 된다.'],
    explanation:
      '테인트는 키[=값]:효과 뒤에 빼기 기호(-)를 붙여 제거한다. 키만 적고 -를 붙이면 그 키의 모든 효과가 지워진다. 노드에 걸린 테인트는 kubectl describe node의 Taints에서 확인한다. SchedulingDisabled로 표시되는 노드는 테인트를 지우는 것이 아니라 kubectl uncordon으로 되돌린다.',
    docs: ['Taints and Tolerations', 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/', 'kubectl taint nodes remove'],
    lab: `kubectl taint nodes cka-lab-control-plane maintenance=true:NoSchedule
kubectl run web --image=nginx:1.27
kubectl wait pod/web --for=condition=PodScheduled=false --timeout=60s
kubectl describe pod web | tail -n 4
kubectl taint nodes cka-lab-control-plane maintenance=true:NoSchedule-
kubectl wait pod/web --for=condition=Ready --timeout=120s`,
    tags: ['Taint', 'Pending', '스케줄링'],
  },
  {
    id: 'cka-ts-08',
    sub: 'cka-debug',
    kind: 'yaml',
    level: 3,
    title: '느리게 시작하는 앱이 계속 재시작될 때',
    prompt:
      '이 애플리케이션은 8080 포트에서 응답하고 시작하는 데 최대 2분이 걸린다. 지금은 시작이 끝나기 전에 liveness 검사에 실패해 재시작을 되풀이한다. 시작을 정확히 120초까지 기다린 뒤 liveness 검사를 시작하도록 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Pod
metadata:
  name: legacy-api
spec:
  containers:
    - name: app
      image: registry.example.com/legacy-api:2.0
      ( ㉠ ):
        httpGet:
          path: /healthz
          port: 8080
        periodSeconds: 10
        failureThreshold: ( ㉡ )
      livenessProbe:
        httpGet:
          path: /healthz
          port: ( ㉢ )
        periodSeconds: 10
        failureThreshold: 3`,
    answers: ['startupProbe, 12, 8080'],
    hints: ['프로브는 세 종류이고, 그중 하나가 끝날 때까지 나머지 둘은 동작하지 않는다.', '검사 간격과 실패 허용 횟수를 곱하면 기다리는 시간이 된다.'],
    explanation:
      'startupProbe가 성공할 때까지 liveness와 readiness 검사는 시작되지 않는다. 기다리는 시간은 periodSeconds × failureThreshold이므로 10 × 12 = 120초이다. livenessProbe의 포트가 실제로 여는 포트와 다르면 앱이 정상이어도 재시작되므로 8080으로 맞춘다. livenessProbe의 initialDelaySeconds만 늘리면 빨리 시작한 때에도 검사가 늦어진다.',
    docs: ['Configure Liveness, Readiness and Startup Probes', PROBES, 'startup probe failureThreshold'],
    lab: `# 40초 뒤에야 응답하는 앱이다. startupProbe가 있어 재시작되지 않는다
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: legacy-api
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: [sh, -c, "sleep 40; mkdir /www; echo ok > /www/healthz; httpd -f -p 8080 -h /www"]
      startupProbe:
        httpGet: { path: /healthz, port: 8080 }
        periodSeconds: 10
        failureThreshold: 12
      livenessProbe:
        httpGet: { path: /healthz, port: 8080 }
        periodSeconds: 10
        failureThreshold: 3
EOF
kubectl wait pod/legacy-api --for=condition=Ready --timeout=150s
# RESTARTS가 0이어야 한다
kubectl get pod legacy-api`,
    tags: ['startupProbe', 'livenessProbe', '프로브'],
  },
  {
    id: 'cka-ts-09',
    sub: 'cka-debug',
    kind: 'short',
    level: 1,
    title: 'Running인데 READY가 0/1인 파드',
    prompt:
      '파드가 Running이고 재시작도 없는데 READY가 0/1이고, 이 파드를 고르는 서비스로 접속하면 연결되지 않는다. 이벤트의 ( ? )에는 실패한 프로브의 종류가 나온다. 파드의 spec에서 고쳐야 할 프로브 필드의 이름을 쓰시오.',
    code: {
      language: 'bash',
      content: `NAME   READY   STATUS    RESTARTS   AGE
web    0/1     Running   0          6m

Warning  Unhealthy  kubelet  ( ? ) probe failed: HTTP probe failed with statuscode: 404`,
    },
    answers: ['readinessProbe'],
    hints: ['실패해도 컨테이너를 재시작하지 않는 프로브이다.', '트래픽을 받을 준비가 되었는지 확인하는 프로브이다.'],
    explanation:
      'readinessProbe가 실패하면 컨테이너는 재시작되지 않고 서비스의 엔드포인트에서 빠진다. 재시작 횟수가 0이라는 점이 livenessProbe 실패와 구분하는 단서이다. 상태 코드 404는 포트는 맞지만 path가 없다는 뜻이므로 httpGet.path를 고친다. connection refused라면 port를 먼저 확인한다.',
    docs: ['Configure Liveness, Readiness and Startup Probes', PROBES, 'define readiness probes'],
    steps: [
      { line: 2, title: '재시작 횟수', state: '0', note: 'liveness나 startup 검사가 실패했다면 재시작했을 것이다' },
      { line: 2, title: 'READY 열', state: '0/1', note: '준비되지 않은 파드는 서비스의 엔드포인트에서 빠진다' },
      { line: 4, title: '실패한 응답', state: '404', note: '포트는 응답하므로 경로가 틀렸다' },
    ],
    lab: `kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: web
  labels: { app: web }
spec:
  containers:
    - name: nginx
      image: nginx:1.27
      readinessProbe:
        httpGet: { path: /ready, port: 80 }
EOF
kubectl expose pod web --port=80
# 컨테이너가 시작되고 프로브가 한 번 실패할 때까지 기다린다
kubectl wait pod/web --for=jsonpath='{.status.phase}'=Running --timeout=120s
sleep 15
kubectl get pod web
kubectl describe pod web | tail -n 3
# 준비되지 않은 주소는 ready가 false로 나온다
kubectl get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[*].conditions.ready}'`,
    tags: ['readinessProbe', '프로브', 'Service'],
  },
  {
    id: 'cka-ts-10',
    sub: 'cka-debug',
    kind: 'cli',
    level: 2,
    title: 'NotReady 노드에서 kubelet 살리기',
    prompt:
      '노드 worker-1이 NotReady이고 조건에 Kubelet stopped posting node status가 나온다. 노드에 접속해 보니 kubelet 서비스가 inactive (dead)이고 disabled 상태이다. 서비스를 지금 바로 시작하면서 재부팅한 뒤에도 자동으로 시작되게 하는 systemctl 명령을 한 줄로 쓰시오.',
    answers: [
      'systemctl enable --now kubelet',
      'systemctl enable kubelet --now',
      'systemctl --now enable kubelet',
      'systemctl enable --now kubelet.service',
      'systemctl enable kubelet.service --now',
    ],
    hints: ['start만 하면 재부팅한 뒤에 다시 멈춘다.', '자동 시작을 등록하는 동작에 즉시 실행하는 플래그를 붙인다.'],
    explanation:
      'enable은 부팅할 때 시작하도록 등록하고, --now는 등록하면서 바로 시작한다. NotReady 노드는 systemctl status kubelet으로 상태를 보고, 시작에 실패하면 journalctl -u kubelet으로 이유를 찾는다. 설정 파일은 /var/lib/kubelet/config.yaml이고, systemd 유닛 파일을 고쳤다면 systemctl daemon-reload를 먼저 실행한다.',
    docs: ['Troubleshooting Clusters', 'https://kubernetes.io/docs/tasks/debug/debug-cluster/', 'node NotReady kubelet'],
    steps: [
      { title: '노드 조건 확인', state: 'kubectl describe node worker-1', note: 'kubelet이 상태를 보내지 않고 있다' },
      { title: '노드에 접속해 서비스 확인', state: 'systemctl status kubelet', note: 'inactive이면서 disabled이다' },
      { title: '시작과 자동 시작 등록', state: 'systemctl enable --now kubelet' },
      { title: '결과 확인', state: 'kubectl get nodes', note: '잠시 뒤 Ready로 바뀐다. 아니면 journalctl -u kubelet을 본다' },
    ],
    lab: `# kind의 노드는 컨테이너이므로 docker exec로 접속한다
docker exec cka-lab-control-plane systemctl disable --now kubelet
# 1분쯤 지나면 NotReady가 된다
kubectl wait node/cka-lab-control-plane --for=condition=Ready=Unknown --timeout=180s
kubectl get nodes
docker exec cka-lab-control-plane systemctl enable --now kubelet
kubectl wait node/cka-lab-control-plane --for=condition=Ready --timeout=120s`,
    tags: ['NotReady', 'kubelet', '노드 장애'],
  },
  {
    id: 'cka-ts-11',
    sub: 'cka-debug',
    kind: 'cli',
    level: 2,
    title: 'CoreDNS 로그 모아 보기',
    prompt:
      '클러스터의 모든 파드에서 서비스 이름을 찾지 못한다. kube-system 네임스페이스에서 k8s-app=kube-dns 라벨이 붙은 CoreDNS 파드들의 로그를 라벨로 한꺼번에 출력하는 kubectl 명령을 쓰시오. 다른 옵션은 쓰지 않는다.',
    answers: ['kubectl logs -n kube-system -l k8s-app=kube-dns'],
    hints: ['파드 이름을 하나씩 적지 않고 라벨 셀렉터를 쓴다.', '네임스페이스와 라벨을 고르는 짧은 플래그가 하나씩 필요하다.'],
    explanation:
      'CoreDNS는 kube-system의 디플로이먼트이고 라벨은 예전 이름을 따라 k8s-app=kube-dns이다. 라벨로 고르면 파드마다 마지막 10줄만 나오므로 더 보려면 --tail=-1을 붙인다. 로그에 오류가 없으면 kube-dns 서비스와 EndpointSlice, coredns ConfigMap의 Corefile, 파드의 /etc/resolv.conf를 차례로 확인한다.',
    docs: ['Debugging DNS Resolution', 'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/', 'dns debugging coredns logs'],
    lab: `kubectl get pods -n kube-system -l k8s-app=kube-dns
kubectl logs -n kube-system -l k8s-app=kube-dns
kubectl get service kube-dns -n kube-system
kubectl run dns-test --rm --attach --restart=Never --image=busybox:1.36 -- nslookup kubernetes.default.svc.cluster.local`,
    tags: ['CoreDNS', 'DNS', 'kubectl logs'],
  },
  {
    id: 'cka-ts-12',
    sub: 'cka-debug',
    kind: 'short',
    level: 2,
    title: '스케줄러가 뜨지 않는 원인 파일',
    prompt:
      'kubeadm으로 만든 클러스터에서 새 파드가 모두 이벤트도 없이 Pending이다. kube-system의 kube-scheduler-cp-1 파드가 재시작을 반복하고 로그는 다음과 같다. 잘못된 경로를 고치려면 컨트롤 플레인 노드 cp-1에서 어떤 파일을 수정해야 하는지 전체 경로를 쓰시오.',
    code: {
      language: 'bash',
      content: `"command failed" err="stat /etc/kubernetes/schedulr.conf: no such file or directory"`,
    },
    answers: ['/etc/kubernetes/manifests/kube-scheduler.yaml'],
    hints: ['이 파드는 API 서버가 아니라 kubelet이 파일을 직접 읽어 띄운다.', 'kubeadm은 컨트롤 플레인 구성 요소의 정의를 한 디렉토리에 모아 둔다.'],
    explanation:
      'kube-scheduler는 정적 파드(static pod)이고 정의는 /etc/kubernetes/manifests에 있다. command의 --kubeconfig 값을 /etc/kubernetes/scheduler.conf로 고쳐 저장하면 kubelet이 변경을 감지해 파드를 다시 만든다. kubectl edit으로 바꿀 수 있는 것은 미러 파드뿐이라 고쳐지지 않는다. 디렉토리의 위치는 kubelet 설정의 staticPodPath로 정한다.',
    docs: ['Create static Pods', 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/', 'static pod manifests staticPodPath'],
    steps: [
      { title: '이벤트 없는 Pending', state: '스케줄러가 동작하지 않음', note: '자원 부족이라면 FailedScheduling 이벤트가 남는다' },
      { line: 1, title: '로그에서 잘못된 값 찾기', state: 'schedulr.conf', note: '올바른 이름은 scheduler.conf이다' },
      { title: '정적 파드 정의 수정', state: '/etc/kubernetes/manifests/kube-scheduler.yaml' },
      { title: '재생성 확인', state: 'kubectl get pods -n kube-system', note: 'kubelet이 파일의 변경을 감지해 다시 띄운다' },
    ],
    lab: `# 정적 파드의 설정 파일 이름을 일부러 틀리게 바꾼다
docker exec cka-lab-control-plane sed -i 's#--kubeconfig=/etc/kubernetes/scheduler.conf#--kubeconfig=/etc/kubernetes/schedulr.conf#' /etc/kubernetes/manifests/kube-scheduler.yaml
sleep 40
kubectl get pods -n kube-system -l component=kube-scheduler
kubectl run web --image=nginx:1.27
kubectl get pod web
# 원래대로 고치면 기다리던 파드가 배치된다
docker exec cka-lab-control-plane sed -i 's#--kubeconfig=/etc/kubernetes/schedulr.conf#--kubeconfig=/etc/kubernetes/scheduler.conf#' /etc/kubernetes/manifests/kube-scheduler.yaml
kubectl wait pod/web --for=condition=Ready --timeout=180s`,
    tags: ['kube-scheduler', 'Static Pod', '컨트롤 플레인'],
  },
  {
    id: 'cka-ts-13',
    sub: 'cka-debug',
    kind: 'yaml',
    level: 3,
    title: 'kube-apiserver 정적 파드의 포트와 경로',
    prompt:
      'kubeadm 기본값으로 만든 클러스터에서 누군가 kube-apiserver 매니페스트를 고친 뒤 API 서버가 뜨지 않는다. etcd는 같은 노드에서 기본 클라이언트 포트로 동작한다. kubeadm의 기본값에 맞게 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Pod
metadata:
  name: kube-apiserver
  namespace: kube-system
spec:
  hostNetwork: true
  containers:
    - name: kube-apiserver
      image: registry.k8s.io/kube-apiserver:v1.38.0
      command:
        - kube-apiserver
        - --etcd-servers=https://127.0.0.1:( ㉠ )
        - --secure-port=( ㉡ )
        - --client-ca-file=/etc/kubernetes/pki/ca.crt
      volumeMounts:
        - name: k8s-certs
          mountPath: /etc/kubernetes/pki
          readOnly: true
  volumes:
    - name: k8s-certs
      hostPath:
        path: /etc/kubernetes/( ㉢ )
        type: DirectoryOrCreate`,
    answers: ['2379, 6443, pki'],
    hints: ['㉠은 클라이언트용 포트이다. 멤버끼리 쓰는 포트와 1 차이가 난다.', '㉢은 컨테이너의 mountPath와 이름이 같은 호스트 디렉토리이다.'],
    explanation:
      'etcd는 클라이언트 요청을 2379, 멤버 사이의 통신을 2380에서 받는다. API 서버의 기본 보안 포트는 6443이고 인증서는 /etc/kubernetes/pki에 있다. API 서버가 멈추면 kubectl을 쓸 수 없으므로 노드에서 crictl ps -a와 crictl logs, /var/log/pods로 원인을 찾는다. 고치기 전에 매니페스트를 다른 디렉토리에 복사해 둔다.',
    docs: ['Ports and Protocols', 'https://kubernetes.io/docs/reference/networking/ports-and-protocols/', 'control plane ports etcd 2379'],
    lab: `# 실제 매니페스트에서 같은 줄을 찾아본다
docker exec cka-lab-control-plane grep -E 'etcd-servers|secure-port|client-ca-file' /etc/kubernetes/manifests/kube-apiserver.yaml
docker exec cka-lab-control-plane grep -A 3 'hostPath' /etc/kubernetes/manifests/kube-apiserver.yaml
docker exec cka-lab-control-plane crictl ps --name kube-apiserver`,
    tags: ['kube-apiserver', 'Static Pod', '컨트롤 플레인'],
  },
  {
    id: 'cka-ts-14',
    sub: 'cka-debug',
    kind: 'cli',
    level: 2,
    title: 'kubectl이 안 될 때 컨테이너 살펴보기',
    prompt:
      'API 서버가 뜨지 않아 kubectl이 connection refused로 실패한다. 컨트롤 플레인 노드에 접속해, 이미 종료된 것까지 포함한 모든 컨테이너의 목록을 CRI 도구로 출력하는 명령을 쓰시오.',
    answers: ['crictl ps -a', 'crictl ps --all'],
    hints: ['containerd와 CRI-O에 모두 쓸 수 있는 명령줄 도구이다.', '플래그가 없으면 실행 중인 컨테이너만 나온다.'],
    explanation:
      'crictl은 kubelet과 같은 CRI로 런타임에 물어보므로 API 서버가 없어도 쓸 수 있다. ps -a로 종료된 kube-apiserver 컨테이너의 ID를 찾고 crictl logs로 로그를 읽는다. 컨테이너가 아예 만들어지지 않았다면 매니페스트의 YAML 문법이 틀린 것이므로 journalctl -u kubelet을 확인한다.',
    docs: ['Debugging Kubernetes nodes with crictl', 'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/', 'crictl ps logs'],
    lab: `docker exec cka-lab-control-plane crictl ps -a
# 컨테이너 ID를 골라 로그를 읽는다
docker exec cka-lab-control-plane sh -c 'crictl logs --tail 5 $(crictl ps --name kube-apiserver -q)'`,
    tags: ['crictl', 'kube-apiserver', '컨트롤 플레인'],
  },
  {
    id: 'cka-ts-15',
    sub: 'cka-debug',
    kind: 'cli',
    level: 1,
    title: '인증서 만료일 확인하기',
    prompt:
      'kubeadm으로 설치하고 1년이 지난 클러스터에서 kubectl이 x509: certificate has expired or is not yet valid 오류를 낸다. kubeadm이 관리하는 모든 인증서의 만료일과 남은 기간을 한 번에 보여 주는 명령을 쓰시오.',
    answers: ['kubeadm certs check-expiration'],
    hints: ['kubeadm의 인증서 관리 서브커맨드에 들어 있다.', '만료를 확인한다는 뜻의 영어 두 단어를 붙임표로 잇는다.'],
    explanation:
      'kubeadm이 만드는 클라이언트와 서버 인증서의 유효 기간은 1년이다. 만료되었으면 kubeadm certs renew all로 갱신하고 컨트롤 플레인의 정적 파드를 다시 시작한 뒤, 새 admin.conf를 kubeconfig로 복사한다. kubeadm upgrade는 인증서를 자동으로 갱신하므로 해마다 업그레이드하면 만료를 피할 수 있다.',
    docs: ['Certificate Management with kubeadm', 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/', 'kubeadm certs check-expiration'],
    lab: `docker exec cka-lab-control-plane kubeadm certs check-expiration
# 인증서 하나를 openssl로 직접 확인할 수도 있다
docker exec cka-lab-control-plane openssl x509 -enddate -noout -in /etc/kubernetes/pki/apiserver.crt`,
    tags: ['인증서', 'kubeadm', '컨트롤 플레인'],
  },
  {
    id: 'cka-ts-16',
    sub: 'cka-debug',
    kind: 'short',
    level: 1,
    title: '엔드포인트가 비어 있는 서비스',
    prompt:
      '서비스 web의 엔드포인트가 비어 있다. 파드는 모두 Running이고 READY도 1/1이다. 다음 출력을 보고, 서비스의 selector에서 파드의 라벨과 값이 맞지 않는 키의 이름을 쓰시오.',
    code: {
      language: 'bash',
      content: `$ kubectl get service web -o jsonpath='{.spec.selector}'
{"app":"web","tier":"frontend"}

$ kubectl get pods --show-labels
NAME         READY   STATUS    RESTARTS   LABELS
web-7c9-abc  1/1     Running   0          app=web,tier=front,env=prod
web-7c9-def  1/1     Running   0          app=web,tier=front,env=prod`,
    },
    answers: ['tier'],
    hints: ['selector에 적은 키와 값이 모두 맞는 파드만 고른다.', '파드에 라벨이 더 있는 것은 문제가 되지 않는다.'],
    explanation:
      '서비스의 selector는 AND 조건이라 하나라도 값이 다르면 파드를 고르지 못한다. app은 같지만 tier가 frontend와 front로 다르다. 파드에만 있는 env는 결과에 영향을 주지 않는다. selector를 고친 뒤 kubectl get endpointslices로 파드의 IP가 들어왔는지 확인한다.',
    docs: ['Debug Services', DEBUG_SERVICE, 'service endpoints selector'],
    steps: [
      { line: 2, title: 'selector 읽기', state: 'app=web 그리고 tier=frontend' },
      { line: 6, title: 'app 비교', state: 'web = web', note: '일치한다' },
      { line: 6, title: 'tier 비교', state: 'frontend ≠ front', note: '하나라도 다르면 파드를 고르지 않는다' },
    ],
    lab: `kubectl create deployment web --image=nginx:1.27
kubectl rollout status deployment/web
kubectl expose deployment web --port=80
# selector를 일부러 틀리게 바꾼다
kubectl patch service web -p '{"spec":{"selector":{"app":"web","tier":"frontend"}}}'
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl get pods --show-labels
kubectl patch service web -p '{"spec":{"selector":{"tier":null}}}'
kubectl get endpointslices -l kubernetes.io/service-name=web`,
    tags: ['Service', 'selector', '트러블슈팅'],
  },
  {
    id: 'cka-ts-17',
    sub: 'cka-debug',
    kind: 'yaml',
    level: 2,
    title: '서비스의 포트 연결 바로잡기',
    prompt:
      '파드의 컨테이너는 containerPort 8080에서 요청을 받고 라벨은 app=orders이다. 다른 파드가 http://orders로 포트를 적지 않고 접속하면 connection refused가 난다. 접속되도록 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Service
metadata:
  name: orders
  namespace: shop
spec:
  selector:
    app: ( ㉠ )
  ports:
    - protocol: TCP
      port: ( ㉡ )
      targetPort: ( ㉢ )`,
    answers: ['orders, 80, 8080'],
    hints: ['포트를 적지 않은 http 주소는 기본 포트로 접속한다.', 'port는 서비스가 여는 포트이고 targetPort는 컨테이너가 여는 포트이다.'],
    explanation:
      'port는 클라이언트가 서비스에 접속하는 포트이고 targetPort는 파드가 실제로 듣는 포트이다. http의 기본 포트는 80이므로 80으로 받아 8080으로 넘긴다. selector가 맞아 엔드포인트가 있는데도 connection refused가 나면 targetPort부터 의심한다. targetPort를 빼면 port와 같은 값이 쓰인다.',
    docs: ['Debug Services', DEBUG_SERVICE, 'targetPort service correct'],
    lab: `kubectl create namespace shop
kubectl run orders -n shop --labels=app=orders --image=busybox:1.36 -- sh -c 'mkdir /www; echo ok > /www/index.html; httpd -f -p 8080 -h /www'
kubectl wait pod/orders -n shop --for=condition=Ready --timeout=120s
# targetPort를 빼면 80으로 연결을 시도하므로 실패한다
kubectl expose pod orders -n shop --port=80
kubectl run t1 -n shop --rm --attach --restart=Never --image=busybox:1.36 -- wget -qO- -T 3 http://orders
kubectl patch service orders -n shop -p '{"spec":{"ports":[{"port":80,"targetPort":8080}]}}'
kubectl run t2 -n shop --rm --attach --restart=Never --image=busybox:1.36 -- wget -qO- -T 3 http://orders`,
    tags: ['Service', 'targetPort', '트러블슈팅'],
  },
  {
    id: 'cka-ts-18',
    sub: 'cka-debug',
    kind: 'short',
    level: 2,
    title: '정책을 적용한 뒤 이름만 찾지 못할 때',
    prompt:
      'app 네임스페이스에 나가는 연결을 제한하는 NetworkPolicy를 적용했다. 규칙에는 같은 네임스페이스의 파드로 나가는 연결만 있다. 그 뒤 다음처럼 서비스의 IP로는 접속되는데 이름으로는 접속되지 않는다. egress 규칙에서 kube-system 네임스페이스로 추가로 허용해야 하는 포트 번호를 쓰시오.',
    code: {
      language: 'bash',
      content: `$ wget -qO- -T 3 http://10.96.41.7
ok
$ wget -qO- -T 3 http://api
wget: bad address 'api'`,
    },
    answers: ['53', '53번', '53번 포트', 'UDP 53', '53/UDP', 'TCP/UDP 53', 'UDP/TCP 53'],
    hints: ['bad address는 연결이 아니라 이름을 주소로 바꾸는 단계에서 실패했다는 뜻이다.', 'CoreDNS가 요청을 받는 잘 알려진 포트이다.'],
    explanation:
      '파드를 Egress 대상으로 고르는 순간 규칙에 없는 연결은 모두 막히고 CoreDNS로 가는 DNS 요청도 막힌다. 53번 포트를 UDP와 TCP 모두 kube-system의 CoreDNS로 허용해야 이름을 찾을 수 있다. IP로는 되고 이름으로는 안 된다는 차이가 DNS 문제를 가려내는 단서이다.',
    docs: ['Debugging DNS Resolution', 'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/', 'dns network policy egress'],
    steps: [
      { line: 2, title: 'IP로 접속', state: '성공', note: '대상 파드와 서비스는 정상이다' },
      { line: 4, title: '이름으로 접속', state: 'bad address', note: '연결하기 전에 이름을 찾는 단계에서 실패했다' },
      { title: '막힌 연결 찾기', state: '파드 → kube-system의 CoreDNS', note: 'egress 규칙에 없는 목적지이다' },
      { title: '규칙 추가', state: 'UDP 53, TCP 53' },
    ],
    tags: ['DNS', 'NetworkPolicy', 'CoreDNS'],
  },
])

