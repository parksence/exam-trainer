import type { TrackContent } from './content.ts'

export const CKA: TrackContent = {
  questions: [
    {
      id: 'cka-ts-01',
      track: 'cka',
      category: 'cka-troubleshoot',
      subcategory: 'cka-debug',
      type: 'cli-command',
      difficulty: 1,
      title: '재시작한 컨테이너의 직전 로그',
      prompt:
        'payments 네임스페이스의 파드 api는 컨테이너가 app과 sidecar 두 개이다. app 컨테이너가 CrashLoopBackOff 상태로 재시작을 반복한다. 재시작하기 직전에 종료된 app 컨테이너의 로그를 출력하는 kubectl 명령을 쓰시오.',
      answers: ['kubectl logs api -c app -n payments --previous', 'kubectl logs api app -n payments --previous'],
      matchMode: 'cli-equivalent',
      hints: ['지금 떠 있는 컨테이너가 아니라 바로 앞 컨테이너의 기록이 필요하다.', '네임스페이스, 컨테이너 이름, 직전 인스턴스를 고르는 플래그가 하나씩 필요하다.'],
      explanation:
        '컨테이너가 재시작하면 kubectl logs는 새로 뜬 컨테이너의 로그만 보여 준다. 종료된 직전 컨테이너의 로그는 --previous(-p)로 본다. 컨테이너가 여러 개인 파드에서는 -c로 이름을 지정한다. 로그가 비어 있으면 kubectl describe pod의 Last State에서 종료 코드와 이유(OOMKilled 등)를 확인한다.',
      docsRef: {
        label: 'Debug Running Pods',
        url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
        keywords: 'logs previous',
      },
      localLab: `# 연습용 클러스터를 만들면 kubectl이 이 클러스터를 가리킨다
kind create cluster --name cka-lab
kubectl create namespace payments
# 메시지를 남기고 바로 종료하는 컨테이너를 띄운다
kubectl run api -n payments --image=busybox:1.36 -- sh -c 'echo db connection refused; exit 1'
kubectl get pod api -n payments --watch
# 이 파드는 컨테이너가 하나이고 이름이 파드와 같은 api이다
kubectl logs api -c api -n payments --previous
kind delete cluster --name cka-lab`,
      tags: ['kubectl logs', 'CrashLoopBackOff', '트러블슈팅'],
      source: 'builtin',
    },
    {
      id: 'cka-arch-01',
      track: 'cka',
      category: 'cka-arch',
      subcategory: 'cka-rbac',
      type: 'cli-command',
      difficulty: 2,
      title: '파드 조회 전용 Role 만들기',
      prompt:
        'dev 네임스페이스 안에서만 파드를 get, list, watch 할 수 있는 Role을 pod-reader라는 이름으로 만드는 kubectl 명령을 한 줄로 쓰시오. YAML 파일은 쓰지 않는다.',
      answers: ['kubectl create role pod-reader --verb=get,list,watch --resource=pods -n dev'],
      matchMode: 'cli-equivalent',
      hints: ['클러스터 전체가 아니라 네임스페이스 하나에만 적용되는 권한 묶음이다.', '허용할 동작과 대상 리소스를 각각 다른 플래그로 적는다.'],
      explanation:
        'Role은 네임스페이스 안의 권한이고 ClusterRole은 클러스터 전체의 권한이다. create role은 --verb와 --resource를 받으며, 여러 동작은 쉼표로 나열하거나 플래그를 되풀이해 적는다. Role만으로는 아무에게도 권한이 생기지 않으므로 RoleBinding으로 사용자나 서비스어카운트에 연결한 뒤 kubectl auth can-i로 확인한다.',
      docsRef: {
        label: 'Using RBAC Authorization',
        url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
        keywords: 'kubectl create role',
      },
      localLab: `# 연습용 클러스터를 만들면 kubectl이 이 클러스터를 가리킨다
kind create cluster --name cka-lab
kubectl create namespace dev
kubectl create serviceaccount viewer -n dev
kubectl create role pod-reader --verb=get,list,watch --resource=pods -n dev
kubectl create rolebinding viewer-pods --role=pod-reader --serviceaccount=dev:viewer -n dev
# 첫 번째는 yes, 두 번째는 no가 나와야 한다
kubectl auth can-i list pods -n dev --as=system:serviceaccount:dev:viewer
kubectl auth can-i delete pods -n dev --as=system:serviceaccount:dev:viewer
kind delete cluster --name cka-lab`,
      tags: ['RBAC', 'Role', 'kubectl create'],
      source: 'builtin',
    },
    {
      id: 'cka-net-01',
      track: 'cka',
      category: 'cka-net',
      subcategory: 'cka-network',
      type: 'yaml-blank',
      difficulty: 2,
      title: '프런트엔드만 DB에 접속하게 하기',
      prompt:
        'shop 네임스페이스에서 app=db 라벨이 붙은 파드가 같은 네임스페이스의 role=frontend 파드에서 오는 TCP 5432 연결만 받도록 하려고 한다. 빈칸 ㉠~㉢에 들어갈 말을 쓰시오. 같은 기호에는 같은 말이 들어간다.',
      code: {
        language: 'yaml',
        content: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-allow-frontend
  namespace: shop
spec:
  ( ㉠ ):
    matchLabels:
      app: db
  policyTypes:
    - ( ㉡ )
  ingress:
    - ( ㉢ ):
        - ( ㉠ ):
            matchLabels:
              role: frontend
      ports:
        - protocol: TCP
          port: 5432`,
      },
      answers: ['podSelector, Ingress, from'],
      matchMode: 'keyword-all',
      hints: ['㉠은 라벨로 대상을 고르는 필드이고 두 곳에 똑같이 쓰인다.', '들어오는 방향의 규칙은 출발지를, 나가는 방향의 규칙은 목적지를 적는다.'],
      explanation:
        'spec 바로 아래의 podSelector는 정책을 적용할 파드를, from 아래의 podSelector는 접속을 허용할 출발지 파드를 고른다. policyTypes에 Ingress를 적으면 대상 파드로 들어오는 연결은 규칙에 맞는 것만 허용된다. policyTypes의 값은 첫 글자가 대문자이고, 규칙을 적는 ingress 필드는 소문자이다.',
      docsRef: {
        label: 'Network Policies',
        url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
        keywords: 'NetworkPolicy ingress podSelector',
      },
      localLab: `# 연습용 클러스터를 만들면 kubectl이 이 클러스터를 가리킨다
kind create cluster --name cka-lab
kubectl create namespace shop
kubectl run db -n shop --image=postgres:16 --labels=app=db --env=POSTGRES_PASSWORD=lab --port=5432 --expose
kubectl wait pod/db -n shop --for=condition=Ready --timeout=120s
# 완성한 YAML을 netpol.yaml로 저장한 뒤 적용한다
kubectl apply -f netpol.yaml
# 첫 번째는 연결되고, 라벨이 없는 두 번째는 시간 초과로 실패해야 한다
kubectl run ok -n shop --rm -it --restart=Never --labels=role=frontend --image=busybox:1.36 -- nc -zv -w 3 db 5432
kubectl run blocked -n shop --rm -it --restart=Never --image=busybox:1.36 -- nc -zv -w 3 db 5432
kind delete cluster --name cka-lab`,
      tags: ['NetworkPolicy', 'podSelector', '네트워크 정책'],
      source: 'builtin',
    },
    {
      id: 'cka-wl-01',
      track: 'cka',
      category: 'cka-workloads',
      subcategory: 'cka-workload',
      type: 'cli-command',
      difficulty: 2,
      title: '특정 리비전으로 롤백',
      prompt:
        'prod 네임스페이스의 디플로이먼트 web에 새 이미지를 배포한 뒤 장애가 생겼다. rollout history를 보니 리비전 2가 정상이었다. web을 리비전 2로 되돌리는 kubectl 명령을 쓰시오.',
      answers: ['kubectl rollout undo deployment/web --to-revision=2 -n prod'],
      matchMode: 'cli-equivalent',
      hints: ['배포 이력을 다루는 서브커맨드에 되돌리는 동작이 있다.', '번호를 지정하지 않으면 바로 앞 리비전으로 돌아간다.'],
      explanation:
        'kubectl rollout undo는 디플로이먼트를 이전 리비전의 파드 템플릿으로 되돌린다. --to-revision을 빼면 바로 앞 리비전으로 돌아가므로, 정상이던 번호를 rollout history로 확인하고 지정한다. 되돌린 뒤에는 rollout status로 끝까지 배포되었는지 확인한다. 되돌리는 것도 새 배포라서 리비전 번호가 하나 늘어난다.',
      docsRef: {
        label: 'Deployments',
        url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
        keywords: 'rolling back to a previous revision',
      },
      localLab: `# 연습용 클러스터를 만들면 kubectl이 이 클러스터를 가리킨다
kind create cluster --name cka-lab
kubectl create namespace prod
kubectl create deployment web -n prod --image=nginx:1.26
kubectl rollout status deployment/web -n prod
kubectl set image deployment/web nginx=nginx:1.27 -n prod
kubectl rollout status deployment/web -n prod
# 없는 태그를 배포해 장애를 만든다. 이때 정상 리비전은 2이다
kubectl set image deployment/web nginx=nginx:no-such-tag -n prod
kubectl rollout history deployment/web -n prod
kubectl rollout undo deployment/web --to-revision=2 -n prod
kubectl rollout status deployment/web -n prod
kind delete cluster --name cka-lab`,
      tags: ['Deployment', '롤백', 'kubectl rollout'],
      source: 'builtin',
    },
    {
      id: 'cka-st-01',
      track: 'cka',
      category: 'cka-storage',
      subcategory: 'cka-storage',
      type: 'short-answer',
      difficulty: 2,
      title: '파드가 뜰 때까지 볼륨 연결 미루기',
      prompt:
        '존마다 디스크가 따로 있는 클러스터에서 PVC를 만들자마자 볼륨이 생성되어, 파드가 배치된 노드와 볼륨의 존이 어긋나는 문제가 있다. PVC를 쓰는 파드가 스케줄링될 때까지 볼륨 생성과 연결을 미루려면 StorageClass의 volumeBindingMode에 어떤 값을 써야 하는지 쓰시오.',
      answers: ['WaitForFirstConsumer'],
      matchMode: 'case-insensitive',
      hints: ['기본값인 Immediate는 PVC가 만들어지는 즉시 연결한다.', '볼륨을 처음으로 쓰는 쪽을 기다린다는 뜻의 영어 이름이다.'],
      explanation:
        'WaitForFirstConsumer를 쓰면 PVC는 파드가 스케줄링될 때까지 Pending 상태로 남고, 스케줄러가 고른 노드의 위치에 맞춰 볼륨을 만든다. 그래서 이 모드에서 파드가 없는 PVC가 Pending인 것은 장애가 아니다. kubectl describe pvc의 이벤트에 waiting for first consumer라는 메시지가 보인다.',
      docsRef: {
        label: 'Storage Classes',
        url: 'https://kubernetes.io/docs/concepts/storage/storage-classes/',
        keywords: 'volume binding mode',
      },
      localLab: `# 연습용 클러스터를 만들면 kubectl이 이 클러스터를 가리킨다
kind create cluster --name cka-lab
# kind의 기본 StorageClass인 standard의 VOLUMEBINDINGMODE 열을 확인한다
kubectl get storageclass
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
EOF
# 파드가 없으므로 Pending이고, 이벤트에 이유가 나온다
kubectl describe pvc data
kind delete cluster --name cka-lab`,
      tags: ['StorageClass', 'PVC', '동적 프로비저닝'],
      source: 'builtin',
    },
  ],
  flashcards: [
    {
      id: 'cka-card-debug-01',
      category: 'cka-troubleshoot',
      subcategory: 'cka-debug',
      front: '파드가 CrashLoopBackOff일 때 가장 먼저 볼 두 가지는?',
      back: 'kubectl logs --previous로 직전 컨테이너의 로그를 보고, kubectl describe pod의 Last State와 Events에서 종료 코드와 이유를 확인한다.',
      mnemonic: '로그는 직전 것, 이유는 describe',
      tags: ['CrashLoopBackOff', 'kubectl logs', '트러블슈팅'],
    },
    {
      id: 'cka-card-rbac-01',
      category: 'cka-arch',
      subcategory: 'cka-rbac',
      front: 'Role, ClusterRole, RoleBinding, ClusterRoleBinding은 무엇이 다른가?',
      back: 'Role은 네임스페이스 안의 권한, ClusterRole은 클러스터 전체의 권한이고, Binding은 그 권한을 사용자나 서비스어카운트에 연결한다. ClusterRole을 RoleBinding으로 연결하면 그 네임스페이스에서만 쓸 수 있다.',
      tags: ['RBAC', 'Role'],
    },
    {
      id: 'cka-card-netpol-01',
      category: 'cka-net',
      subcategory: 'cka-network',
      front: 'NetworkPolicy가 하나도 없는 네임스페이스의 파드는 어떤 연결을 받는가?',
      back: '모든 연결을 받는다. 어떤 정책이 파드를 Ingress 대상으로 고르는 순간부터 그 파드로 들어오는 연결은 규칙에 맞는 것만 허용된다.',
      mnemonic: '정책이 없으면 모두 허용, 고르는 순간 나머지는 차단',
      tags: ['NetworkPolicy', '네트워크 정책'],
    },
    {
      id: 'cka-card-rollout-01',
      category: 'cka-workloads',
      subcategory: 'cka-workload',
      front: '디플로이먼트를 되돌릴 때 쓰는 rollout 서브커맨드 세 가지는?',
      back: 'history로 정상이던 리비전 번호를 찾고, undo --to-revision으로 되돌린 뒤, status로 배포가 끝났는지 확인한다.',
      tags: ['Deployment', '롤백', 'kubectl rollout'],
    },
    {
      id: 'cka-card-pvc-01',
      category: 'cka-storage',
      subcategory: 'cka-storage',
      front: 'PVC가 Pending에서 멈춰 있을 때 확인할 것은?',
      back: 'StorageClass 이름, 요청 용량, 접근 모드가 맞는 PV나 프로비저너가 있는지 본다. volumeBindingMode가 WaitForFirstConsumer이면 PVC를 쓰는 파드가 생길 때까지 Pending인 것이 정상이다.',
      tags: ['PVC', 'StorageClass', '동적 프로비저닝'],
    },
  ],
  cheatsheets: [
    {
      id: 'cka-sheet-kubectl',
      category: 'cka-troubleshoot',
      title: 'CKA 필수 kubectl',
      summary: '과제마다 되풀이해 쓰는 조회, 생성, 확인 명령',
      sections: [
        {
          heading: '시험 시작 직후 설정',
          items: [
            '과제마다 지정된 호스트나 컨텍스트로 옮겼는지 먼저 확인한다.',
            'export do="--dry-run=client -o yaml"을 등록하면 YAML 초안을 빨리 만들 수 있다.',
            'kubectl config set-context --current --namespace=이름으로 기본 네임스페이스를 바꾼다.',
          ],
        },
        {
          heading: '자주 쓰는 명령',
          table: {
            headers: ['하려는 일', '명령'],
            rows: [
              ['YAML 초안 만들기', 'kubectl create deployment web --image=nginx --dry-run=client -o yaml'],
              ['직전 컨테이너 로그', 'kubectl logs 파드 -c 컨테이너 --previous'],
              ['권한 확인', 'kubectl auth can-i 동작 리소스 --as=사용자 -n 네임스페이스'],
              ['특정 리비전으로 롤백', 'kubectl rollout undo deployment/이름 --to-revision=번호'],
              ['노드 비우기', 'kubectl drain 노드 --ignore-daemonsets --delete-emptydir-data'],
              ['최근 이벤트 보기', 'kubectl get events -A --sort-by=.metadata.creationTimestamp'],
            ],
          },
        },
        {
          heading: '리소스 단축명',
          table: {
            headers: ['리소스', '단축명'],
            rows: [
              ['deployments', 'deploy'],
              ['services', 'svc'],
              ['persistentvolumeclaims', 'pvc'],
              ['networkpolicies', 'netpol'],
              ['storageclasses', 'sc'],
            ],
          },
        },
      ],
      pitfalls: [
        '--dry-run client처럼 띄어 쓰면 안 된다. 값은 등호로 붙인다.',
        'logs에서 -f는 파일이 아니라 follow이고 -p는 previous이다.',
        '-- 뒤에 쓴 글자는 kubectl의 플래그가 아니라 컨테이너에 넘기는 명령이다.',
      ],
    },
  ],
  mockSets: [],
}
