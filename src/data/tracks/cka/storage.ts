import { buildQuestions } from './build.ts'

const PV = 'https://kubernetes.io/docs/concepts/storage/persistent-volumes/'
const SC = 'https://kubernetes.io/docs/concepts/storage/storage-classes/'

/** 스토리지 6문항 (10%) */
export const STORAGE = buildQuestions('cka-storage', [
  {
    id: 'cka-st-01',
    sub: 'cka-storage',
    kind: 'short',
    level: 2,
    title: '파드가 뜰 때까지 볼륨 연결 미루기',
    prompt:
      '존마다 디스크가 따로 있는 클러스터에서 PVC를 만들자마자 볼륨이 생성되어, 파드가 배치된 노드와 볼륨의 존이 어긋나는 문제가 있다. PVC를 쓰는 파드가 스케줄링될 때까지 볼륨 생성과 연결을 미루려면 StorageClass의 volumeBindingMode에 어떤 값을 써야 하는지 쓰시오.',
    answers: ['WaitForFirstConsumer'],
    hints: ['기본값인 Immediate는 PVC가 만들어지는 즉시 연결한다.', '볼륨을 처음으로 쓰는 쪽을 기다린다는 뜻의 영어 이름이다.'],
    explanation:
      'WaitForFirstConsumer를 쓰면 PVC는 파드가 스케줄링될 때까지 Pending 상태로 남고, 스케줄러가 고른 노드의 위치에 맞춰 볼륨을 만든다. 그래서 이 모드에서 파드가 없는 PVC가 Pending인 것은 장애가 아니다. kubectl describe pvc의 이벤트에 waiting for first consumer라는 메시지가 보인다.',
    docs: ['Storage Classes', SC, 'volume binding mode'],
    lab: `# kind의 기본 StorageClass인 standard의 VOLUMEBINDINGMODE 열을 확인한다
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
kubectl describe pvc data`,
    tags: ['StorageClass', 'PVC', '동적 프로비저닝'],
  },
  {
    id: 'cka-st-02',
    sub: 'cka-storage',
    kind: 'yaml',
    level: 2,
    title: 'PVC를 지워도 데이터가 남는 PV',
    prompt:
      '노드의 /mnt/data를 쓰는 2Gi 크기의 PV를 만들려고 한다. 한 노드에서만 읽고 쓸 수 있고, PVC를 지워도 PV와 데이터가 남아야 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-data
spec:
  storageClassName: manual
  ( ㉠ ):
    storage: 2Gi
  accessModes:
    - ( ㉡ )
  persistentVolumeReclaimPolicy: ( ㉢ )
  hostPath:
    path: /mnt/data`,
    answers: ['capacity, ReadWriteOnce, Retain'],
    hints: ['㉠은 PV가 가진 용량이다. PVC에서는 이 자리에 resources.requests를 쓴다.', '㉢은 남겨 둔다는 뜻이고, 반대 값은 Delete이다.'],
    explanation:
      'Retain이면 PVC를 지운 뒤 PV가 Released 상태로 남고 데이터도 그대로 있다. 다시 쓰려면 관리자가 spec.claimRef를 지워 Available로 되돌린다. 직접 만든 PV의 기본값은 Retain이고 동적으로 만든 PV는 StorageClass의 reclaimPolicy를 따른다. ReadWriteOnce는 노드 하나를 뜻하므로 같은 노드의 파드 여러 개는 함께 쓸 수 있다.',
    docs: ['Persistent Volumes', PV, 'persistentVolumeReclaimPolicy Retain access modes'],
    lab: `# 완성한 YAML을 pv.yaml로 저장한 뒤 적용한다
kubectl apply -f pv.yaml
kubectl get pv pv-data
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  storageClassName: manual
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
EOF
kubectl wait pvc/data --for=jsonpath='{.status.phase}'=Bound --timeout=60s
kubectl delete pvc data
# STATUS가 Released로 바뀌고 PV는 남아 있다
kubectl wait pv/pv-data --for=jsonpath='{.status.phase}'=Released --timeout=60s
kubectl get pv pv-data`,
    tags: ['PV', 'Reclaim Policy', '접근 모드'],
  },
  {
    id: 'cka-st-03',
    sub: 'cka-storage',
    kind: 'yaml',
    level: 3,
    title: 'Pending인 PVC를 PV에 맞추기',
    prompt:
      'PVC가 Pending이고 파드도 unbound immediate PersistentVolumeClaims 때문에 뜨지 않는다. kubectl get pv의 결과는 다음과 같고, PV는 고칠 수 없다.\n\nNAME: pv-logs, CAPACITY: 5Gi, ACCESS MODES: RWX, RECLAIM POLICY: Retain, STATUS: Available, STORAGECLASS: manual\n\nPVC가 이 PV에 연결되면서 PV의 용량을 모두 요청하도록 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: logs
  namespace: app
spec:
  storageClassName: ( ㉠ )
  accessModes:
    - ( ㉡ )
  resources:
    requests:
      storage: ( ㉢ )`,
    answers: ['manual, ReadWriteMany, 5Gi'],
    hints: ['RWX는 줄임말이고 YAML에는 전체 이름을 쓴다.', '세 값 모두 PV의 출력에서 찾을 수 있다.'],
    explanation:
      'PVC는 storageClassName이 같고, 접근 모드를 PV가 모두 지원하며, 요청 용량이 PV의 용량 이하일 때 연결된다. RWO는 ReadWriteOnce, ROX는 ReadOnlyMany, RWX는 ReadWriteMany, RWOP는 ReadWriteOncePod이다. storageClassName을 빼면 기본 StorageClass가 채워져 manual인 PV와 맞지 않게 된다.',
    docs: ['Persistent Volumes', PV, 'binding persistentvolumeclaim access modes RWX'],
    lab: `kubectl create namespace app
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-logs
spec:
  storageClassName: manual
  capacity:
    storage: 5Gi
  accessModes: [ReadWriteMany]
  persistentVolumeReclaimPolicy: Retain
  hostPath:
    path: /mnt/logs
EOF
# 완성한 YAML을 pvc.yaml로 저장한 뒤 적용한다
kubectl apply -f pvc.yaml
kubectl get pv,pvc -n app`,
    tags: ['PVC', 'Pending', '접근 모드'],
  },
  {
    id: 'cka-st-04',
    sub: 'cka-storage',
    kind: 'yaml',
    level: 2,
    title: '크기를 늘릴 수 있는 StorageClass',
    prompt:
      'AWS EBS CSI 드라이버로 볼륨을 만드는 StorageClass이다. 나중에 PVC의 크기를 늘릴 수 있어야 하고, PVC를 지워도 디스크는 남아야 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
( ㉠ ): ebs.csi.aws.com
parameters:
  type: gp3
( ㉡ ): Retain
( ㉢ ): true
volumeBindingMode: WaitForFirstConsumer`,
    answers: ['provisioner, reclaimPolicy, allowVolumeExpansion'],
    hints: ['StorageClass에는 spec이 없고 필드가 최상위에 바로 온다.', '㉡은 PV의 필드 이름에서 persistentVolume을 뺀 것이다.'],
    explanation:
      'provisioner는 볼륨을 만들 CSI 드라이버를 가리킨다. reclaimPolicy의 기본값은 Delete라서 적지 않으면 PVC와 함께 디스크도 지워진다. allowVolumeExpansion이 true여야 PVC의 요청 크기를 늘릴 수 있고, 줄이는 것은 지원하지 않는다. provisioner와 reclaimPolicy는 만든 뒤에 바꿀 수 없으므로 다시 만들어야 한다.',
    docs: ['Storage Classes', SC, 'allowVolumeExpansion reclaimPolicy provisioner'],
    lab: `# 완성한 YAML을 sc.yaml로 저장한 뒤 적용한다. 드라이버가 없어도 만들어진다
kubectl apply -f sc.yaml
kubectl get storageclass
# 기본 StorageClass를 바꾸는 어노테이션도 연습한다
kubectl annotate storageclass standard storageclass.kubernetes.io/is-default-class=false --overwrite
kubectl annotate storageclass fast storageclass.kubernetes.io/is-default-class=true
kubectl get storageclass`,
    tags: ['StorageClass', '볼륨 확장', '동적 프로비저닝'],
  },
  {
    id: 'cka-st-05',
    sub: 'cka-storage',
    kind: 'yaml',
    level: 2,
    title: '임시 볼륨과 영구 볼륨 함께 쓰기',
    prompt:
      '파드에 볼륨 두 개를 연결하려고 한다. cache는 파드가 사라지면 함께 지워지는 빈 디렉토리이고, data는 이미 있는 PVC web-data를 쓴다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
    - name: nginx
      image: nginx:1.27
      volumeMounts:
        - name: cache
          mountPath: /var/cache/nginx
        - name: data
          mountPath: /usr/share/nginx/html
  volumes:
    - name: cache
      ( ㉠ ): {}
    - name: data
      ( ㉡ ):
        ( ㉢ ): web-data`,
    answers: ['emptyDir, persistentVolumeClaim, claimName'],
    hints: ['㉠은 비어 있는 디렉토리를 뜻하는 이름이다.', '㉡은 리소스 종류의 이름을 소문자로 시작해 줄이지 않고 쓴다.'],
    explanation:
      'emptyDir은 파드가 노드에 배치될 때 만들어지고 파드가 지워지면 함께 사라진다. 컨테이너가 재시작하는 것만으로는 지워지지 않는다. PVC를 쓸 때는 persistentVolumeClaim.claimName에 이름을 적으며, PVC는 파드와 같은 네임스페이스에 있어야 한다. hostPath는 노드의 디렉토리를 그대로 쓰므로 파드가 다른 노드로 옮겨 가면 데이터가 보이지 않는다.',
    docs: ['Volumes', 'https://kubernetes.io/docs/concepts/storage/volumes/', 'emptyDir persistentVolumeClaim claimName'],
    lab: `kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: web-data
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
EOF
# 완성한 YAML을 pod.yaml로 저장한 뒤 적용한다
kubectl apply -f pod.yaml
kubectl wait pod/web --for=condition=Ready --timeout=120s
kubectl exec web -- sh -c 'echo hello > /usr/share/nginx/html/index.html'
# 파드를 다시 만들어도 PVC의 파일은 남아 있다
kubectl delete pod web
kubectl apply -f pod.yaml
kubectl wait pod/web --for=condition=Ready --timeout=120s
kubectl exec web -- cat /usr/share/nginx/html/index.html`,
    tags: ['emptyDir', 'PVC', '볼륨 마운트'],
  },
  {
    id: 'cka-st-06',
    sub: 'cka-storage',
    kind: 'cli',
    level: 3,
    title: '사용 중인 PVC의 크기 늘리기',
    prompt:
      'db 네임스페이스의 PVC data는 10Gi이고, StorageClass의 allowVolumeExpansion은 true이다. 편집기를 열지 않고 이 PVC의 요청 크기를 20Gi로 늘리는 kubectl patch 명령을 쓰시오. 패치는 -p에 JSON으로 적는다.',
    answers: [
      `kubectl patch pvc data -n db -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'`,
      `kubectl patch pvc data -n db --type=merge -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'`,
      `kubectl patch pvc data -n db --type=strategic -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'`,
    ],
    hints: ['PV가 아니라 PVC의 spec을 바꾼다.', 'YAML의 들여쓰기를 중괄호로 옮긴다. spec 아래 두 단계를 더 내려가야 storage가 나온다.'],
    explanation:
      '크기는 PVC의 spec.resources.requests.storage를 늘려 바꾸고 PV는 드라이버가 맞춰 늘린다. 파일 시스템까지 커지려면 볼륨을 쓰는 파드가 있어야 하고, 그 전에는 FileSystemResizePending 조건이 남는다. StorageClass의 allowVolumeExpansion이 없으면 요청이 거부된다. 한 번 늘린 크기를 줄일 수는 없다.',
    docs: ['Persistent Volumes', PV, 'expanding persistent volumes claims'],
    steps: [
      { title: '확장 가능 여부 확인', state: 'kubectl get storageclass', note: 'ALLOWVOLUMEEXPANSION 열이 true여야 한다' },
      { title: 'PVC 요청 변경', state: 'requests.storage: 10Gi → 20Gi' },
      { title: '진행 확인', state: 'kubectl describe pvc data -n db', note: 'Conditions와 Events에서 진행 상황을 본다' },
      { title: '결과', state: 'status.capacity.storage: 20Gi' },
    ],
    tags: ['PVC', '볼륨 확장', 'kubectl patch'],
  },
])
