import { buildQuestions } from './build.ts'

const RBAC = 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/'
const ETCD = 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/'
const UPGRADE = 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/'

/** 클러스터 아키텍처, 설치와 구성 15문항 (25%) */
export const ARCH = buildQuestions('cka-arch', [
  {
    id: 'cka-arch-01',
    sub: 'cka-rbac',
    kind: 'cli',
    level: 2,
    title: '파드 조회 전용 Role 만들기',
    prompt:
      'dev 네임스페이스 안에서만 파드를 get, list, watch 할 수 있는 Role을 pod-reader라는 이름으로 만드는 kubectl 명령을 한 줄로 쓰시오. YAML 파일은 쓰지 않는다.',
    answers: ['kubectl create role pod-reader --verb=get,list,watch --resource=pods -n dev'],
    hints: ['클러스터 전체가 아니라 네임스페이스 하나에만 적용되는 권한 묶음이다.', '허용할 동작과 대상 리소스를 각각 다른 플래그로 적는다.'],
    explanation:
      'Role은 네임스페이스 안의 권한이고 ClusterRole은 클러스터 전체의 권한이다. create role은 --verb와 --resource를 받으며, 여러 동작은 쉼표로 나열하거나 플래그를 되풀이해 적는다. Role만으로는 아무에게도 권한이 생기지 않으므로 RoleBinding으로 사용자나 서비스어카운트에 연결한 뒤 kubectl auth can-i로 확인한다.',
    docs: ['Using RBAC Authorization', RBAC, 'kubectl create role'],
    lab: `kubectl create namespace dev
kubectl create serviceaccount viewer -n dev
kubectl create role pod-reader --verb=get,list,watch --resource=pods -n dev
kubectl create rolebinding viewer-pods --role=pod-reader --serviceaccount=dev:viewer -n dev
# 첫 번째는 yes, 두 번째는 no가 나와야 한다
kubectl auth can-i list pods -n dev --as=system:serviceaccount:dev:viewer
kubectl auth can-i delete pods -n dev --as=system:serviceaccount:dev:viewer`,
    tags: ['RBAC', 'Role', 'kubectl create'],
  },
  {
    id: 'cka-arch-02',
    sub: 'cka-rbac',
    kind: 'cli',
    level: 2,
    title: 'ClusterRole을 한 네임스페이스에만 연결하기',
    prompt:
      'ci 네임스페이스의 서비스어카운트 deployer가 staging 네임스페이스에서만 기본 ClusterRole인 edit의 권한을 쓰게 하려고 한다. deployer-edit이라는 이름으로 필요한 바인딩을 만드는 kubectl 명령을 쓰시오.',
    answers: ['kubectl create rolebinding deployer-edit --clusterrole=edit --serviceaccount=ci:deployer -n staging'],
    hints: ['권한이 미치는 범위는 어떤 종류의 바인딩을 어느 네임스페이스에 만드는지로 정해진다.', '서비스어카운트는 네임스페이스:이름의 모양으로 적는다.'],
    explanation:
      'ClusterRole을 RoleBinding으로 연결하면 그 바인딩이 있는 네임스페이스에서만 권한이 생긴다. 같은 역할을 ClusterRoleBinding으로 연결하면 모든 네임스페이스에 권한이 생기므로 문제의 조건에 맞지 않는다. -n에는 서비스어카운트가 있는 ci가 아니라 권한을 쓸 staging을 적는다.',
    docs: ['Using RBAC Authorization', RBAC, 'kubectl create rolebinding serviceaccount'],
    lab: `kubectl create namespace ci
kubectl create namespace staging
kubectl create serviceaccount deployer -n ci
kubectl create rolebinding deployer-edit --clusterrole=edit --serviceaccount=ci:deployer -n staging
# staging에서는 yes, default에서는 no가 나와야 한다
kubectl auth can-i create deployments -n staging --as=system:serviceaccount:ci:deployer
kubectl auth can-i create deployments -n default --as=system:serviceaccount:ci:deployer`,
    tags: ['RBAC', 'RoleBinding', 'ServiceAccount'],
  },
  {
    id: 'cka-arch-03',
    sub: 'cka-rbac',
    kind: 'cli',
    level: 2,
    title: '서비스어카운트의 권한 확인하기',
    prompt:
      'ci 네임스페이스의 서비스어카운트 deployer가 staging 네임스페이스에서 디플로이먼트를 create 할 수 있는지, 관리자 계정으로 그 서비스어카운트를 가장해 확인하는 kubectl 명령을 쓰시오.',
    answers: ['kubectl auth can-i create deployments --as=system:serviceaccount:ci:deployer -n staging'],
    hints: ['할 수 있는지 묻는 서브커맨드이고 답은 yes나 no로 나온다.', '서비스어카운트의 사용자 이름은 system으로 시작하고 콜론으로 이어진다.'],
    explanation:
      'kubectl auth can-i는 동작과 리소스를 받아 허용 여부를 알려 주고, --as는 다른 사용자를 가장한다. 서비스어카운트의 전체 이름은 system:serviceaccount:네임스페이스:이름이다. --as에 deployer만 적으면 같은 이름의 일반 사용자를 확인하게 되어 no가 나온다. --list를 쓰면 가진 권한을 모두 볼 수 있다.',
    docs: ['Authorization', 'https://kubernetes.io/docs/reference/access-authn-authz/authorization/', 'kubectl auth can-i --as'],
    lab: `kubectl create namespace ci
kubectl create namespace staging
kubectl create serviceaccount deployer -n ci
kubectl auth can-i create deployments --as=system:serviceaccount:ci:deployer -n staging
kubectl create rolebinding deployer-edit --clusterrole=edit --serviceaccount=ci:deployer -n staging
# 이제 yes로 바뀐다
kubectl auth can-i create deployments --as=system:serviceaccount:ci:deployer -n staging
kubectl auth can-i --list --as=system:serviceaccount:ci:deployer -n staging | head`,
    tags: ['RBAC', 'ServiceAccount', 'kubectl auth'],
  },
  {
    id: 'cka-arch-04',
    sub: 'cka-rbac',
    kind: 'yaml',
    level: 2,
    title: '노드 조회 권한을 클러스터 전체로 연결하기',
    prompt:
      '노드는 네임스페이스에 속하지 않는 리소스이다. monitoring 네임스페이스의 서비스어카운트 agent가 노드를 조회할 수 있도록 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: node-reader
rules:
  - apiGroups: [""]
    resources: ["nodes"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ( ㉠ )
metadata:
  name: agent-node-reader
subjects:
  - kind: ( ㉡ )
    name: agent
    namespace: monitoring
( ㉢ ):
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: node-reader`,
    answers: ['ClusterRoleBinding, ServiceAccount, roleRef'],
    hints: ['네임스페이스에 속하지 않는 리소스의 권한은 네임스페이스 단위의 바인딩으로 줄 수 없다.', '㉢은 연결할 역할을 가리키는 필드이고 한 번 만들면 바꿀 수 없다.'],
    explanation:
      '노드, PV, 네임스페이스 같은 클러스터 범위 리소스의 권한은 ClusterRoleBinding으로 연결해야 한다. subjects에는 권한을 받을 대상을, roleRef에는 연결할 역할 하나를 적는다. roleRef는 만든 뒤에 고칠 수 없으므로 역할을 바꾸려면 바인딩을 지우고 다시 만든다. apiGroups의 빈 문자열은 core 그룹을 뜻한다.',
    docs: ['Using RBAC Authorization', RBAC, 'ClusterRoleBinding example roleRef'],
    lab: `kubectl create namespace monitoring
kubectl create serviceaccount agent -n monitoring
# YAML 대신 명령으로 같은 결과를 만들어 비교한다
kubectl create clusterrole node-reader --verb=get,list,watch --resource=nodes
kubectl create clusterrolebinding agent-node-reader --clusterrole=node-reader --serviceaccount=monitoring:agent
kubectl get clusterrolebinding agent-node-reader -o yaml
kubectl auth can-i list nodes --as=system:serviceaccount:monitoring:agent`,
    tags: ['RBAC', 'ClusterRole', 'ClusterRoleBinding'],
  },
  {
    id: 'cka-arch-05',
    sub: 'cka-cluster',
    kind: 'cli',
    level: 2,
    title: '첫 번째 컨트롤 플레인 업그레이드 적용',
    prompt:
      'kubeadm으로 만든 v1.37 클러스터를 v1.38.0으로 올리려고 한다. 첫 번째 컨트롤 플레인 노드에서 kubeadm 패키지를 1.38.0으로 올리고 kubeadm upgrade plan으로 확인까지 마쳤다. 이어서 컨트롤 플레인을 v1.38.0으로 올리는 명령을 쓰시오.',
    answers: ['kubeadm upgrade apply v1.38.0', 'kubeadm upgrade apply 1.38.0', 'kubeadm upgrade apply v1.38.0 --yes', 'kubeadm upgrade apply v1.38.0 -y'],
    hints: ['계획을 본 뒤에 실제로 적용하는 동작이다.', '목표 버전을 인자로 함께 적는다.'],
    explanation:
      '첫 번째 컨트롤 플레인에서만 kubeadm upgrade apply에 버전을 적어 실행하고, 나머지 컨트롤 플레인과 워커에서는 kubeadm upgrade node를 쓴다. 마이너 버전은 한 단계씩만 올릴 수 있다. 이 명령은 kubelet을 올리지 않으므로 노드를 비운 뒤 kubelet과 kubectl 패키지를 따로 올리고 kubelet을 다시 시작한다.',
    docs: ['Upgrading kubeadm clusters', UPGRADE, 'kubeadm upgrade apply'],
    steps: [
      { title: 'kubeadm 패키지 올리기', state: 'apt-get install -y kubeadm=1.38.0-*', note: '패키지 저장소의 마이너 버전을 먼저 v1.38로 바꾼다' },
      { title: '계획 확인', state: 'kubeadm upgrade plan' },
      { title: '컨트롤 플레인 적용', state: 'kubeadm upgrade apply v1.38.0', note: '첫 번째 컨트롤 플레인에서 한 번만 실행한다' },
      { title: '노드 비우기', state: 'kubectl drain cp-1 --ignore-daemonsets' },
      { title: 'kubelet과 kubectl 올리기', state: 'apt-get install -y kubelet=1.38.0-* kubectl=1.38.0-*', note: 'systemctl daemon-reload와 systemctl restart kubelet을 실행한다' },
      { title: '노드 되돌리기', state: 'kubectl uncordon cp-1' },
    ],
    tags: ['kubeadm', '클러스터 업그레이드', '컨트롤 플레인'],
  },
  {
    id: 'cka-arch-06',
    sub: 'cka-cluster',
    kind: 'cli',
    level: 2,
    title: '업그레이드 전에 노드 비우기',
    prompt:
      '워커 노드 worker-1의 kubelet을 올리기 전에 노드를 비우려고 한다. 노드에는 DaemonSet 파드와 emptyDir 볼륨을 쓰는 디플로이먼트 파드가 있고, emptyDir의 데이터는 지워져도 된다. 노드를 한 번에 비우는 kubectl 명령을 쓰시오.',
    answers: ['kubectl drain worker-1 --ignore-daemonsets --delete-emptydir-data'],
    hints: ['스케줄링을 막는 것까지 함께 해 주는 서브커맨드이다.', '두 조건마다 플래그가 하나씩 필요하다. 없으면 오류를 내고 멈춘다.'],
    explanation:
      'drain은 노드를 cordon 상태로 만든 뒤 파드를 내보낸다. DaemonSet 파드는 내보내도 바로 다시 생기므로 --ignore-daemonsets로 건너뛰고, emptyDir이 있는 파드는 --delete-emptydir-data로 데이터 삭제에 동의해야 한다. 컨트롤러가 없는 파드까지 있으면 --force도 필요하다. 작업이 끝나면 kubectl uncordon을 잊지 않는다.',
    docs: ['Safely Drain a Node', 'https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/', 'kubectl drain ignore-daemonsets'],
    lab: `kubectl create deployment web --image=nginx:1.27 --replicas=2
kubectl rollout status deployment/web
# 먼저 --ignore-daemonsets 없이 실행해 오류 메시지를 읽어 본다
kubectl drain cka-lab-control-plane
kubectl drain cka-lab-control-plane --ignore-daemonsets --delete-emptydir-data
# 노드가 하나뿐이라 파드는 Pending으로 남는다
kubectl get nodes,pods
kubectl uncordon cka-lab-control-plane
kubectl rollout status deployment/web`,
    tags: ['kubectl drain', '클러스터 업그레이드', '노드 관리'],
  },
  {
    id: 'cka-arch-07',
    sub: 'cka-cluster',
    kind: 'short',
    level: 2,
    title: '워커 노드의 업그레이드 명령',
    prompt:
      '컨트롤 플레인의 업그레이드가 끝난 뒤 워커 노드를 올리는 순서이다. ( ? )에 들어갈 명령을 버전 없이 세 단어로 쓰시오. 이 명령은 노드의 kubelet 설정을 새 버전에 맞게 갱신한다.',
    code: {
      language: 'bash',
      content: `# 워커 노드에서
apt-get update && apt-get install -y kubeadm='1.38.0-*'
( ? )
# kubectl을 쓸 수 있는 곳에서
kubectl drain worker-1 --ignore-daemonsets
# 워커 노드에서
apt-get install -y kubelet='1.38.0-*' kubectl='1.38.0-*'
systemctl daemon-reload
systemctl restart kubelet
# kubectl을 쓸 수 있는 곳에서
kubectl uncordon worker-1`,
    },
    answers: ['kubeadm upgrade node', 'sudo kubeadm upgrade node'],
    hints: ['apply는 첫 번째 컨트롤 플레인에서만 쓴다.', 'kubeadm의 upgrade 뒤에 이 명령을 실행하는 대상을 뜻하는 단어가 온다.'],
    explanation:
      '워커 노드와 두 번째 이후의 컨트롤 플레인에서는 kubeadm upgrade node를 실행한다. 버전을 적지 않아도 클러스터에 저장된 설정을 읽어 맞춘다. kubeadm 패키지를 먼저 올리고, 노드를 비운 다음 kubelet을 올리는 순서를 지킨다. 워커는 서비스가 끊기지 않도록 한 대씩 진행한다.',
    docs: ['Upgrading Linux nodes', 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/upgrading-linux-nodes/', 'upgrade worker nodes kubeadm'],
    steps: [
      { line: 2, title: 'kubeadm 올리기', state: 'kubeadm 1.38.0' },
      { line: 3, title: '노드 설정 갱신', state: 'kubeadm upgrade node' },
      { line: 5, title: '노드 비우기', state: 'worker-1: SchedulingDisabled' },
      { line: 7, title: 'kubelet과 kubectl 올리기', state: 'kubelet 1.38.0' },
      { line: 9, title: 'kubelet 다시 시작', state: '새 버전으로 실행', note: '유닛 파일이 바뀌었을 수 있으므로 daemon-reload를 먼저 한다' },
      { line: 11, title: '노드 되돌리기', state: 'worker-1: Ready' },
    ],
    tags: ['kubeadm', '클러스터 업그레이드', '워커 노드'],
  },
  {
    id: 'cka-arch-08',
    sub: 'cka-cluster',
    kind: 'cli',
    level: 1,
    title: '새 워커를 위한 조인 명령 만들기',
    prompt:
      '클러스터를 만든 지 며칠이 지나 처음에 받은 부트스트랩 토큰이 만료되었다. 새 토큰을 만들면서, 워커 노드에서 그대로 실행할 수 있는 kubeadm join 명령 전체를 출력하는 명령을 쓰시오.',
    answers: ['kubeadm token create --print-join-command'],
    hints: ['컨트롤 플레인 노드에서 토큰을 새로 만드는 서브커맨드이다.', 'CA 인증서의 해시까지 계산해 출력하는 플래그를 붙인다.'],
    explanation:
      '부트스트랩 토큰의 기본 유효 시간은 24시간이다. --print-join-command를 붙이면 API 서버의 주소와 토큰, --discovery-token-ca-cert-hash가 모두 들어 있는 명령이 나오므로 워커에서 관리자 권한으로 실행하면 된다. 남아 있는 토큰은 kubeadm token list로 본다.',
    docs: ['kubeadm token', 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-token/', 'print-join-command'],
    lab: `docker exec cka-lab-control-plane kubeadm token list
docker exec cka-lab-control-plane kubeadm token create --print-join-command`,
    tags: ['kubeadm', '노드 조인', '토큰'],
  },
  {
    id: 'cka-arch-09',
    sub: 'cka-etcd',
    kind: 'cli',
    level: 3,
    title: 'etcd 스냅샷 백업',
    prompt:
      '컨트롤 플레인 노드에서 etcd의 스냅샷을 /opt/backup/etcd.db에 저장하려고 한다. etcd는 https://127.0.0.1:2379에서 요청을 받는다. CA 인증서는 /etc/kubernetes/pki/etcd/ca.crt, 클라이언트로 쓸 인증서와 키는 같은 디렉토리의 server.crt와 server.key이다. etcdctl 명령을 한 줄로 쓰시오.',
    answers: [
      'ETCDCTL_API=3 etcdctl snapshot save /opt/backup/etcd.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key',
      'etcdctl snapshot save /opt/backup/etcd.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key',
    ],
    hints: ['주소 하나와 인증서 관련 파일 세 개를 각각 플래그로 넘긴다.', '파일 경로는 etcd 정적 파드의 매니페스트에서 그대로 찾을 수 있다.'],
    explanation:
      'etcd는 TLS로 클라이언트를 인증하므로 --cacert, --cert, --key가 모두 필요하다. 하나라도 빠지면 연결이 끊기거나 시간이 초과된다. 경로가 기억나지 않으면 /etc/kubernetes/manifests/etcd.yaml의 --trusted-ca-file, --cert-file, --key-file을 본다. ETCDCTL_API=3은 v3.4부터 기본값이라 생략해도 되며, 백업 파일은 etcdutl snapshot status로 확인한다.',
    docs: ['Operating etcd clusters for Kubernetes', ETCD, 'etcdctl snapshot save cacert'],
    steps: [
      { title: '인증서 경로 확인', state: 'grep file /etc/kubernetes/manifests/etcd.yaml' },
      { title: '--endpoints', state: 'https://127.0.0.1:2379', note: '--listen-client-urls의 값이다' },
      { title: '--cacert, --cert, --key', state: 'ca.crt, server.crt, server.key' },
      { title: '백업 확인', state: 'etcdutl snapshot status /opt/backup/etcd.db -w table' },
    ],
    lab: `# etcd 이미지에는 셸이 없으므로 etcdctl을 바로 실행한다
kubectl exec -n kube-system etcd-cka-lab-control-plane -- etcdctl snapshot save /var/lib/etcd/etcd.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key
kubectl exec -n kube-system etcd-cka-lab-control-plane -- etcdutl snapshot status /var/lib/etcd/etcd.db -w table`,
    tags: ['etcd', '백업', 'etcdctl'],
  },
  {
    id: 'cka-arch-10',
    sub: 'cka-etcd',
    kind: 'cli',
    level: 3,
    title: 'etcd 스냅샷 복원',
    prompt:
      '백업 파일 /opt/backup/etcd.db를 새 데이터 디렉토리 /var/lib/etcd-restore에 복원하려고 한다. etcd 3.6 이후에도 쓸 수 있는 오프라인 관리 도구로 복원하는 명령을 쓰시오.',
    answers: ['etcdutl snapshot restore /opt/backup/etcd.db --data-dir=/var/lib/etcd-restore'],
    hints: ['백업할 때 쓴 etcdctl이 아니라 데이터 파일을 직접 다루는 도구이다.', '서버에 접속하지 않으므로 주소와 인증서는 필요 없고, 결과를 풀어 놓을 디렉토리만 정한다.'],
    explanation:
      '복원은 파일을 새 데이터 디렉토리로 풀어 놓는 작업이라 etcd가 떠 있지 않아도 된다. etcdctl snapshot restore는 v3.5부터 사용이 권장되지 않고 v3.6에서 빠졌으므로 etcdutl을 쓴다. 대상은 비어 있거나 없는 디렉토리여야 한다. 복원한 뒤에는 etcd.yaml의 hostPath를 새 디렉토리로 바꿔야 실제로 적용된다.',
    docs: ['Operating etcd clusters for Kubernetes', ETCD, 'restoring an etcd cluster etcdutl data-dir'],
    steps: [
      { title: '스냅샷 확인', state: 'etcdutl snapshot status /opt/backup/etcd.db -w table' },
      { title: '새 디렉토리에 복원', state: 'etcdutl snapshot restore … --data-dir=/var/lib/etcd-restore' },
      { title: 'etcd 매니페스트 수정', state: 'hostPath.path: /var/lib/etcd-restore', note: '파일은 /etc/kubernetes/manifests/etcd.yaml이다' },
      { title: '재시작 확인', state: 'crictl ps, kubectl get pods -A', note: 'etcd와 API 서버가 다시 뜰 때까지 1~2분 기다린다' },
    ],
    tags: ['etcd', '복원', 'etcdutl'],
  },
  {
    id: 'cka-arch-11',
    sub: 'cka-etcd',
    kind: 'yaml',
    level: 3,
    title: '복원한 데이터로 etcd 다시 띄우기',
    prompt:
      '스냅샷을 노드의 /var/lib/etcd-restore에 복원했다. 다음은 etcd 정적 파드 매니페스트의 일부이다. 컨테이너 안의 경로와 --data-dir은 그대로 두고, 노드에서 복원한 디렉토리를 쓰도록 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Pod
metadata:
  name: etcd
  namespace: kube-system
spec:
  hostNetwork: true
  containers:
    - name: etcd
      image: registry.k8s.io/etcd:3.6.6-0
      command:
        - etcd
        - --data-dir=/var/lib/etcd
      volumeMounts:
        - name: etcd-data
          mountPath: ( ㉠ )
  volumes:
    - name: etcd-data
      ( ㉡ ):
        path: ( ㉢ )
        type: DirectoryOrCreate`,
    answers: ['/var/lib/etcd, hostPath, /var/lib/etcd-restore'],
    hints: ['㉠은 컨테이너 안의 경로이므로 --data-dir과 같아야 한다.', '㉡은 노드의 디렉토리를 파드에 연결하는 볼륨 종류이다.'],
    explanation:
      '정적 파드의 etcd는 노드의 디렉토리를 hostPath로 연결해 쓴다. 볼륨의 path만 복원한 디렉토리로 바꾸면 컨테이너 안의 경로는 그대로이므로 다른 설정을 건드리지 않아도 된다. 저장하면 kubelet이 etcd를 다시 띄운다. --data-dir까지 함께 바꾸면 mountPath도 맞춰야 해서 실수하기 쉽다.',
    docs: ['Operating etcd clusters for Kubernetes', ETCD, 'restore etcd data-dir hostPath'],
    lab: `# 실제 매니페스트에서 데이터 디렉토리와 연결된 볼륨을 찾아본다
docker exec cka-lab-control-plane grep -n 'data-dir' /etc/kubernetes/manifests/etcd.yaml
docker exec cka-lab-control-plane grep -n -A 12 'volumeMounts' /etc/kubernetes/manifests/etcd.yaml`,
    tags: ['etcd', 'hostPath', 'Static Pod'],
  },
  {
    id: 'cka-arch-12',
    sub: 'cka-cluster',
    kind: 'cli',
    level: 2,
    title: 'Helm으로 설치하거나 업그레이드하기',
    prompt:
      'helm repo add로 metrics-server라는 이름의 저장소를 등록하고 helm repo update까지 마쳤다. metrics-server/metrics-server 차트의 3.13.1 버전을 kube-system 네임스페이스에 릴리스 이름 metrics-server로 배포하려고 한다. 릴리스가 없으면 설치하고 있으면 업그레이드하는 helm 명령을 한 줄로 쓰시오.',
    answers: ['helm upgrade --install metrics-server metrics-server/metrics-server --version 3.13.1 -n kube-system'],
    hints: ['업그레이드 명령에 설치까지 겸하게 하는 플래그를 붙인다.', '릴리스 이름 다음에 저장소/차트를 쓰고, 차트 버전과 네임스페이스를 플래그로 적는다.'],
    explanation:
      'helm upgrade --install은 릴리스가 없으면 설치하고 있으면 올리므로 여러 번 실행해도 된다. --version은 앱 버전이 아니라 차트 버전이고, 쓸 수 있는 버전은 helm search repo 이름 --versions로 찾는다. 값은 --set이나 -f 파일로 바꾼다. 되돌릴 때는 helm rollback, 지울 때는 helm uninstall을 쓴다.',
    docs: ['Helm Upgrade', 'https://helm.sh/docs/helm/helm_upgrade/', 'helm upgrade --install version'],
    lab: `helm repo add metrics-server https://kubernetes-sigs.github.io/metrics-server/
helm repo update
# kind의 kubelet 인증서는 자체 서명이라 검증을 끄는 값을 더한다
helm upgrade --install metrics-server metrics-server/metrics-server --version 3.13.1 -n kube-system --set 'args={--kubelet-insecure-tls}'
helm list -n kube-system
kubectl rollout status deployment/metrics-server -n kube-system
# 배포가 끝난 뒤 Metrics API가 등록될 때까지 조금 더 걸린다
kubectl wait apiservice/v1beta1.metrics.k8s.io --for=condition=Available --timeout=120s
kubectl top nodes`,
    tags: ['Helm', 'helm upgrade', '차트'],
  },
  {
    id: 'cka-arch-13',
    sub: 'cka-cluster',
    kind: 'short',
    level: 1,
    title: '설치하지 않고 차트의 매니페스트만 뽑기',
    prompt:
      'Helm 차트를 클러스터에 설치하지 않고, 값을 적용해 완성한 쿠버네티스 매니페스트만 화면이나 파일로 출력하려고 한다. helm 뒤에 쓰는 서브커맨드 이름을 쓰시오.',
    answers: ['template', 'helm template'],
    hints: ['차트의 틀에 값을 채운 결과를 보여 준다.', '차트 안에서 매니페스트의 틀이 들어 있는 디렉토리와 이름이 비슷하다.'],
    explanation:
      'helm template은 클러스터에 접속하지 않고 차트를 렌더링해 YAML을 출력한다. 출력한 파일을 검토하거나 kubectl apply로 적용할 때 쓴다. 이렇게 적용한 리소스는 릴리스로 기록되지 않으므로 helm list에 나오지 않는다. 이미 설치한 릴리스의 매니페스트는 helm get manifest로 본다.',
    docs: ['Helm Template', 'https://helm.sh/docs/helm/helm_template/', 'helm template render locally'],
    lab: `helm create demo-chart
helm template demo ./demo-chart --set replicaCount=3 > demo.yaml
grep -n -E '^kind:|replicas:' demo.yaml
# 적용해도 릴리스 목록에는 나오지 않는다
kubectl apply -f demo.yaml
helm list`,
    tags: ['Helm', 'helm template', '매니페스트'],
  },
  {
    id: 'cka-arch-14',
    sub: 'cka-cluster',
    kind: 'short',
    level: 2,
    title: 'CNI 설정이 없는 노드',
    prompt:
      'kubeadm init을 마쳤는데 노드가 계속 NotReady이다. 노드의 Ready 조건에 다음 메시지가 있다. 네트워크 플러그인을 설치하면 노드마다 CNI 설정 파일이 생긴다. 컨테이너 런타임이 이 설정 파일을 읽는 기본 디렉토리의 전체 경로를 쓰시오.',
    code: {
      language: 'bash',
      content: `Ready  False  KubeletNotReady
  container runtime network not ready: NetworkReady=false
  reason:NetworkPluginNotReady message:Network plugin returns error:
  cni plugin not initialized`,
    },
    answers: ['/etc/cni/net.d', '/etc/cni/net.d/'],
    hints: ['설정은 /etc 아래에, 실행 파일은 /opt/cni/bin 아래에 있다.', 'cni 디렉토리 안에 있고 이름이 .d로 끝난다.'],
    explanation:
      'kubeadm은 CNI 플러그인을 설치하지 않으므로 init 다음에 Calico나 Flannel, Cilium 같은 플러그인을 직접 적용해야 한다. 설정은 /etc/cni/net.d, 실행 파일은 /opt/cni/bin에 놓인다. 플러그인이 뜨기 전에는 CoreDNS도 Pending으로 남는다. NetworkPolicy가 필요하면 정책을 지원하는 플러그인을 골라야 한다.',
    docs: ['Creating a cluster with kubeadm', 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/', 'installing a Pod network add-on'],
    steps: [
      { line: 1, title: '노드 상태', state: 'Ready=False', note: 'kubelet은 살아 있으면서 준비되지 않았다고 알리고 있다' },
      { line: 4, title: '원인', state: 'cni plugin not initialized' },
      { title: '설정 디렉토리 확인', state: 'ls /etc/cni/net.d', note: '비어 있으면 플러그인이 설치되지 않은 것이다' },
      { title: '플러그인 설치', state: 'kubectl apply -f 플러그인.yaml', note: '플러그인 파드가 뜨면 노드가 Ready로 바뀐다' },
    ],
    lab: `docker exec cka-lab-control-plane ls /etc/cni/net.d /opt/cni/bin
kubectl get daemonset -n kube-system
# 런타임(CRI) 소켓은 노드 정보에서 확인한다
kubectl get nodes -o wide`,
    tags: ['CNI', 'NotReady', 'kubeadm'],
  },
  {
    id: 'cka-arch-15',
    sub: 'cka-cluster',
    kind: 'short',
    level: 2,
    title: 'Kustomize로 바뀐 이름 읽기',
    prompt:
      'base/deployment.yaml에 이름이 web인 디플로이먼트가 있다. 다음 kustomization.yaml이 있는 디렉토리에서 kubectl apply -k .를 실행했을 때 만들어지는 디플로이먼트의 이름을 쓰시오.',
    code: {
      language: 'yaml',
      content: `apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: staging
namePrefix: stg-
nameSuffix: -v2
resources:
  - ../base
images:
  - name: nginx
    newTag: "1.27"`,
    },
    answers: ['stg-web-v2', 'deployment/stg-web-v2', 'deployment.apps/stg-web-v2'],
    hints: ['namespace와 images는 이름을 바꾸지 않는다.', '원래 이름의 앞과 뒤에 붙는 글자를 차례로 확인한다.'],
    explanation:
      'namePrefix와 nameSuffix는 모든 리소스의 이름 앞뒤에 붙고, 서로를 참조하는 이름도 함께 바뀐다. namespace는 리소스가 들어갈 네임스페이스를, images는 태그만 바꾼다. 적용하기 전에 kubectl kustomize 디렉토리로 결과를 볼 수 있다. -k에는 파일이 아니라 kustomization.yaml이 있는 디렉토리를 적는다.',
    docs: ['Declarative Management Using Kustomize', 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/', 'kustomize namePrefix nameSuffix'],
    steps: [
      { line: 7, title: 'base 불러오기', state: 'web' },
      { line: 4, title: '앞에 붙이기', state: 'stg-web' },
      { line: 5, title: '뒤에 붙이기', state: 'stg-web-v2' },
      { line: 3, title: '네임스페이스', state: 'staging/stg-web-v2', note: '이름 자체는 바뀌지 않는다' },
    ],
    lab: `mkdir -p kustomize-lab/base kustomize-lab/staging
kubectl create deployment web --image=nginx:1.26 --dry-run=client -o yaml > kustomize-lab/base/deployment.yaml
printf 'resources:\\n  - deployment.yaml\\n' > kustomize-lab/base/kustomization.yaml
cat > kustomize-lab/staging/kustomization.yaml <<'EOF'
namespace: staging
namePrefix: stg-
nameSuffix: -v2
resources:
  - ../base
images:
  - name: nginx
    newTag: "1.27"
EOF
kubectl kustomize kustomize-lab/staging
kubectl create namespace staging
kubectl apply -k kustomize-lab/staging
kubectl get deployments -n staging`,
    tags: ['Kustomize', 'kubectl apply', '매니페스트'],
  },
])
