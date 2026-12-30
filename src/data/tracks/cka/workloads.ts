import { buildQuestions } from './build.ts'

const DEPLOYMENT = 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/'

/** 워크로드와 스케줄링 9문항 (15%) */
export const WORKLOADS = buildQuestions('cka-workloads', [
  {
    id: 'cka-wl-01',
    sub: 'cka-workload',
    kind: 'cli',
    level: 2,
    title: '특정 리비전으로 롤백',
    prompt:
      'prod 네임스페이스의 디플로이먼트 web에 새 이미지를 배포한 뒤 장애가 생겼다. rollout history를 보니 리비전 2가 정상이었다. web을 리비전 2로 되돌리는 kubectl 명령을 쓰시오.',
    answers: ['kubectl rollout undo deployment/web --to-revision=2 -n prod'],
    hints: ['배포 이력을 다루는 서브커맨드에 되돌리는 동작이 있다.', '번호를 지정하지 않으면 바로 앞 리비전으로 돌아간다.'],
    explanation:
      'kubectl rollout undo는 디플로이먼트를 이전 리비전의 파드 템플릿으로 되돌린다. --to-revision을 빼면 바로 앞 리비전으로 돌아가므로, 정상이던 번호를 rollout history로 확인하고 지정한다. 되돌린 뒤에는 rollout status로 끝까지 배포되었는지 확인한다. 되돌리는 것도 새 배포라서 리비전 번호가 하나 늘어난다.',
    docs: ['Deployments', DEPLOYMENT, 'rolling back to a previous revision'],
    lab: `kubectl create namespace prod
kubectl create deployment web -n prod --image=nginx:1.26
kubectl rollout status deployment/web -n prod
kubectl set image deployment/web nginx=nginx:1.27 -n prod
kubectl rollout status deployment/web -n prod
# 없는 태그를 배포해 장애를 만든다. 이때 정상 리비전은 2이다
kubectl set image deployment/web nginx=nginx:no-such-tag -n prod
kubectl rollout history deployment/web -n prod
kubectl rollout undo deployment/web --to-revision=2 -n prod
kubectl rollout status deployment/web -n prod`,
    tags: ['Deployment', '롤백', 'kubectl rollout'],
  },
  {
    id: 'cka-wl-02',
    sub: 'cka-workload',
    kind: 'cli',
    level: 1,
    title: '컨테이너 하나의 이미지만 바꾸기',
    prompt:
      'prod 네임스페이스의 디플로이먼트 api는 컨테이너가 app과 log-agent 두 개이다. app 컨테이너의 이미지만 registry.example.com/api:2.1로 바꿔 롤링 업데이트를 시작하는 kubectl 명령을 쓰시오.',
    answers: ['kubectl set image deployment/api app=registry.example.com/api:2.1 -n prod'],
    hints: ['편집기를 열지 않고 필드 하나를 바꾸는 서브커맨드가 있다.', '등호 왼쪽에는 이미지 이름이 아니라 컨테이너 이름을 쓴다.'],
    explanation:
      'kubectl set image는 컨테이너이름=이미지의 쌍을 받아 파드 템플릿을 바꾸고, 템플릿이 바뀌면 롤링 업데이트가 시작된다. 등호 왼쪽에 디플로이먼트 이름을 쓰는 실수가 잦다. 컨테이너 이름은 kubectl get deployment api -o wide의 CONTAINERS 열에서 확인한다. 진행 상황은 rollout status로 본다.',
    docs: ['Deployments', DEPLOYMENT, 'updating a deployment kubectl set image'],
    lab: `kubectl create namespace prod
# 컨테이너 두 개인 디플로이먼트를 만든다
kubectl create deployment api -n prod --image=nginx:1.26 --image=redis:7
kubectl get deployment api -n prod -o wide
kubectl set image deployment/api nginx=nginx:1.27 -n prod
kubectl rollout status deployment/api -n prod
kubectl get deployment api -n prod -o wide`,
    tags: ['Deployment', '롤링 업데이트', 'kubectl set'],
  },
  {
    id: 'cka-wl-03',
    sub: 'cka-workload',
    kind: 'cli',
    level: 1,
    title: '값을 직접 적어 Secret 만들기',
    prompt:
      'app 네임스페이스에 이름이 db-cred인 일반(Opaque) Secret을 만들려고 한다. username 키의 값은 admin, password 키의 값은 S3cret-pw이다. 파일을 쓰지 않고 만드는 kubectl 명령을 한 줄로 쓰시오.',
    answers: ['kubectl create secret generic db-cred --from-literal=username=admin --from-literal=password=S3cret-pw -n app'],
    hints: ['create secret 다음에 유형을 먼저 적는다. 유형은 세 가지이다.', '키마다 같은 플래그를 한 번씩 쓴다.'],
    explanation:
      'create secret의 유형은 generic, docker-registry, tls이다. --from-literal은 키마다 한 번씩 쓰고, 파일에서 읽을 때는 --from-file을 쓴다. 명령으로 만들면 값이 자동으로 base64로 바뀌지만, YAML의 data에는 직접 인코딩해 넣어야 한다. 평문으로 적으려면 stringData를 쓴다. base64는 암호화가 아니다.',
    docs: ['Distribute Credentials Securely Using Secrets', 'https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/', 'create secret generic from-literal'],
    lab: `kubectl create namespace app
kubectl create secret generic db-cred --from-literal=username=admin --from-literal=password=S3cret-pw -n app
kubectl get secret db-cred -n app -o jsonpath='{.data.password}' | base64 -d`,
    tags: ['Secret', 'kubectl create', '설정'],
  },
  {
    id: 'cka-wl-04',
    sub: 'cka-workload',
    kind: 'yaml',
    level: 2,
    title: 'ConfigMap은 환경 변수로, Secret은 파일로',
    prompt:
      'ConfigMap app-config의 모든 키를 환경 변수로 넣고, Secret db-cred를 /etc/creds 아래의 파일로 연결하려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Pod
metadata:
  name: api
  namespace: app
spec:
  containers:
    - name: app
      image: nginx:1.27
      envFrom:
        - ( ㉠ ):
            name: app-config
      ( ㉡ ):
        - name: creds
          mountPath: /etc/creds
          readOnly: true
  volumes:
    - name: creds
      secret:
        ( ㉢ ): db-cred`,
    answers: ['configMapRef, volumeMounts, secretName'],
    hints: ['㉠은 키 하나가 아니라 전체를 가리키는 참조이다. 이름에 Key가 들어가지 않는다.', '㉢은 name이 아니다. ConfigMap 볼륨은 name을 쓰지만 Secret 볼륨은 다르다.'],
    explanation:
      'envFrom의 configMapRef는 모든 키를 환경 변수로 넣고, 키 하나만 넣을 때는 env의 valueFrom.configMapKeyRef를 쓴다. 볼륨은 spec.volumes에서 정의하고 컨테이너의 volumeMounts에서 같은 이름으로 연결한다. Secret 볼륨의 필드는 secretName이고 ConfigMap 볼륨은 name이다. 볼륨의 내용은 값을 바꾸면 갱신되지만 환경 변수는 파드를 다시 만들어야 바뀐다.',
    docs: ['Configure a Pod to Use a ConfigMap', 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/', 'envFrom configMapRef volume'],
    lab: `kubectl create namespace app
kubectl create configmap app-config --from-literal=LOG_LEVEL=info -n app
kubectl create secret generic db-cred --from-literal=password=S3cret-pw -n app
# 완성한 YAML을 pod.yaml로 저장한 뒤 적용한다
kubectl apply -f pod.yaml
kubectl wait pod/api -n app --for=condition=Ready --timeout=120s
kubectl exec api -n app -- sh -c 'echo $LOG_LEVEL; ls /etc/creds; cat /etc/creds/password'`,
    tags: ['ConfigMap', 'Secret', '볼륨 마운트'],
  },
  {
    id: 'cka-wl-05',
    sub: 'cka-workload',
    kind: 'yaml',
    level: 2,
    title: 'CPU와 메모리로 늘리는 HPA',
    prompt:
      '디플로이먼트 web의 평균 CPU 사용률이 요청량의 60%를 넘거나 파드당 평균 메모리 사용량이 500Mi를 넘으면 파드를 늘리는 HPA를 만들려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
  namespace: prod
spec:
  ( ㉠ ):
    apiVersion: apps/v1
    kind: Deployment
    name: web
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: ( ㉡ )
          averageUtilization: 60
    - type: Resource
      resource:
        name: memory
        target:
          type: AverageValue
          ( ㉢ ): 500Mi`,
    answers: ['scaleTargetRef, Utilization, averageValue'],
    hints: ['㉡은 백분율 목표를 쓸 때의 유형이고 바로 아래 필드 이름의 뒷부분과 같다.', '㉢은 바로 위의 type 값과 철자가 같고 첫 글자만 소문자이다.'],
    explanation:
      'autoscaling/v2에서는 metrics에 지표를 여러 개 적을 수 있고, 지표마다 필요한 파드 수를 계산해 가장 큰 값을 쓴다. Utilization은 컨테이너의 requests에 대한 백분율이라 requests가 없으면 계산하지 못한다. AverageValue는 파드당 평균 사용량이다. 지표는 metrics-server가 제공하므로 TARGETS가 unknown이면 이것부터 확인한다.',
    docs: ['HorizontalPodAutoscaler Walkthrough', 'https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale-walkthrough/', 'HPA autoscaling/v2 averageUtilization'],
    lab: `kubectl create namespace prod
kubectl create deployment web -n prod --image=nginx:1.27
kubectl set resources deployment web -n prod --requests=cpu=100m,memory=64Mi
# 완성한 YAML을 hpa.yaml로 저장한 뒤 적용한다
kubectl apply -f hpa.yaml
# metrics-server를 설치하지 않았으므로 현재 값은 unknown으로 나온다
kubectl get hpa web -n prod
kubectl describe hpa web -n prod | tail -n 8`,
    tags: ['HPA', 'autoscaling/v2', '스케일링'],
  },
  {
    id: 'cka-wl-06',
    sub: 'cka-schedule',
    kind: 'yaml',
    level: 3,
    title: '반드시 지킬 조건과 되도록 지킬 조건',
    prompt:
      '파드를 disk 라벨이 ssd나 nvme인 노드에만 배치하고, 그 가운데 zone=a인 노드를 되도록 먼저 고르게 하려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Pod
metadata:
  name: cache
spec:
  containers:
    - name: redis
      image: redis:7
  affinity:
    nodeAffinity:
      ( ㉠ ):
        nodeSelectorTerms:
          - matchExpressions:
              - key: disk
                operator: ( ㉡ )
                values: [ssd, nvme]
      ( ㉢ ):
        - weight: 50
          preference:
            matchExpressions:
              - key: zone
                operator: In
                values: [a]`,
    answers: [
      'requiredDuringSchedulingIgnoredDuringExecution, In, preferredDuringSchedulingIgnoredDuringExecution',
    ],
    hints: ['㉠과 ㉢은 첫 단어만 다르고 뒷부분이 같은 긴 이름이다. 공식 문서에서 복사하는 것이 안전하다.', 'weight와 preference가 있는 쪽이 없어도 되는 조건이다.'],
    explanation:
      'required로 시작하는 규칙에 맞는 노드가 없으면 파드는 Pending으로 남고, preferred로 시작하는 규칙은 점수만 더하므로 맞는 노드가 없어도 배치된다. IgnoredDuringExecution은 이미 실행 중인 파드는 노드의 라벨이 바뀌어도 내보내지 않는다는 뜻이다. operator에는 In, NotIn, Exists, DoesNotExist, Gt, Lt를 쓴다.',
    docs: ['Assigning Pods to Nodes', 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/', 'node affinity requiredDuringScheduling'],
    lab: `# 완성한 YAML을 cache.yaml로 저장한 뒤 적용한다
kubectl apply -f cache.yaml
# 라벨이 맞는 노드가 없어 Pending이다
kubectl wait pod/cache --for=condition=PodScheduled=false --timeout=60s
kubectl describe pod cache | tail -n 4
# zone 라벨은 없어도 배치된다
kubectl label node cka-lab-control-plane disk=nvme
kubectl wait pod/cache --for=condition=Ready --timeout=120s`,
    tags: ['nodeAffinity', '스케줄링', '어피니티'],
  },
  {
    id: 'cka-wl-07',
    sub: 'cka-schedule',
    kind: 'yaml',
    level: 2,
    title: '컨트롤 플레인에도 뜨는 DaemonSet',
    prompt:
      '로그 수집기를 컨트롤 플레인을 포함한 모든 노드에 하나씩 띄우려고 한다. 컨트롤 플레인 노드에는 값이 없는 node-role.kubernetes.io/control-plane:NoSchedule 테인트가 있다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: apps/v1
kind: ( ㉠ )
metadata:
  name: log-agent
  namespace: kube-system
spec:
  selector:
    matchLabels:
      app: log-agent
  template:
    metadata:
      labels:
        app: log-agent
    spec:
      ( ㉡ ):
        - key: node-role.kubernetes.io/control-plane
          operator: ( ㉢ )
          effect: NoSchedule
      containers:
        - name: agent
          image: fluent/fluent-bit:3.2`,
    answers: ['DaemonSet, tolerations, Exists'],
    hints: ['㉡은 노드가 아니라 파드에 적는 목록이다.', '㉢은 값을 비교하지 않고 키가 있는지만 보는 연산자이다.'],
    explanation:
      'DaemonSet은 노드마다 파드를 하나씩 띄우고 replicas를 쓰지 않는다. 톨러레이션의 operator가 Exists이면 키와 효과만 맞으면 되고, 기본값인 Equal이면 value까지 같아야 한다. NoSchedule은 새 파드만 막고, PreferNoSchedule은 되도록 피하며, NoExecute는 견디지 못하는 실행 중인 파드까지 내보낸다.',
    docs: ['DaemonSet', 'https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/', 'daemonset control-plane toleration'],
    lab: `# 노드가 하나인 kind에는 이 테인트가 없으므로 직접 붙인다
kubectl taint nodes cka-lab-control-plane node-role.kubernetes.io/control-plane:NoSchedule --overwrite
# 완성한 YAML을 agent.yaml로 저장한 뒤 적용한다
kubectl apply -f agent.yaml
kubectl rollout status daemonset/log-agent -n kube-system
# 톨러레이션이 없는 파드는 Pending으로 남는다
kubectl run web --image=nginx:1.27
kubectl wait pod/web --for=condition=PodScheduled=false --timeout=60s
kubectl get pods -A -o wide | grep -E 'log-agent|web'`,
    tags: ['DaemonSet', '톨러레이션', '스케줄링'],
  },
  {
    id: 'cka-wl-08',
    sub: 'cka-workload',
    kind: 'short',
    level: 2,
    title: '초기화 컨테이너를 사이드카로 바꾸기',
    prompt:
      '로그 전송 컨테이너를 앱보다 먼저 시작하고, 파드가 끝날 때까지 앱과 함께 계속 실행되게 하려고 한다. 이 컨테이너를 initContainers에 넣고 컨테이너의 restartPolicy에 ( ? )를 적으면 쿠버네티스가 사이드카로 다룬다. 들어갈 값을 쓰시오.',
    code: {
      language: 'yaml',
      content: `apiVersion: v1
kind: Pod
metadata:
  name: api
spec:
  initContainers:
    - name: log-shipper
      image: fluent/fluent-bit:3.2
      restartPolicy: ( ? )
  containers:
    - name: app
      image: nginx:1.27`,
    },
    answers: ['Always'],
    hints: ['파드 전체의 restartPolicy 기본값과 같은 값이다.', '끝나더라도 언제나 다시 시작한다는 뜻의 영어 단어이다.'],
    explanation:
      '일반 초기화 컨테이너는 끝나야 다음 컨테이너가 시작된다. restartPolicy: Always를 적은 초기화 컨테이너는 사이드카가 되어, 시작한 다음에 바로 뒤의 컨테이너로 넘어가고 파드가 끝날 때까지 실행된다. 앱보다 먼저 시작하고 나중에 종료되는 것이 보장되며, Job에서는 사이드카가 남아 있어도 작업이 완료로 처리된다.',
    docs: ['Sidecar Containers', 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/', 'sidecar initContainers restartPolicy'],
    steps: [
      { line: 7, title: 'log-shipper 시작', state: '사이드카 실행 중', note: '끝날 때까지 기다리지 않고 다음으로 넘어간다' },
      { line: 11, title: 'app 시작', state: '두 컨테이너가 함께 실행', note: 'READY는 2/2로 표시된다' },
      { title: '파드 종료', state: 'app 종료 → log-shipper 종료', note: '마지막 로그까지 보낼 수 있다' },
    ],
    lab: `kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: api
spec:
  initContainers:
    - name: log-shipper
      image: busybox:1.36
      restartPolicy: Always
      command: [sh, -c, "while true; do echo shipping; sleep 5; done"]
  containers:
    - name: app
      image: nginx:1.27
EOF
kubectl wait pod/api --for=condition=Ready --timeout=120s
# READY가 2/2로 나온다
kubectl get pod api
kubectl logs api -c log-shipper --tail=2`,
    tags: ['Sidecar', 'InitContainer', '멀티 컨테이너'],
  },
  {
    id: 'cka-wl-09',
    sub: 'cka-workload',
    kind: 'short',
    level: 3,
    title: '롤링 업데이트 중 최대 파드 수',
    prompt:
      '다음 디플로이먼트를 업데이트하는 동안 종료 중인 파드를 빼고 동시에 존재할 수 있는 파드는 최대 몇 개인지 숫자로 쓰시오.',
    code: {
      language: 'yaml',
      content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 10
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 25%
  selector:
    matchLabels: { app: web }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: nginx
          image: nginx:1.27`,
    },
    answers: ['13', '13개'],
    hints: ['replicas에 더 만들 수 있는 수를 더한다.', '두 비율은 소수점을 처리하는 방향이 서로 다르다. 더 만드는 쪽은 넉넉하게 계산한다.'],
    explanation:
      'maxSurge는 올림, maxUnavailable은 내림으로 계산한다. 10의 25%는 2.5이므로 더 만들 수 있는 파드는 3개, 줄어들 수 있는 파드는 2개이다. 따라서 업데이트하는 동안 파드는 최대 13개이고 준비된 파드는 최소 8개로 유지된다. 두 값의 기본값은 모두 25%이고 둘 다 0으로 둘 수는 없다.',
    docs: ['Deployments', DEPLOYMENT, 'max surge max unavailable rolling update'],
    steps: [
      { line: 6, title: '목표 파드 수', state: '10' },
      { line: 10, title: 'maxSurge', state: '10 × 0.25 = 2.5 → 3', note: '올림한다' },
      { line: 11, title: 'maxUnavailable', state: '10 × 0.25 = 2.5 → 2', note: '내림한다. 준비된 파드는 8개 이상이다' },
      { title: '최대 파드 수', state: '10 + 3 = 13' },
    ],
    tags: ['Deployment', '롤링 업데이트', 'maxSurge'],
  },
])
