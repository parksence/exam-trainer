import type { Cheatsheet } from '../../../types/exam.ts'

export const CHEATSHEETS: Cheatsheet[] = [
  {
    id: 'sheet-cka-kubectl',
    category: 'cka-workloads',
    title: 'kubectl 빠른 생성과 조회',
    summary: '시험장 초기 설정과 YAML 초안 만들기, JSONPath 조회를 한 장에 모은다',
    sections: [
      {
        heading: '시험 시작 직후 설정',
        items: [
          '과제마다 지정된 호스트나 컨텍스트로 옮겼는지 먼저 확인한다.',
          'alias k=kubectl과 자동 완성은 대개 준비되어 있다. 없으면 source <(kubectl completion bash)를 실행한다.',
          'export do="--dry-run=client -o yaml"을 등록하면 YAML 초안을 빨리 만들 수 있다.',
          'kubectl config set-context --current --namespace=이름으로 기본 네임스페이스를 바꾼다. 과제가 바뀌면 되돌린다.',
          'vim에서는 set expandtab tabstop=2 shiftwidth=2로 탭 대신 공백 두 칸을 쓴다.',
        ],
      },
      {
        heading: '명령으로 YAML 초안 만들기',
        table: {
          headers: ['만들 것', '명령 (끝에 $do를 붙이면 YAML 출력)'],
          rows: [
            ['파드', 'kubectl run web --image=nginx --port=80 --labels=app=web'],
            ['디플로이먼트', 'kubectl create deployment web --image=nginx --replicas=3'],
            ['서비스', 'kubectl expose deployment web --port=80 --target-port=8080 --type=NodePort'],
            ['ConfigMap', 'kubectl create configmap app --from-literal=KEY=값 --from-file=app.conf'],
            ['Secret', 'kubectl create secret generic db --from-literal=password=값'],
            ['Job', 'kubectl create job once --image=busybox -- date'],
            ['CronJob', 'kubectl create cronjob tick --image=busybox --schedule="*/5 * * * *" -- date'],
            ['Ingress', 'kubectl create ingress web --class=nginx --rule="a.example.com/*=web:80"'],
            ['Role', 'kubectl create role reader --verb=get,list --resource=pods'],
            ['HPA', 'kubectl autoscale deployment web --min=2 --max=10 --cpu=60%'],
          ],
        },
      },
      {
        heading: 'JSONPath와 출력 다듬기',
        table: {
          headers: ['하려는 일', '명령'],
          rows: [
            ['모든 파드의 이미지', "kubectl get pods -A -o jsonpath='{.items[*].spec.containers[*].image}'"],
            ['노드의 내부 IP', `kubectl get nodes -o jsonpath='{.items[*].status.addresses[?(@.type=="InternalIP")].address}'`],
            ['줄마다 이름과 노드', `kubectl get pods -o jsonpath='{range .items[*]}{.metadata.name}{"\\t"}{.spec.nodeName}{"\\n"}{end}'`],
            ['원하는 열만', 'kubectl get pods -o custom-columns=NAME:.metadata.name,NODE:.spec.nodeName'],
            ['정렬', 'kubectl get pods -A --sort-by=.metadata.creationTimestamp'],
            ['Secret 값 풀기', "kubectl get secret db -o jsonpath='{.data.password}' | base64 -d"],
            ['필드 설명 찾기', 'kubectl explain deployment.spec.strategy --recursive'],
          ],
        },
      },
      {
        heading: '리소스 단축명',
        table: {
          headers: ['리소스', '단축명'],
          rows: [
            ['pods', 'po'],
            ['deployments', 'deploy'],
            ['services', 'svc'],
            ['configmaps', 'cm'],
            ['serviceaccounts', 'sa'],
            ['persistentvolumeclaims', 'pvc'],
            ['networkpolicies', 'netpol'],
            ['storageclasses', 'sc'],
            ['daemonsets', 'ds'],
            ['ingresses', 'ing'],
          ],
        },
      },
    ],
    pitfalls: [
      '--dry-run client처럼 띄어 쓰면 안 된다. 값은 등호로 붙인다.',
      'logs에서 -f는 파일이 아니라 follow이고 -p는 previous이다.',
      '-- 뒤에 쓴 글자는 kubectl의 플래그가 아니라 컨테이너에 넘기는 명령이다. -n은 -- 앞에 쓴다.',
      '네임스페이스를 적지 않으면 현재 컨텍스트의 네임스페이스에 만들어진다. 다른 곳에 만든 답은 점수를 받지 못한다.',
    ],
  },
  {
    id: 'sheet-cka-cluster',
    category: 'cka-arch',
    title: 'kubeadm, etcd, RBAC, Helm',
    summary: '클러스터 업그레이드와 백업, 권한, 패키지 관리의 순서와 명령',
    sections: [
      {
        heading: 'kubeadm 업그레이드 순서',
        table: {
          headers: ['단계', '첫 컨트롤 플레인', '나머지 노드'],
          rows: [
            ['1. 저장소와 kubeadm', '마이너 버전 저장소로 바꾸고 kubeadm 올리기', '같음'],
            ['2. 구성 요소', 'kubeadm upgrade plan, kubeadm upgrade apply v1.38.0', 'kubeadm upgrade node'],
            ['3. 비우기', 'kubectl drain 노드 --ignore-daemonsets', '같음'],
            ['4. kubelet', 'kubelet과 kubectl 올리기, daemon-reload, restart kubelet', '같음'],
            ['5. 되돌리기', 'kubectl uncordon 노드', '같음'],
          ],
        },
      },
      {
        heading: 'kubeadm 관리 명령',
        table: {
          headers: ['하려는 일', '명령'],
          rows: [
            ['조인 명령 만들기', 'kubeadm token create --print-join-command'],
            ['인증서 만료일', 'kubeadm certs check-expiration'],
            ['인증서 갱신', 'kubeadm certs renew all'],
            ['클러스터 만들기', 'kubeadm init --pod-network-cidr=10.244.0.0/16'],
            ['kubeconfig 준비', 'mkdir -p ~/.kube && cp /etc/kubernetes/admin.conf ~/.kube/config'],
          ],
        },
      },
      {
        heading: 'etcd 백업과 복원',
        items: [
          '인증서 경로는 /etc/kubernetes/manifests/etcd.yaml에서 찾는다.',
          '백업: ETCDCTL_API=3 etcdctl snapshot save 파일 --endpoints=https://127.0.0.1:2379 --cacert=ca.crt --cert=server.crt --key=server.key',
          '확인: etcdutl snapshot status 파일 -w table',
          '복원: etcdutl snapshot restore 파일 --data-dir=/var/lib/etcd-restore',
          '적용: etcd.yaml에서 데이터 볼륨의 hostPath.path를 새 디렉토리로 바꾸고 1~2분 기다린다.',
        ],
      },
      {
        heading: 'RBAC',
        table: {
          headers: ['필요한 범위', '역할', '바인딩'],
          rows: [
            ['네임스페이스 하나', 'Role 또는 ClusterRole', 'RoleBinding'],
            ['모든 네임스페이스', 'ClusterRole', 'ClusterRoleBinding'],
            ['노드나 PV 같은 클러스터 리소스', 'ClusterRole', 'ClusterRoleBinding'],
          ],
        },
        items: [
          '서비스어카운트는 바인딩에서 --serviceaccount=네임스페이스:이름으로 적는다.',
          '확인할 때는 kubectl auth can-i 동작 리소스 --as=system:serviceaccount:네임스페이스:이름 -n 대상으로 적는다.',
          'roleRef는 만든 뒤에 바꿀 수 없다. 지우고 다시 만든다.',
        ],
      },
      {
        heading: 'Helm과 Kustomize',
        table: {
          headers: ['하려는 일', '명령'],
          rows: [
            ['저장소 등록', 'helm repo add 이름 주소 && helm repo update'],
            ['차트 버전 찾기', 'helm search repo 이름 --versions'],
            ['설치 또는 업그레이드', 'helm upgrade --install 릴리스 저장소/차트 --version 버전 -n 네임스페이스 --create-namespace'],
            ['매니페스트만 출력', 'helm template 릴리스 저장소/차트 -f values.yaml'],
            ['되돌리기', 'helm rollback 릴리스 리비전 -n 네임스페이스'],
            ['삭제', 'helm uninstall 릴리스 -n 네임스페이스'],
            ['Kustomize 미리 보기', 'kubectl kustomize 디렉토리'],
            ['Kustomize 적용', 'kubectl apply -k 디렉토리'],
          ],
        },
      },
      {
        heading: '확장 인터페이스와 CRD',
        items: [
          'CNI는 네트워크이고 설정은 /etc/cni/net.d, 실행 파일은 /opt/cni/bin에 있다.',
          'CRI는 컨테이너 런타임이고 crictl로 살펴본다. CSI는 저장 장치이고 kubectl get csidrivers로 확인한다.',
          'CRD는 kubectl get crd로 나열하고 kubectl explain으로 필드를 본다. 오퍼레이터는 CRD와 이를 처리하는 컨트롤러의 묶음이다.',
        ],
      },
    ],
    pitfalls: [
      '마이너 버전은 한 단계씩만 올린다. 1.36에서 1.38로 바로 갈 수 없다.',
      'kubeadm upgrade apply는 kubelet을 올리지 않는다. kubelet까지 올려야 get nodes의 버전이 바뀐다.',
      'uncordon을 빠뜨리면 노드가 SchedulingDisabled로 남아 감점된다.',
      'etcd 복원은 비어 있거나 없는 디렉토리에 한다. 기존 /var/lib/etcd에 덮어쓰지 않는다.',
    ],
  },
  {
    id: 'sheet-cka-network',
    category: 'cka-net',
    title: 'Gateway API, Ingress, NetworkPolicy, DNS',
    summary: '트래픽을 들이고 나누고 막는 리소스의 필드와 규칙',
    sections: [
      {
        heading: 'Gateway API 세 리소스',
        table: {
          headers: ['리소스', '정하는 것', '핵심 필드'],
          rows: [
            ['GatewayClass', '처리할 컨트롤러', 'spec.controllerName'],
            ['Gateway', '받을 포트, 프로토콜, TLS', 'gatewayClassName, listeners, tls.certificateRefs, allowedRoutes'],
            ['HTTPRoute', '호스트와 경로에 따른 목적지', 'parentRefs, hostnames, rules.matches, rules.backendRefs'],
          ],
        },
        items: [
          '경로는 Exact, PathPrefix, RegularExpression으로 비교한다.',
          '한 match 안의 path와 headers는 AND이고, matches의 항목끼리는 OR이다.',
          '같은 규칙의 backendRefs에 weight를 적으면 비율대로 나뉜다. 기본값은 1이다.',
        ],
      },
      {
        heading: 'Ingress를 Gateway API로 옮기기',
        table: {
          headers: ['Ingress', 'Gateway API'],
          rows: [
            ['ingressClassName', 'Gateway의 gatewayClassName'],
            ['tls.secretName', 'Gateway의 listeners.tls.certificateRefs'],
            ['rules.host', 'HTTPRoute의 hostnames'],
            ['pathType: Prefix', 'matches.path.type: PathPrefix'],
            ['backend.service', 'backendRefs의 name과 port'],
          ],
        },
      },
      {
        heading: 'NetworkPolicy 규칙',
        table: {
          headers: ['원하는 동작', '적는 방법'],
          rows: [
            ['모든 파드 고르기', 'podSelector: {}'],
            ['들어오는 연결 모두 막기', 'policyTypes: [Ingress]만 적고 ingress는 비운다'],
            ['들어오는 연결 모두 허용', 'ingress: [{}]'],
            ['두 조건 모두 맞아야 함(AND)', '빼기 기호 하나 아래에 namespaceSelector와 podSelector를 함께'],
            ['하나만 맞아도 됨(OR)', '빼기 기호를 각각 붙여 항목을 나눈다'],
            ['특정 네임스페이스', 'namespaceSelector에 kubernetes.io/metadata.name: 이름'],
          ],
        },
        items: ['egress를 제한하면 DNS도 막힌다. kube-system으로 UDP와 TCP 53을 함께 연다.'],
      },
      {
        heading: '서비스와 DNS',
        table: {
          headers: ['항목', '기억할 것'],
          rows: [
            ['port, targetPort, nodePort', '서비스 포트, 컨테이너 포트, 노드 포트(30000~32767)'],
            ['서비스 이름', '서비스.네임스페이스.svc.cluster.local'],
            ['ExternalName', 'spec.externalName의 도메인을 CNAME으로 돌려준다'],
            ['헤드리스 서비스', 'clusterIP: None. 파드의 IP를 바로 돌려준다'],
            ['CoreDNS 설정', 'kube-system의 ConfigMap coredns에 있는 Corefile'],
            ['이름 확인', 'kubectl run t --rm -it --restart=Never --image=busybox:1.36 -- nslookup 이름'],
          ],
        },
      },
    ],
    pitfalls: [
      'Gateway의 allowedRoutes 기본값은 Same이다. 다른 네임스페이스의 HTTPRoute는 허용해야 연결된다.',
      'policyTypes의 값은 Ingress, Egress처럼 대문자로 시작하고 규칙 필드는 ingress, egress이다.',
      'podSelector만 적은 from 항목은 정책이 있는 네임스페이스의 파드만 고른다.',
      'NetworkPolicy는 지원하는 CNI가 있어야 동작한다. 지원하지 않으면 만들어져도 막지 않는다.',
    ],
  },
  {
    id: 'sheet-cka-workloads',
    category: 'cka-workloads',
    title: '워크로드, 스케줄링, 스토리지',
    summary: '배포와 자동 확장, 배치 규칙, 볼륨 연결에서 자주 쓰는 값',
    sections: [
      {
        heading: '배포와 스케일링',
        table: {
          headers: ['하려는 일', '명령'],
          rows: [
            ['이미지 바꾸기', 'kubectl set image deployment/web 컨테이너=이미지:태그'],
            ['진행 확인', 'kubectl rollout status deployment/web'],
            ['이력 보기', 'kubectl rollout history deployment/web --revision=2'],
            ['되돌리기', 'kubectl rollout undo deployment/web --to-revision=2'],
            ['다시 띄우기', 'kubectl rollout restart deployment/web'],
            ['개수 바꾸기', 'kubectl scale deployment/web --replicas=5'],
            ['요청과 제한', 'kubectl set resources deployment web --requests=cpu=100m --limits=memory=256Mi'],
          ],
        },
        items: [
          'maxSurge는 올림, maxUnavailable은 내림으로 계산하고 기본값은 모두 25%이다.',
          'HPA는 autoscaling/v2를 쓴다. 사용률은 Utilization과 averageUtilization, 절대량은 AverageValue와 averageValue로 적는다.',
        ],
      },
      {
        heading: '워크로드 고르기',
        table: {
          headers: ['리소스', '쓰는 때'],
          rows: [
            ['Deployment', '상태가 없는 서비스'],
            ['StatefulSet', '고정된 이름과 파드마다 볼륨이 필요할 때'],
            ['DaemonSet', '노드마다 하나씩 띄울 때'],
            ['Job', '끝까지 한 번 실행할 때. backoffLimit, completions, parallelism'],
            ['CronJob', '정해진 시각마다 실행할 때. schedule, concurrencyPolicy'],
            ['사이드카', 'initContainers에 restartPolicy: Always를 적는다'],
          ],
        },
      },
      {
        heading: '스케줄링 규칙',
        table: {
          headers: ['방법', '적는 곳', '동작'],
          rows: [
            ['nodeSelector', '파드', '라벨이 모두 같은 노드에만'],
            ['nodeAffinity required', '파드', '맞는 노드가 없으면 Pending'],
            ['nodeAffinity preferred', '파드', '맞으면 점수를 더하고 없어도 배치'],
            ['Taint', '노드', '견디지 못하는 파드를 밀어낸다'],
            ['Toleration', '파드', '테인트가 있는 노드에 갈 수 있게 한다'],
          ],
        },
        items: ['테인트의 효과는 NoSchedule, PreferNoSchedule, NoExecute이다. NoExecute는 실행 중인 파드도 내보낸다.'],
      },
      {
        heading: 'PV와 PVC',
        table: {
          headers: ['항목', '값과 의미'],
          rows: [
            ['연결 조건', 'storageClassName이 같고, 접근 모드를 지원하고, 요청 ≤ 용량'],
            ['ReadWriteOnce (RWO)', '노드 하나에서 읽기와 쓰기'],
            ['ReadOnlyMany (ROX)', '여러 노드에서 읽기'],
            ['ReadWriteMany (RWX)', '여러 노드에서 읽기와 쓰기'],
            ['ReadWriteOncePod (RWOP)', '파드 하나에서 읽기와 쓰기'],
            ['Retain', 'PVC를 지워도 PV와 데이터가 남는다'],
            ['Delete', 'PV와 저장 공간까지 지운다. 동적 프로비저닝의 기본값'],
          ],
        },
      },
      {
        heading: 'StorageClass와 임시 볼륨',
        items: [
          'volumeBindingMode: WaitForFirstConsumer는 파드가 배치될 때까지 볼륨 생성을 미룬다.',
          'allowVolumeExpansion: true여야 PVC를 늘릴 수 있다. 줄일 수는 없다.',
          '기본 클래스는 storageclass.kubernetes.io/is-default-class 어노테이션으로 정한다.',
          'emptyDir은 파드와 함께 사라지고, hostPath는 노드에 남는다.',
        ],
      },
    ],
    pitfalls: [
      'set image의 등호 왼쪽은 디플로이먼트가 아니라 컨테이너 이름이다.',
      'requests가 없는 컨테이너는 HPA가 사용률을 계산하지 못한다.',
      'Secret 볼륨의 필드는 secretName이고 ConfigMap 볼륨은 name이다.',
      'StorageClass에는 spec이 없다. provisioner와 reclaimPolicy를 최상위에 적는다.',
    ],
  },
  {
    id: 'sheet-cka-troubleshoot',
    category: 'cka-troubleshoot',
    title: '장애 진단 체크리스트',
    summary: '파드, 노드, 컨트롤 플레인, 네트워크 장애를 증상에서 원인으로 좁혀 가는 순서',
    sections: [
      {
        heading: '파드 상태별 원인',
        table: {
          headers: ['상태', '흔한 원인', '확인'],
          rows: [
            ['Pending', '자원 부족, 테인트, 라벨 불일치, 연결되지 않은 PVC', 'describe pod의 FailedScheduling'],
            ['ImagePullBackOff', '이미지 이름이나 태그, 레지스트리 인증', '이벤트의 not found, unauthorized'],
            ['CreateContainerConfigError', '없는 ConfigMap이나 Secret, 없는 키', '이벤트의 not found'],
            ['CrashLoopBackOff', '앱 오류, 잘못된 command, livenessProbe', 'logs --previous, 종료 코드'],
            ['OOMKilled (137)', '메모리 제한 초과', 'describe의 Last State'],
            ['Running, READY 0/1', 'readinessProbe의 경로나 포트', '이벤트의 Unhealthy'],
          ],
        },
      },
      {
        heading: '노드가 NotReady일 때',
        items: [
          'kubectl describe node로 Conditions와 Taints를 확인한다.',
          '노드에서 systemctl status kubelet을 보고, 멈췄으면 systemctl enable --now kubelet으로 시작한다.',
          '시작에 실패하면 journalctl -u kubelet --no-pager로 이유를 찾는다. 설정은 /var/lib/kubelet/config.yaml에 있다.',
          'systemctl status containerd로 런타임을 확인하고, /etc/cni/net.d가 비어 있지 않은지 본다.',
          'df -h와 free -m으로 디스크와 메모리 부족을 확인한다.',
        ],
      },
      {
        heading: '컨트롤 플레인 장애',
        table: {
          headers: ['증상', '의심할 곳'],
          rows: [
            ['kubectl이 connection refused', 'kube-apiserver나 etcd. crictl ps -a와 crictl logs로 확인'],
            ['새 파드가 이벤트 없이 Pending', 'kube-scheduler'],
            ['디플로이먼트를 늘려도 파드가 안 생김', 'kube-controller-manager'],
            ['x509 certificate has expired', 'kubeadm certs check-expiration, kubeadm certs renew all'],
            ['컨테이너가 아예 안 만들어짐', '매니페스트의 YAML 문법. journalctl -u kubelet'],
          ],
        },
        items: [
          '정적 파드의 정의는 /etc/kubernetes/manifests에 있고 저장하면 다시 뜬다.',
          '기본 포트는 API 서버 6443, etcd 2379와 2380, kubelet 10250이다.',
        ],
      },
      {
        heading: '서비스와 네트워크 장애',
        table: {
          headers: ['확인 순서', '명령', '문제가 있으면'],
          rows: [
            ['1. 엔드포인트', 'kubectl get endpointslices -l kubernetes.io/service-name=이름', 'selector와 라벨, readiness를 맞춘다'],
            ['2. 포트', 'kubectl describe service 이름', 'targetPort를 컨테이너 포트로 고친다'],
            ['3. 정책', 'kubectl get networkpolicy -A', '필요한 연결을 허용한다'],
            ['4. 이름', 'nslookup 서비스.네임스페이스', 'CoreDNS 파드와 Corefile을 본다'],
            ['5. 프록시', 'kubectl get pods -n kube-system -l k8s-app=kube-proxy', '로그와 ConfigMap을 확인한다'],
          ],
        },
      },
    ],
    pitfalls: [
      'CrashLoopBackOff는 원인이 아니라 재시작을 기다리는 상태이다. 직전 컨테이너의 로그와 종료 코드를 본다.',
      '매니페스트를 고치기 전에 /etc/kubernetes/manifests 밖에 복사한다. 같은 디렉토리에 두면 파드가 하나 더 뜰 수 있다.',
      '미러 파드는 kubectl edit으로 고칠 수 없다. 노드의 파일을 고친다.',
      'IP로는 되고 이름으로는 안 되면 DNS 문제이다. 서비스부터 고치지 않는다.',
    ],
  },
]
