import { describe, expect, it } from 'vitest'
import { CKA } from '../../data/tracks/cka/index.ts'
import { findObject } from '../k8sCluster.ts'
import { evaluateClusterState, seedClusterForQuestion } from '../k8sScenarios.ts'
import { completeClusterCommand, runClusterShell } from '../k8sShell.ts'

const byId = new Map(CKA.questions.map((q) => [q.id, q]))

describe('Wave 12: 가상 리눅스 파일시스템(VFS) & 셸 파이프라인', () => {
  it('ls, cd, cat, grep, 파이프(|), 리다이렉션(>), vi 편집기 호출이 동작한다', () => {
    const cluster = seedClusterForQuestion(byId.get('cka-arch-09')!)
    expect(runClusterShell(cluster, 'pwd').output).toBe('/home/candidate')
    expect(runClusterShell(cluster, 'grep file /etc/kubernetes/manifests/etcd.yaml').output).toContain('--cert-file=')
    expect(runClusterShell(cluster, 'cat /etc/kubernetes/manifests/etcd.yaml | grep listen-client-urls').output).toContain('2379')

    // --dry-run=client -o yaml > pod.yaml -> ls -> vi -> apply
    const gen = runClusterShell(cluster, 'k run demo --image=nginx:1.27 $do > pod.yaml')
    expect(gen.tone).toBe('ok')
    expect(cluster.files['/home/candidate/pod.yaml']).toContain('kind: Pod')
    expect(runClusterShell(cluster, 'ls').output).toContain('pod.yaml')

    const vi = runClusterShell(cluster, 'vi pod.yaml')
    expect(vi.openEditor?.path).toBe('/home/candidate/pod.yaml')
    expect(vi.openEditor?.mode).toBe('file')

    const applied = runClusterShell(cluster, 'k apply -f pod.yaml')
    expect(applied.tone).toBe('ok')
    expect(runClusterShell(cluster, 'k get pod demo -o jsonpath="{.spec.containers[0].image}"').output).toBe('nginx:1.27')
  })

  it('kubectl edit이 실제 클러스터 오브젝트 YAML을 에디터로 연다', () => {
    const cluster = seedClusterForQuestion(byId.get('cka-wl-01')!)
    const res = runClusterShell(cluster, 'k edit deploy/web -n prod')
    expect(res.openEditor?.mode).toBe('k8s-edit')
    expect(res.openEditor?.content).toContain('nginx:no-such-tag')
  })
})

describe('Wave 12: 상태 기반 자동 채점 (어떤 풀이 경로로 풀어도 최종 클러스터 상태로 판정)', () => {
  it('cka-wl-01: Deployment 롤백 시 이미지와 파드 상태가 복구되고 채점에 통과한다', () => {
    const q = byId.get('cka-wl-01')!
    const cluster = seedClusterForQuestion(q)
    expect(evaluateClusterState(cluster, q).passed).toBe(false)
    expect(runClusterShell(cluster, 'k rollout history deploy/web -n prod').output).toContain('stable nginx:1.26')

    runClusterShell(cluster, 'k rollout undo deploy/web --to-revision=2 -n prod')
    expect(evaluateClusterState(cluster, q).passed).toBe(true)
    expect(findObject(cluster, 'Pod', 'web-7b8d9c4f2-x4p9n', 'prod')?.status?.phase).toBe('Running')
  })

  it('cka-wl-03: kubectl create 대신 YAML apply로 Secret을 만들어도 상태 채점에 통과한다', () => {
    const q = byId.get('cka-wl-03')!
    const cluster = seedClusterForQuestion(q)
    cluster.files['/home/candidate/sec.yaml'] = `apiVersion: v1
kind: Secret
metadata:
  name: db-cred
  namespace: app
type: Opaque
stringData:
  username: admin
  password: S3cret-pw
`
    expect(runClusterShell(cluster, 'k apply -f sec.yaml').tone).toBe('ok')
    expect(evaluateClusterState(cluster, q).passed).toBe(true)
  })

  it('cka-arch-02: RoleBinding 생성 전후로 kubectl auth can-i 결과가 no -> yes로 바뀐다', () => {
    const q = byId.get('cka-arch-02')!
    const cluster = seedClusterForQuestion(q)
    expect(runClusterShell(cluster, 'k auth can-i create deployments --as=system:serviceaccount:ci:deployer -n staging').output).toBe('no')

    runClusterShell(cluster, 'k create rolebinding deployer-edit --clusterrole=edit --serviceaccount=ci:deployer -n staging')
    expect(runClusterShell(cluster, 'k auth can-i create deployments --as=system:serviceaccount:ci:deployer -n staging').output).toBe('yes')
    expect(evaluateClusterState(cluster, q).passed).toBe(true)
  })

  it('cka-arch-05 / 06: kubeadm 업그레이드와 노드 drain이 실제 클러스터 상태를 바꾼다', () => {
    const qUp = byId.get('cka-arch-05')!
    const c1 = seedClusterForQuestion(qUp)
    expect(runClusterShell(c1, 'kubeadm upgrade plan').output).toContain('v1.38.0')
    runClusterShell(c1, 'kubeadm upgrade apply v1.38.0')
    expect(evaluateClusterState(c1, qUp).passed).toBe(true)

    const qDrain = byId.get('cka-arch-06')!
    const c2 = seedClusterForQuestion(qDrain)
    // --ignore-daemonsets 없으면 실패한다
    expect(runClusterShell(c2, 'k drain worker-1').tone).toBe('err')
    expect(evaluateClusterState(c2, qDrain).passed).toBe(false)
    // 플래그 포함 시 성공
    expect(runClusterShell(c2, 'k drain worker-1 --ignore-daemonsets --delete-emptydir-data').tone).toBe('ok')
    expect(evaluateClusterState(c2, qDrain).passed).toBe(true)
  })

  it('cka-arch-09 / 10: etcdctl snapshot save -> status -> etcdutl restore가 VFS에서 동작한다', () => {
    const qSave = byId.get('cka-arch-09')!
    const c1 = seedClusterForQuestion(qSave)
    runClusterShell(
      c1,
      'ETCDCTL_API=3 etcdctl snapshot save /opt/backup/etcd.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key',
    )
    expect(evaluateClusterState(c1, qSave).passed).toBe(true)
    expect(runClusterShell(c1, 'etcdutl snapshot status /opt/backup/etcd.db -w table').output).toContain('REVISION')

    const qRestore = byId.get('cka-arch-10')!
    const c2 = seedClusterForQuestion(qRestore)
    runClusterShell(c2, 'etcdutl snapshot restore /opt/backup/etcd.db --data-dir=/var/lib/etcd-restore')
    expect(evaluateClusterState(c2, qRestore).passed).toBe(true)
  })

  it('cka-ts-06 / 10: 라벨링으로 Pending 파드가 Running되고, systemctl로 NotReady 노드가 Ready된다', () => {
    const qLbl = byId.get('cka-ts-06')!
    const c1 = seedClusterForQuestion(qLbl)
    expect(findObject(c1, 'Pod', 'ssd-app', 'default')?.status?.phase).toBe('Pending')
    runClusterShell(c1, 'k label node worker-2 disk=ssd')
    expect(evaluateClusterState(c1, qLbl).passed).toBe(true)

    const qKubelet = byId.get('cka-ts-10')!
    const c2 = seedClusterForQuestion(qKubelet)
    expect(runClusterShell(c2, 'k get nodes').output).toContain('NotReady')
    runClusterShell(c2, 'sudo systemctl enable --now kubelet')
    expect(evaluateClusterState(c2, qKubelet).passed).toBe(true)
    expect(runClusterShell(c2, 'k get nodes').output).not.toContain('NotReady')
  })

  it('NetworkPolicy 적용 시 kubectl exec curl 통신이 실제 정책에 따라 허용/차단된다', () => {
    const cluster = seedClusterForQuestion(byId.get('cka-net-01')!)
    // 기본 차단 정책 적용 전에는 허용
    expect(runClusterShell(cluster, 'k exec frontend -n prod -- curl db:5432').tone).toBe('ok')

    // 모든 Ingress 차단 NetworkPolicy 적용
    cluster.files['/home/candidate/deny.yaml'] = `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-db
  namespace: prod
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
    - Ingress
`
    runClusterShell(cluster, 'k apply -f deny.yaml')
    expect(runClusterShell(cluster, 'k exec frontend -n prod -- curl db:5432').tone).toBe('err')
  })

  it('실시간 클러스터 Tab 자동완성이 네임스페이스·리소스·VFS 파일 경로를 완성한다', () => {
    const cluster = seedClusterForQuestion(byId.get('cka-ts-01')!)
    cluster.files['/home/candidate/pod-test.yaml'] = 'apiVersion: v1\nkind: Pod\n'
    expect(completeClusterCommand('k get pods -n pay', cluster)).toBe('k get pods -n payments')
    expect(completeClusterCommand('vi pod-', cluster)).toBe('vi pod-test.yaml')
    expect(completeClusterCommand('k desc', cluster)).toBe('k describe')
  })
})
