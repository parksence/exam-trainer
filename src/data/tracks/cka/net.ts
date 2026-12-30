import { buildQuestions } from './build.ts'

const GATEWAY = 'https://gateway-api.sigs.k8s.io/guides/user-guides'
const NETPOL = 'https://kubernetes.io/docs/concepts/services-networking/network-policies/'
/** Gateway API의 CRD만 설치한다. 트래픽을 처리하려면 컨트롤러가 더 필요하다. */
const GATEWAY_CRDS = `# Gateway API의 CRD를 설치한다
kubectl apply --server-side -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.1/standard-install.yaml
kubectl wait crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io --for=condition=Established --timeout=60s`

/** 서비스와 네트워킹 12문항 (20%) */
export const NET = buildQuestions('cka-net', [
  {
    id: 'cka-net-01',
    sub: 'cka-network',
    kind: 'yaml',
    level: 2,
    title: '프런트엔드만 DB에 접속하게 하기',
    prompt:
      'shop 네임스페이스에서 app=db 라벨이 붙은 파드가 같은 네임스페이스의 role=frontend 파드에서 오는 TCP 5432 연결만 받도록 하려고 한다. 빈칸 ㉠~㉢에 들어갈 말을 쓰시오. 같은 기호에는 같은 말이 들어간다.',
    code: `apiVersion: networking.k8s.io/v1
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
    answers: ['podSelector, Ingress, from'],
    hints: ['㉠은 라벨로 대상을 고르는 필드이고 두 곳에 똑같이 쓰인다.', '들어오는 방향의 규칙은 출발지를, 나가는 방향의 규칙은 목적지를 적는다.'],
    explanation:
      'spec 바로 아래의 podSelector는 정책을 적용할 파드를, from 아래의 podSelector는 접속을 허용할 출발지 파드를 고른다. policyTypes에 Ingress를 적으면 대상 파드로 들어오는 연결은 규칙에 맞는 것만 허용된다. policyTypes의 값은 첫 글자가 대문자이고, 규칙을 적는 ingress 필드는 소문자이다.',
    docs: ['Network Policies', NETPOL, 'NetworkPolicy ingress podSelector'],
    lab: `kubectl create namespace shop
kubectl run db -n shop --image=postgres:16 --labels=app=db --env=POSTGRES_PASSWORD=lab --port=5432 --expose
kubectl wait pod/db -n shop --for=condition=Ready --timeout=120s
# 파드가 Ready여도 DB는 초기화가 끝나야 접속을 받는다
kubectl exec db -n shop -- sh -c 'until pg_isready -h 127.0.0.1; do sleep 1; done'
# 정책이 없을 때는 라벨이 없는 파드도 연결된다
kubectl run before -n shop --rm --attach --restart=Never --image=busybox:1.36 -- nc -zv -w 3 db 5432
# 완성한 YAML을 netpol.yaml로 저장한 뒤 적용한다. kind 0.24부터 기본 CNI가 정책을 지원한다
kubectl apply -f netpol.yaml
# 첫 번째는 연결되고, 라벨이 없는 두 번째는 시간 초과로 실패해야 한다
kubectl run ok -n shop --rm --attach --restart=Never --labels=role=frontend --image=busybox:1.36 -- nc -zv -w 3 db 5432
kubectl run blocked -n shop --rm --attach --restart=Never --image=busybox:1.36 -- nc -zv -w 3 db 5432`,
    tags: ['NetworkPolicy', 'podSelector', '네트워크 정책'],
  },
  {
    id: 'cka-net-02',
    sub: 'cka-network',
    kind: 'yaml',
    level: 3,
    title: '모두 막고 DNS만 여는 정책',
    prompt:
      'secure 네임스페이스의 모든 파드에 대해 들어오는 연결은 전부 막고, 나가는 연결은 kube-system의 DNS만 허용하려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: secure
spec:
  podSelector: ( ㉠ )
  policyTypes:
    - Ingress
    - ( ㉡ )
  egress:
    - to:
        - ( ㉢ ):
            matchLabels:
              kubernetes.io/metadata.name: kube-system
      ports:
        - protocol: UDP
          port: 53
        - protocol: TCP
          port: 53`,
    answers: ['{}, Egress, namespaceSelector'],
    hints: ['모든 파드를 고를 때는 셀렉터에 아무 조건도 쓰지 않는다. 빈 객체를 기호로 적는다.', '㉢의 라벨은 파드가 아니라 쿠버네티스가 네임스페이스에 자동으로 붙이는 라벨이다.'],
    explanation:
      '비어 있는 podSelector는 네임스페이스의 모든 파드를 고른다. policyTypes에 Ingress가 있는데 ingress 규칙이 없으므로 들어오는 연결은 모두 막힌다. 나가는 연결은 egress에 적은 DNS만 열린다. 정책은 더해지기만 하므로, 이 위에 필요한 연결을 허용하는 정책을 따로 추가하면 된다.',
    docs: ['Network Policies', NETPOL, 'default deny all ingress egress'],
    lab: `kubectl create namespace secure
kubectl run web -n secure --image=nginx:1.27 --port=80 --expose
kubectl wait pod/web -n secure --for=condition=Ready --timeout=120s
# 정책이 없을 때는 접속된다
kubectl run before -n secure --rm --attach --restart=Never --image=busybox:1.36 -- wget -qO- -T 3 http://web
# 완성한 YAML을 deny.yaml로 저장한 뒤 적용한다. kind 0.24부터 기본 CNI가 정책을 지원한다
kubectl apply -f deny.yaml
# 이름은 찾지만 접속은 시간 초과로 실패해야 한다
kubectl run t1 -n secure --rm --attach --restart=Never --image=busybox:1.36 -- nslookup web.secure.svc.cluster.local
kubectl run t2 -n secure --rm --attach --restart=Never --image=busybox:1.36 -- wget -qO- -T 3 http://web`,
    tags: ['NetworkPolicy', 'Default Deny', '네트워크 정책'],
  },
  {
    id: 'cka-net-03',
    sub: 'cka-network',
    kind: 'short',
    level: 3,
    title: '셀렉터의 AND와 OR 구분하기',
    prompt:
      'team=web 라벨은 web 네임스페이스에만 있다. 다음 정책이 db 네임스페이스의 모든 파드에 적용될 때, 아래 네 파드 가운데 db의 파드에 접속할 수 있는 파드는 몇 개인지 숫자로 쓰시오.\n\n- p1: web 네임스페이스, app=web\n- p2: web 네임스페이스, app=api\n- p3: db 네임스페이스, app=api\n- p4: test 네임스페이스, app=api',
    code: {
      language: 'yaml',
      content: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-some
  namespace: db
spec:
  podSelector: {}
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              team: web
        - podSelector:
            matchLabels:
              app: api`,
    },
    answers: ['3', '3개'],
    hints: ['두 셀렉터 앞에 빼기 기호가 각각 있는지 확인한다.', 'podSelector만 적은 항목은 정책이 있는 네임스페이스 안에서만 파드를 찾는다.'],
    explanation:
      'from 목록의 항목이 두 개이므로 둘 가운데 하나만 맞아도 허용된다(OR). 첫 항목은 web 네임스페이스의 모든 파드인 p1과 p2를, 둘째 항목은 db 네임스페이스의 app=api 파드인 p3을 허용한다. 빼기 기호 하나 아래에 두 셀렉터를 나란히 적으면 둘 다 맞아야 하는 AND가 되어 p2만 허용된다.',
    docs: ['Network Policies', NETPOL, 'behavior of to and from selectors'],
    steps: [
      { line: 11, title: '첫 번째 항목', state: 'web 네임스페이스의 모든 파드', note: 'p1과 p2가 허용된다' },
      { line: 14, title: '두 번째 항목', state: 'db 네임스페이스의 app=api', note: 'namespaceSelector가 없으므로 같은 네임스페이스만 본다. p3이 허용된다' },
      { title: 'p4 확인', state: '차단', note: 'test 네임스페이스라 어느 항목에도 맞지 않는다' },
      { title: '합계', state: 'p1, p2, p3 = 3개' },
    ],
    tags: ['NetworkPolicy', 'namespaceSelector', '네트워크 정책'],
  },
  {
    id: 'cka-net-04',
    sub: 'cka-network',
    kind: 'yaml',
    level: 2,
    title: '경로로 나누는 Ingress',
    prompt:
      'IngressClass nginx와 이를 처리하는 컨트롤러가 준비되어 있다. shop.example.com에서 /api로 시작하는 요청을 서비스 api의 8080 포트로 보내도록 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
  namespace: shop
spec:
  ( ㉠ ): nginx
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /api
            pathType: ( ㉡ )
            ( ㉢ ):
              service:
                name: api
                port:
                  number: 8080`,
    answers: ['ingressClassName, Prefix, backend'],
    hints: ['㉠은 예전에는 어노테이션으로 적던 값이다.', 'pathType에는 정확히 일치하는 방식과 앞부분이 일치하는 방식이 있다.'],
    explanation:
      'ingressClassName은 어느 컨트롤러가 이 Ingress를 처리할지 정한다. pathType은 필수이며 Prefix는 경로를 / 단위로 앞에서부터 비교하고 Exact는 전체가 같아야 한다. backend.service에는 이름과 port.number 또는 port.name을 적는다. 클래스를 빼면 기본 IngressClass가 있을 때만 처리된다.',
    docs: ['Ingress', 'https://kubernetes.io/docs/concepts/services-networking/ingress/', 'ingressClassName pathType Prefix'],
    lab: `kubectl create namespace shop
# 명령으로 만든 초안을 YAML과 비교한다
kubectl create ingress shop --class=nginx --rule='shop.example.com/api*=api:8080' -n shop --dry-run=client -o yaml
# 컨트롤러가 없어도 리소스는 만들 수 있다. 완성한 YAML을 ingress.yaml로 저장한 뒤 적용한다
kubectl apply -f ingress.yaml
kubectl describe ingress shop -n shop`,
    tags: ['Ingress', 'IngressClass', 'pathType'],
  },
  {
    id: 'cka-net-05',
    sub: 'cka-network',
    kind: 'cli',
    level: 2,
    title: '명령 한 줄로 Ingress 만들기',
    prompt:
      'web 네임스페이스에 이름이 portal인 Ingress를 만들려고 한다. IngressClass는 nginx이고, portal.example.com의 / 아래 모든 경로를 서비스 front의 80 포트로 보낸다. 경로는 Prefix 방식이고 TLS는 쓰지 않는다. kubectl create 명령을 한 줄로 쓰시오.',
    answers: [
      "kubectl create ingress portal --class=nginx --rule='portal.example.com/*=front:80' -n web",
    ],
    hints: ['규칙은 호스트와 경로=서비스:포트의 모양으로 적는다.', '경로 끝에 별표를 붙이면 Prefix가 되고, 붙이지 않으면 Exact가 된다.'],
    explanation:
      '--rule은 host/path=service:port 형식이고 경로 끝의 *는 pathType Prefix를 뜻한다. 별표가 셸에서 파일 이름으로 풀리지 않도록 따옴표로 감싼다. TLS를 쓰려면 규칙 뒤에 ,tls=시크릿이름을 붙인다. --dry-run=client -o yaml을 더해 초안을 만든 다음 고쳐도 된다.',
    docs: ['kubectl create ingress', 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_ingress/', 'kubectl create ingress rule'],
    lab: `kubectl create namespace web
kubectl create ingress portal --class=nginx --rule='portal.example.com/*=front:80' -n web
kubectl get ingress portal -n web -o jsonpath='{.spec.rules[0].http.paths[0].pathType}'`,
    tags: ['Ingress', 'kubectl create', 'pathType'],
  },
  {
    id: 'cka-net-06',
    sub: 'cka-network',
    kind: 'cli',
    level: 1,
    title: '디플로이먼트를 NodePort로 열기',
    prompt:
      'shop 네임스페이스의 디플로이먼트 web은 컨테이너의 8080 포트에서 요청을 받는다. 이 디플로이먼트를 이름이 web-svc이고 서비스 포트가 80인 NodePort 서비스로 여는 kubectl 명령을 한 줄로 쓰시오. nodePort 번호는 자동으로 정하게 둔다.',
    answers: ['kubectl expose deployment web --name=web-svc --port=80 --target-port=8080 --type=NodePort -n shop'],
    hints: ['create service가 아니라 이미 있는 워크로드의 라벨을 읽어 서비스를 만드는 서브커맨드를 쓴다.', '이름, 서비스 포트, 컨테이너 포트, 유형을 플래그로 적는다.'],
    explanation:
      'expose는 디플로이먼트의 selector를 그대로 가져와 서비스를 만들므로 라벨을 틀릴 일이 없다. --target-port를 빼면 --port와 같은 80으로 연결을 시도한다. nodePort는 기본 범위 30000~32767에서 자동으로 정해진다. 특정 번호가 필요하면 YAML로 내보내 nodePort를 적거나 만든 뒤에 수정한다.',
    docs: ['kubectl expose', 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/', 'kubectl expose deployment target-port'],
    lab: `kubectl create namespace shop
kubectl create deployment web -n shop --image=registry.k8s.io/e2e-test-images/agnhost:2.53 -- /agnhost netexec --http-port=8080
kubectl rollout status deployment/web -n shop
kubectl expose deployment web --name=web-svc --port=80 --target-port=8080 --type=NodePort -n shop
kubectl get service web-svc -n shop
kubectl run t1 -n shop --rm --attach --restart=Never --image=busybox:1.36 -- wget -qO- -T 3 http://web-svc/hostname`,
    tags: ['Service', 'NodePort', 'kubectl expose'],
  },
  {
    id: 'cka-net-07',
    sub: 'cka-network',
    kind: 'short',
    level: 1,
    title: '다른 네임스페이스의 서비스 이름',
    prompt:
      'prod 네임스페이스에 서비스 db가 있다. dev 네임스페이스의 파드에서 이 서비스에 접속할 때 쓰는 전체 도메인 이름(FQDN)을 쓰시오. 클러스터 도메인은 기본값이다.',
    answers: ['db.prod.svc.cluster.local', 'db.prod.svc.cluster.local.'],
    hints: ['서비스 이름 다음에 네임스페이스가 온다.', '네임스페이스 다음에 서비스를 뜻하는 세 글자와 기본 클러스터 도메인을 잇는다.'],
    explanation:
      '서비스의 FQDN은 서비스.네임스페이스.svc.클러스터도메인이고 기본 도메인은 cluster.local이다. 같은 네임스페이스에서는 db만 써도 되고, 다른 네임스페이스에서는 적어도 db.prod까지 써야 한다. 파드의 /etc/resolv.conf에 있는 search 목록이 나머지를 붙여 준다. 헤드리스 서비스의 파드는 앞에 파드 이름이 더 붙는다.',
    docs: ['DNS for Services and Pods', 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/', 'service DNS name namespace'],
    lab: `kubectl create namespace prod
kubectl create namespace dev
kubectl create service clusterip db -n prod --tcp=5432:5432
kubectl run t1 -n dev --rm --attach --restart=Never --image=busybox:1.36 -- nslookup db.prod.svc.cluster.local
kubectl run t2 -n dev --rm --attach --restart=Never --image=busybox:1.36 -- cat /etc/resolv.conf`,
    tags: ['CoreDNS', 'FQDN', 'Service'],
  },
  {
    id: 'cka-net-08',
    sub: 'cka-gateway',
    kind: 'yaml',
    level: 2,
    title: 'HTTPS를 받는 Gateway',
    prompt:
      '클러스터에 GatewayClass nginx가 있다. infra 네임스페이스에 *.example.com의 HTTPS 요청을 443 포트로 받아, Secret example-tls의 인증서로 TLS를 풀어 주는 Gateway를 만들려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge
  namespace: infra
spec:
  ( ㉠ ): nginx
  ( ㉡ ):
    - name: https
      hostname: "*.example.com"
      port: 443
      protocol: HTTPS
      tls:
        mode: ( ㉢ )
        certificateRefs:
          - kind: Secret
            name: example-tls
      allowedRoutes:
        namespaces:
          from: All`,
    answers: ['gatewayClassName, listeners, Terminate'],
    hints: ['㉠은 Ingress의 ingressClassName과 같은 일을 한다.', '㉢의 다른 값인 Passthrough는 암호화된 채로 백엔드까지 넘긴다.'],
    explanation:
      'Gateway는 어떤 컨트롤러가 처리할지 gatewayClassName으로 정하고, 받을 포트와 프로토콜을 listeners에 적는다. Terminate는 Gateway에서 TLS를 풀고 백엔드에는 평문으로 보낸다. allowedRoutes의 기본값은 Same이라, 다른 네임스페이스의 HTTPRoute를 연결하려면 All이나 Selector로 바꿔야 한다.',
    docs: ['Gateway API: TLS', `${GATEWAY}/tls/`, 'Gateway listener TLS Terminate certificateRefs'],
    lab: `${GATEWAY_CRDS}
kubectl create namespace infra
# 완성한 YAML을 gateway.yaml로 저장한 뒤 적용한다
kubectl apply -f gateway.yaml
# 처리할 컨트롤러가 없으므로 PROGRAMMED 열은 Unknown으로 남는다
kubectl get gateway edge -n infra
kubectl explain gateway.spec.listeners.tls`,
    tags: ['Gateway API', 'Gateway', 'TLS'],
  },
  {
    id: 'cka-net-09',
    sub: 'cka-gateway',
    kind: 'yaml',
    level: 2,
    title: '경로로 보내는 HTTPRoute',
    prompt:
      'infra 네임스페이스의 Gateway edge에 연결해, shop.example.com에서 /api로 시작하는 요청을 서비스 api의 8080 포트로 보내는 HTTPRoute를 만들려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop-api
  namespace: shop
spec:
  ( ㉠ ):
    - name: edge
      namespace: infra
  hostnames:
    - shop.example.com
  rules:
    - matches:
        - path:
            type: ( ㉡ )
            value: /api
      ( ㉢ ):
        - name: api
          port: 8080`,
    answers: ['parentRefs, PathPrefix, backendRefs'],
    hints: ['㉠은 이 경로를 어느 Gateway에 붙일지 가리킨다. ㉢도 같은 꼬리말로 끝난다.', '㉡은 Ingress의 Prefix와 이름이 조금 다르다.'],
    explanation:
      'HTTPRoute는 parentRefs로 Gateway에 연결하고, matches에 맞는 요청을 backendRefs의 서비스로 보낸다. 경로 방식은 Exact, PathPrefix, RegularExpression 가운데 하나이다. Gateway가 다른 네임스페이스에 있으면 parentRefs에 namespace를 적고, 그 Gateway의 allowedRoutes도 이 네임스페이스를 허용해야 한다. 연결 결과는 status.parents의 Accepted 조건에 나온다.',
    docs: ['Gateway API: HTTP routing', `${GATEWAY}/http-routing/`, 'HTTPRoute parentRefs PathPrefix backendRefs'],
    lab: `${GATEWAY_CRDS}
kubectl create namespace shop
# 완성한 YAML을 route.yaml로 저장한 뒤 적용한다
kubectl apply -f route.yaml
kubectl get httproute shop-api -n shop
kubectl explain httproute.spec.rules.matches.path`,
    tags: ['Gateway API', 'HTTPRoute', '경로 매칭'],
  },
  {
    id: 'cka-net-10',
    sub: 'cka-gateway',
    kind: 'yaml',
    level: 2,
    title: '트래픽을 90 대 10으로 나누기',
    prompt:
      '새 버전을 조금씩 내보내려고 한다. 서비스 web-v1에 요청의 90%, web-v2에 10%를 보내는 HTTPRoute가 되도록 빈칸 ㉠~㉢을 채우시오. 두 가중치의 합은 100으로 한다.',
    code: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web-canary
  namespace: shop
spec:
  parentRefs:
    - name: edge
      namespace: infra
  hostnames:
    - shop.example.com
  rules:
    - backendRefs:
        - name: web-v1
          port: 80
          ( ㉠ ): ( ㉡ )
        - name: web-v2
          port: 80
          ( ㉠ ): ( ㉢ )`,
    answers: ['weight, 90, 10'],
    hints: ['㉠은 비중을 뜻하는 영어 단어이다.', '값은 백분율이 아니라 합에 대한 비율이지만, 합이 100이면 백분율과 같아진다.'],
    explanation:
      'weight는 같은 규칙에 있는 백엔드 사이의 상대 비율이다. 90과 10은 9와 1로 적어도 결과가 같다. 적지 않으면 1이고 0이면 요청을 보내지 않는다. 두 백엔드를 서로 다른 규칙에 나누어 적으면 가중치가 적용되지 않고 먼저 맞는 규칙이 모두 가져간다. 표준 Ingress에는 가중치 필드가 없다.',
    docs: ['Gateway API: Traffic splitting', `${GATEWAY}/traffic-splitting/`, 'HTTPRoute weight canary traffic rollout'],
    lab: `${GATEWAY_CRDS}
kubectl create namespace shop
# 완성한 YAML을 canary.yaml로 저장한 뒤 적용한다
kubectl apply -f canary.yaml
kubectl get httproute web-canary -n shop -o jsonpath='{range .spec.rules[0].backendRefs[*]}{.name}={.weight}{"\\n"}{end}'`,
    tags: ['Gateway API', 'HTTPRoute', '트래픽 분할'],
  },
  {
    id: 'cka-net-11',
    sub: 'cka-gateway',
    kind: 'yaml',
    level: 3,
    title: '헤더로 골라 보내는 HTTPRoute',
    prompt:
      '요청 헤더 X-Env의 값이 정확히 canary이면서 경로가 /login으로 시작하는 요청만 web-v2로 보내고, 나머지는 모두 web-v1으로 보내려고 한다. 빈칸 ㉠~㉢을 채우시오.',
    code: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web-header
  namespace: shop
spec:
  parentRefs:
    - name: edge
      namespace: infra
  rules:
    - ( ㉠ ):
        - path:
            type: PathPrefix
            value: /login
          ( ㉡ ):
            - type: ( ㉢ )
              name: X-Env
              value: canary
      backendRefs:
        - name: web-v2
          port: 80
    - backendRefs:
        - name: web-v1
          port: 80`,
    answers: ['matches, headers, Exact'],
    hints: ['㉠은 규칙이 적용될 조건의 목록이다.', '㉢의 다른 값은 RegularExpression이다.'],
    explanation:
      'matches의 한 항목 안에 path와 headers를 함께 적으면 둘 다 맞아야 하고(AND), 항목을 나누어 적으면 하나만 맞아도 된다(OR). 헤더 이름은 대소문자를 구분하지 않고 type의 기본값은 Exact이다. matches가 없는 두 번째 규칙은 모든 요청에 맞지만, 더 구체적인 첫 번째 규칙이 우선한다.',
    docs: ['Gateway API: HTTP routing', `${GATEWAY}/http-routing/`, 'HTTPRoute headers match canary'],
    lab: `${GATEWAY_CRDS}
kubectl create namespace shop
# 완성한 YAML을 header.yaml로 저장한 뒤 적용한다
kubectl apply -f header.yaml
kubectl describe httproute web-header -n shop
kubectl explain httproute.spec.rules.matches.headers`,
    tags: ['Gateway API', 'HTTPRoute', '헤더 매칭'],
  },
  {
    id: 'cka-net-12',
    sub: 'cka-gateway',
    kind: 'cli',
    level: 1,
    title: 'Gateway API가 설치되었는지 확인하기',
    prompt:
      'Gateway API는 CRD로 추가되는 기능이다. 클러스터가 제공하는 리소스 종류 가운데 API 그룹이 gateway.networking.k8s.io인 것만 나열하는 kubectl 명령을 쓰시오.',
    answers: ['kubectl api-resources --api-group=gateway.networking.k8s.io'],
    hints: ['오브젝트가 아니라 리소스의 종류를 나열하는 서브커맨드이다.', '그룹 이름으로 거르는 플래그를 붙인다.'],
    explanation:
      '결과에 gatewayclasses, gateways, httproutes가 나오면 CRD가 설치된 것이다. CRD 자체는 kubectl get crd로, 필드 설명은 kubectl explain으로 본다. CRD가 있어도 처리할 컨트롤러가 없으면 Gateway는 동작하지 않으므로, kubectl get gatewayclass의 ACCEPTED 열이 True인지도 확인한다.',
    docs: ['kubectl api-resources', 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_api-resources/', 'kubectl api-resources api-group'],
    lab: `# 설치하기 전에는 아무것도 나오지 않는다
kubectl api-resources --api-group=gateway.networking.k8s.io
${GATEWAY_CRDS}
kubectl api-resources --api-group=gateway.networking.k8s.io
kubectl get crd gateways.gateway.networking.k8s.io`,
    tags: ['Gateway API', 'CRD', 'kubectl api-resources'],
  },
])
