import type { Question } from '../../types/exam.ts'

const common = { category: 'network-security', source: 'builtin' } as const

export const networkSecurityQuestions: Question[] = [
  {
    ...common,
    id: 'net-01',
    subcategory: 'network',
    type: 'calculation',
    difficulty: 2,
    title: 'CIDR 주소 범위 계산',
    prompt:
      '호스트의 IP 주소가 192.168.10.130/26이다. 이 호스트가 속한 네트워크의 네트워크 주소, 브로드캐스트 주소, 호스트에 할당할 수 있는 주소의 개수를 차례로 쓰시오. (쉼표로 구분)',
    answers: ['192.168.10.128, 192.168.10.191, 62', '192.168.10.128/26, 192.168.10.191, 62', '192.168.10.128, 192.168.10.191, 62개'],
    matchMode: 'normalized-text',
    hints: ['/26의 블록 크기는 64', '마지막 옥텟 130이 0, 64, 128, 192 중 어느 구간에 있는지 찾는다.'],
    explanation:
      '/26은 호스트 비트가 6개이므로 블록 크기가 64이다. 130은 128~191 구간에 속하므로 네트워크 주소는 192.168.10.128, 브로드캐스트 주소는 192.168.10.191이다. 두 주소를 제외한 64 - 2 = 62개를 호스트에 할당할 수 있다.',
    traceSteps: [
      { title: '호스트 비트', state: '32 - 26 = 6비트, 서브넷 마스크 255.255.255.192' },
      { title: '블록 크기', state: '2^6 = 64' },
      { title: '구간 찾기', state: '0~63, 64~127, 128~191, 192~255 중 130은 세 번째' },
      { title: '네트워크 주소', state: '192.168.10.128', note: '구간의 첫 주소' },
      { title: '브로드캐스트 주소', state: '192.168.10.191', note: '구간의 마지막 주소' },
      { title: '가용 호스트 수', state: '64 - 2 = 62' },
    ],
    tags: ['서브넷팅', 'CIDR'],
  },
  {
    ...common,
    id: 'net-02',
    subcategory: 'network',
    type: 'calculation',
    difficulty: 3,
    title: 'FLSM 서브넷 분할',
    prompt:
      '200.1.1.0/24 네트워크를 FLSM 방식으로 똑같은 크기의 서브넷 8개로 나누려고 한다. 세 번째 서브넷에서 호스트에 할당할 수 있는 네 번째 IP 주소를 쓰시오. (ip subnet-zero 적용)',
    answers: ['200.1.1.68', '200.1.1.68/27'],
    matchMode: 'normalized-text',
    hints: ['8 = 2^3', 'subnet-zero를 적용하면 첫 번째 서브넷은 200.1.1.0부터 시작한다. 네트워크 주소는 할당 대상이 아니다.'],
    explanation:
      '8개로 나누려면 3비트를 빌려 /27이 되고 블록 크기는 32이다. 서브넷은 0, 32, 64 순서이므로 세 번째 서브넷의 네트워크 주소는 200.1.1.64이다. 할당 가능한 첫 주소가 65이므로 네 번째는 200.1.1.68이다.',
    traceSteps: [
      { title: '빌릴 비트', state: '2^3 = 8, 24 + 3 = /27' },
      { title: '블록 크기', state: '2^(32 - 27) = 32' },
      { title: '서브넷 나열', state: '1번 .0, 2번 .32, 3번 .64' },
      { title: '세 번째 서브넷의 호스트', state: '.65, .66, .67, .68', note: '.64는 네트워크 주소라서 제외' },
    ],
    tags: ['서브넷팅', 'FLSM'],
  },
  {
    ...common,
    id: 'net-03',
    subcategory: 'network',
    type: 'short-answer',
    difficulty: 1,
    title: '라우팅 프로토콜 식별',
    prompt: `다음 설명에 해당하는 라우팅 프로토콜의 영문 약어를 쓰시오.

- 하나의 자율 시스템(AS) 안에서 사용하는 IGP이다.
- 링크 상태(Link State) 방식이며 다익스트라 알고리즘으로 최단 경로를 구한다.
- 영역(Area)으로 네트워크를 나누고, 홉 수 제한이 없어 대규모 네트워크에 적합하다.`,
    answers: ['OSPF', 'Open Shortest Path First', 'OSPF(Open Shortest Path First)'],
    matchMode: 'normalized-text',
    hints: ['O___', 'RIP는 거리 벡터와 최대 15홉, BGP는 AS 사이에서 사용한다는 점과 비교한다.'],
    explanation:
      'OSPF는 링크 상태 방식의 내부 라우팅 프로토콜로, 변화가 생기면 그 정보만 전파해 수렴이 빠르다. RIP는 벨만-포드 알고리즘 기반의 거리 벡터 방식으로 최대 홉 수가 15이다. BGP는 AS 사이의 경로를 교환하는 경로 벡터 방식의 외부 라우팅 프로토콜이다.',
    tags: ['라우팅', 'OSPF', 'RIP', 'BGP'],
  },
  {
    ...common,
    id: 'net-04',
    subcategory: 'network',
    type: 'calculation',
    difficulty: 2,
    title: 'TCP 3-Way Handshake 번호 계산',
    prompt: `클라이언트와 서버가 TCP 연결을 설정한다. 클라이언트의 초기 순서 번호는 100, 서버의 초기 순서 번호는 300이다. ㉠, ㉡에 들어갈 숫자를 차례로 쓰시오. (쉼표로 구분)

1. 클라이언트 → 서버: SYN, seq = 100
2. 서버 → 클라이언트: SYN + ACK, seq = 300, ack = ( ㉠ )
3. 클라이언트 → 서버: ACK, seq = 101, ack = ( ㉡ )`,
    answers: ['101, 301'],
    matchMode: 'normalized-text',
    hints: ['ack는 다음에 받을 번호', 'SYN은 데이터가 없어도 순서 번호 1개를 소비한다.'],
    explanation:
      'ack 번호는 상대방에게서 다음에 받기를 기대하는 순서 번호이다. SYN이 순서 번호 하나를 소비하므로 서버는 100 + 1 = 101, 클라이언트는 300 + 1 = 301을 보낸다.',
    traceSteps: [
      { title: '1단계 SYN', state: 'seq = 100', note: '클라이언트 SYN_SENT' },
      { title: '2단계 SYN + ACK', state: 'seq = 300, ack = 100 + 1 = 101', note: '서버 SYN_RECEIVED' },
      { title: '3단계 ACK', state: 'seq = 101, ack = 300 + 1 = 301', note: '양쪽 ESTABLISHED' },
    ],
    tags: ['TCP', '3-Way Handshake'],
  },
  {
    ...common,
    id: 'net-05',
    subcategory: 'network',
    type: 'calculation',
    difficulty: 3,
    title: 'TCP 혼잡 제어 윈도우 계산',
    prompt:
      'TCP 연결의 혼잡 윈도우(cwnd)가 1 MSS, 임계값(ssthresh)이 8 MSS에서 시작한다. 느린 시작과 혼잡 회피를 적용하여 손실 없이 5 RTT가 지난 직후의 cwnd와, 바로 그 시점에 타임아웃이 발생했을 때 새로 설정되는 ssthresh를 MSS 단위의 숫자로 차례로 쓰시오. (쉼표로 구분)',
    answers: ['10, 5', '10 MSS, 5 MSS'],
    matchMode: 'normalized-text',
    hints: ['Slow Start는 2배, Congestion Avoidance는 +1', 'cwnd가 임계값 8에 도달하기 전까지는 2배씩, 도달한 뒤에는 1씩 늘린다.'],
    explanation:
      '느린 시작에서는 RTT마다 cwnd가 2배가 되어 1, 2, 4, 8로 늘고, 임계값 8에 도달하면 혼잡 회피로 바뀌어 9, 10으로 늘어난다. 타임아웃이 발생하면 ssthresh는 당시 cwnd의 절반인 5가 되고 cwnd는 1로 돌아간다.',
    traceSteps: [
      { title: '시작', state: 'cwnd = 1, ssthresh = 8' },
      { title: '1 RTT', state: 'cwnd = 2', note: '느린 시작' },
      { title: '2 RTT', state: 'cwnd = 4', note: '느린 시작' },
      { title: '3 RTT', state: 'cwnd = 8', note: '임계값 도달' },
      { title: '4 RTT', state: 'cwnd = 9', note: '혼잡 회피' },
      { title: '5 RTT', state: 'cwnd = 10', note: '혼잡 회피' },
      { title: '타임아웃', state: 'ssthresh = 10 / 2 = 5, cwnd = 1' },
    ],
    tags: ['TCP', '혼잡 제어', 'Slow Start'],
  },
  {
    ...common,
    id: 'net-06',
    subcategory: 'network',
    type: 'short-answer',
    difficulty: 1,
    title: '인터넷 계층 프로토콜',
    prompt: `다음 ㉠, ㉡에 들어갈 프로토콜의 영문 약어를 차례로 쓰시오.

- ( ㉠ )는 IP 주소를 물리 주소(MAC 주소)로 변환한다.
- ( ㉡ )는 IP 패킷 처리 중 발생한 오류를 알리고 네트워크 상태를 진단한다. ping 명령이 이 프로토콜을 사용한다.`,
    answers: [
      'ARP, ICMP',
      'ARP|Address Resolution Protocol|주소 결정 프로토콜, ICMP|Internet Control Message Protocol|인터넷 제어 메시지 프로토콜',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['A__, I___', '㉠의 반대 방향 변환은 RARP이다. ㉡은 Control Message를 뜻하는 글자가 들어간다.'],
    explanation:
      'ARP는 IP 주소로 MAC 주소를 알아내고 RARP는 그 반대이다. ICMP는 오류 보고와 진단 메시지를 전달하며, IGMP는 멀티캐스트 그룹 관리를 담당한다. 정보처리기사에서는 네 프로토콜을 모두 TCP/IP 인터넷 계층으로 분류한다.',
    tags: ['ARP', 'ICMP', 'TCP/IP'],
  },
  {
    ...common,
    id: 'net-07',
    subcategory: 'network',
    type: 'short-answer',
    difficulty: 2,
    title: 'OSI 7계층의 장비와 프로토콜',
    prompt: `다음은 OSI 7계층과 장비, 프로토콜을 연결한 것이다. ㉠~㉢에 들어갈 용어를 차례로 쓰시오.

- 허브와 리피터는 신호를 증폭하고 전달하는 물리 계층의 장비이다.
- 스위치와 브리지는 MAC 주소를 보고 프레임을 전달하는 ( ㉠ ) 계층의 장비이다.
- ( ㉡ )는 IP 주소를 보고 최적 경로를 정하는 네트워크 계층의 장비이다.
- TCP와 UDP는 ( ㉢ ) 계층의 프로토콜이고, 게이트웨이는 프로토콜이 다른 네트워크를 연결한다.`,
    answers: [
      '데이터 링크, 라우터, 전송',
      '데이터 링크|data link|2계층|링크 계층, 라우터|router|L3 스위치, 전송|트랜스포트|transport|4계층',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㄷㅇㅌ ㄹㅋ, ㄹㅇㅌ, ㅈㅅ', '1계층은 비트, 2계층은 프레임, 3계층은 패킷, 4계층은 세그먼트를 다룬다.'],
    explanation:
      '스위치와 브리지는 데이터 링크 계층(2계층)에서 MAC 주소로 프레임을 전달하고, 라우터는 네트워크 계층(3계층)에서 IP 주소로 경로를 정한다. TCP와 UDP는 포트 번호로 프로세스를 구분하는 전송 계층(4계층) 프로토콜이다. 게이트웨이는 전송 계층 이상, 주로 응용 계층까지 다루며 서로 다른 프로토콜을 변환한다.',
    tags: ['OSI 7계층', '네트워크 장비', '라우팅'],
  },
  {
    ...common,
    id: 'net-08',
    subcategory: 'network',
    type: 'essay',
    difficulty: 2,
    title: 'TCP와 UDP의 차이',
    prompt:
      '전송 계층 프로토콜인 TCP와 UDP의 차이를 연결 방식, 신뢰성, 전송 속도의 관점에서 비교하여 서술하시오.',
    answers: [
      'TCP는 데이터를 보내기 전에 연결을 설정하는 연결형 프로토콜로, 순서 보장과 재전송으로 신뢰성을 제공한다. UDP는 연결을 설정하지 않는 비연결형 프로토콜로, 신뢰성은 낮지만 오버헤드가 적어 전송 속도가 빠르다.',
      '연결형|연결 지향|연결 설정|연결을 설정|연결을 맺|3-way handshake, 비연결|비연결형|비연결성|비연결 지향|연결 없이|연결하지 않|연결을 설정하지 않|연결 설정 없이|연결을 맺지 않, 신뢰성|신뢰, 빠르|빠른|빨라|속도',
    ],
    rubricKeywords: ['TCP: 연결형', 'UDP: 비연결형', '신뢰성 차이', '전송 속도 차이'],
    matchMode: 'keyword-all',
    hints: ['ㅇㄱㅎ과 ㅂㅇㄱㅎ', 'TCP가 순서와 도착을 보장하려고 추가로 하는 일이 무엇인지, 그 대가가 무엇인지 연결한다.'],
    explanation:
      'TCP는 3-Way Handshake로 연결을 맺고 순서 번호, 확인 응답, 재전송, 흐름 제어, 혼잡 제어로 신뢰성을 확보한다. 그만큼 헤더(최소 20바이트)와 절차가 늘어난다. UDP는 이런 절차가 없고 헤더가 8바이트라서 빠르며, 실시간 스트리밍과 DNS 조회처럼 속도가 중요한 곳에 쓴다.',
    tags: ['TCP', 'UDP'],
  },
  {
    ...common,
    id: 'net-09',
    subcategory: 'security',
    type: 'calculation',
    difficulty: 2,
    title: '유닉스 파일 권한의 8진수 계산',
    prompt: `리눅스 파일 run.sh의 권한이 다음과 같을 때 ㉠~㉢을 세 자리 8진수로 차례로 쓰시오.

- 권한: \`rwxr-x--x\`
- ㉠: run.sh의 현재 권한
- ㉡: \`chmod g+w,o-x run.sh\`를 실행한 뒤의 권한
- ㉢: umask가 027일 때 새로 만든 일반 파일의 권한 (일반 파일의 기본값은 666)`,
    answers: ['751, 770, 640'],
    matchMode: 'normalized-text',
    hints: ['r = 4, w = 2, x = 1', '소유자, 그룹, 기타의 세 글자씩 끊어 더한다. umask는 기본 권한에서 빼앗을 비트를 뜻한다.'],
    explanation:
      '권한은 소유자, 그룹, 기타 순서로 세 글자씩 끊어 읽는다. rwx는 4 + 2 + 1 = 7, r-x는 5, --x는 1이므로 751이다. g+w는 그룹에 쓰기를 더해 7로, o-x는 기타의 실행을 빼 0으로 만들어 770이다. umask 027은 그룹의 쓰기와 기타의 모든 권한을 막으므로 666에서 640이 된다. 기타는 6에서 7을 빼는 것이 아니라 비트를 지우는 것이므로 0이다.',
    traceSteps: [
      { title: '현재 권한', state: 'rwx = 4 + 2 + 1 = 7, r-x = 4 + 1 = 5, --x = 1', note: '751' },
      { title: 'g+w', state: '그룹 r-x → rwx, 5 + 2 = 7' },
      { title: 'o-x', state: '기타 --x → ---, 1 - 1 = 0', note: '770' },
      { title: 'umask 적용', state: '소유자 rw- 유지, 그룹 rw- → r--, 기타 rw- → ---', note: '640' },
    ],
    tags: ['chmod', 'umask', '파일 권한', '접근통제', '최신기출경향'],
  },
  {
    ...common,
    id: 'sec-01',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '웹 취약점 구분',
    prompt: `다음 ㉠, ㉡에 해당하는 공격 기법의 영문 약어를 차례로 쓰시오.

- ㉠: 게시판 등에 악성 스크립트를 삽입하여, 페이지를 열람한 사용자의 브라우저에서 실행되게 하는 공격
- ㉡: 로그인한 사용자가 자신의 의지와 무관하게 공격자가 의도한 요청(수정, 삭제, 송금 등)을 웹사이트에 보내게 하는 공격`,
    answers: [
      'XSS, CSRF',
      'XSS|크로스 사이트 스크립팅|Cross Site Scripting|사이트 간 스크립팅, CSRF|XSRF|크로스 사이트 요청 위조|사이트 간 요청 위조|Cross Site Request Forgery',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['X__, C___', '스크립트가 사용자의 브라우저에서 실행되는지, 사용자의 권한으로 서버에 요청이 가는지를 구분한다.'],
    explanation:
      'XSS는 검증되지 않은 입력이 페이지에 그대로 출력될 때 발생하며 출력값 이스케이프로 막는다. CSRF는 사용자의 인증 상태를 악용한 위조 요청이며 CSRF 토큰으로 막는다. SQL Injection은 입력값에 SQL 구문을 넣어 데이터베이스를 조작하는 공격이며 매개변수화된 쿼리로 막는다.',
    tags: ['XSS', 'CSRF', 'SQL Injection'],
  },
  {
    ...common,
    id: 'sec-02',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '서비스 거부 공격 구분',
    prompt: `다음 ㉠, ㉡에 해당하는 서비스 거부(DoS) 공격의 이름을 차례로 쓰시오.

- ㉠: 패킷의 출발지 IP 주소와 목적지 IP 주소를 모두 공격 대상의 주소로 설정하여, 대상이 자기 자신에게 응답하도록 만드는 공격
- ㉡: 출발지 주소를 공격 대상의 주소로 위조한 ICMP Echo 요청을 브로드캐스트 주소로 보내, 많은 응답이 대상에게 몰리게 하는 공격`,
    answers: ['랜드 어택, 스머핑', '랜드 어택|랜드 공격|land attack|land, 스머핑|스머프|smurfing|smurf'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['L___, S_______', '㉠은 출발지와 목적지가 같다는 점이, ㉡은 브로드캐스트와 ICMP가 핵심이다.'],
    explanation:
      '랜드 어택(Land Attack)은 출발지와 목적지 주소를 같게 만든다. 스머핑(Smurfing)은 IP와 ICMP의 특성을 이용해 브로드캐스트로 응답을 증폭한다. SYN Flooding은 3-Way Handshake의 마지막 ACK를 보내지 않아 서버의 연결 대기 큐를 가득 채우는 공격이다.',
    tags: ['DoS', 'Smurfing', 'Land Attack', 'SYN Flooding'],
  },
  {
    ...common,
    id: 'sec-03',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 1,
    title: '암호화 알고리즘 분류',
    prompt: `다음 보기에서 비대칭키(공개키) 암호화 알고리즘만 모두 골라 쓰시오. (쉼표로 구분)

[보기] AES, RSA, ARIA, SHA-256, DES, ECC, SEED`,
    answers: ['RSA, ECC', 'ECC, RSA'],
    matchMode: 'normalized-text',
    hints: ['소인수분해와 타원곡선', '국산 블록 암호인 ARIA와 SEED는 대칭키이다. SHA-256은 복호화할 수 없는 해시 함수이다.'],
    explanation:
      'RSA는 큰 수의 소인수분해, ECC는 타원곡선 이산대수 문제의 어려움을 이용하는 비대칭키 방식이다. AES, ARIA, DES, SEED는 암호화와 복호화에 같은 키를 쓰는 대칭키 블록 암호이다. SHA-256은 고정 길이 값을 만드는 일방향 해시 함수이다.',
    tags: ['암호화', 'RSA', 'ECC', '대칭키', '해시'],
  },
  {
    ...common,
    id: 'sec-04',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '접근통제 정책',
    prompt: `다음 ㉠, ㉡에 해당하는 접근통제 방식의 영문 약어를 차례로 쓰시오.

- ㉠: 주체와 객체에 보안 등급을 부여하고, 시스템이 등급을 비교하여 접근을 강제로 통제한다.
- ㉡: 사용자에게 직접 권한을 주지 않고 조직 내 역할에 권한을 부여한 뒤, 사용자를 역할에 배정한다.`,
    answers: [
      'MAC, RBAC',
      'MAC|강제적 접근통제|강제 접근통제|Mandatory Access Control, RBAC|역할 기반 접근통제|역할기반 접근제어|Role Based Access Control',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['M__, R___', '등급은 Mandatory, 역할은 Role, 소유자의 재량은 Discretionary와 연결한다.'],
    explanation:
      'MAC은 보안 등급에 따라 시스템이 통제하고, RBAC은 역할에 따라 중앙에서 관리한다. DAC은 객체의 소유자가 신원을 바탕으로 권한을 직접 부여하는 방식이다. 벨-라파듈라 모델은 기밀성을, 비바 모델은 무결성을 강조하는 MAC 계열 모델이다.',
    tags: ['접근통제', 'MAC', 'RBAC', 'DAC'],
  },
  {
    ...common,
    id: 'sec-05',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 1,
    title: '연결 가로채기 공격',
    prompt: `다음 설명에 해당하는 공격 기법을 쓰시오.

- 서버와 클라이언트가 이미 맺은 연결을 공격자가 가로채, 별도의 인증 없이 정상 사용자처럼 활동한다.
- TCP에서는 순서 번호를 추측하거나 비동기 상태를 유발하고, 웹에서는 탈취한 식별자나 쿠키를 이용한다.`,
    answers: ['세션 하이재킹', 'Session Hijacking', '세션 하이재킹(Session Hijacking)', '세션 가로채기', 'TCP 세션 하이재킹'],
    matchMode: 'normalized-text',
    hints: ['ㅅㅅ ㅎㅇㅈㅋ', '단순히 엿보는 스니핑이나 신원을 속이는 스푸핑과 달리, 맺어진 연결 자체를 빼앗는다.'],
    explanation:
      '세션 하이재킹은 인증이 끝난 세션을 가로채는 공격이다. 스니핑은 네트워크의 패킷을 엿보는 수동적 공격이고, 스푸핑은 IP, ARP, DNS 등의 정보를 속여 신뢰받는 대상으로 위장하는 공격이다. 세션 ID 재발급과 전송 구간 암호화로 피해를 줄일 수 있다.',
    tags: ['세션 하이재킹', '스니핑', '스푸핑'],
  },
  {
    ...common,
    id: 'sec-06',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '네트워크 계층 보안 프로토콜',
    prompt: `다음 ㉠, ㉡에 들어갈 용어의 영문 약어를 차례로 쓰시오.

( ㉠ )은 네트워크 계층에서 IP 패킷 단위로 인증과 암호화를 제공하는 보안 프로토콜로, 전송 모드와 터널 모드로 동작하며 VPN에 널리 쓰인다. 구성 요소 중 AH는 메시지 인증과 무결성을 제공하지만 암호화는 하지 않고, ( ㉡ )는 암호화를 통해 기밀성까지 제공한다.`,
    answers: ['IPSec, ESP', 'IPSec|IP Security|Internet Protocol Security, ESP|Encapsulating Security Payload'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['IP___, E__', 'SSL/TLS는 전송 계층과 응용 계층 사이에서 동작한다. ㉡의 E는 Encapsulating이다.'],
    explanation:
      'IPSec은 3계층 보안 프로토콜로 AH(인증 헤더), ESP(캡슐화 보안 페이로드), 키 교환을 위한 IKE로 구성된다. 전송 모드는 페이로드를, 터널 모드는 IP 패킷 전체를 보호한다. SSL/TLS는 전송 계층 위에서 웹 통신 등을 암호화하며 HTTPS에 쓰인다.',
    tags: ['IPSec', 'AH', 'ESP', 'TLS'],
  },
  {
    ...common,
    id: 'sec-07',
    subcategory: 'security',
    type: 'essay',
    difficulty: 2,
    title: 'SQL Injection의 원인과 방어',
    prompt:
      'SQL Injection 공격이 발생하는 원인을 서술하고, 이를 막는 방법을 입력값 처리와 쿼리 작성 방식의 관점에서 각각 한 가지씩 쓰시오.',
    answers: [
      '사용자의 입력값을 검증하지 않고 그대로 SQL문에 이어 붙이면, 공격자가 넣은 구문이 쿼리의 일부로 실행되어 발생한다. 입력값의 특수문자와 예약어를 검증하거나 필터링하고, Prepared Statement로 입력을 매개변수로 바인딩하여 방어한다.',
      '입력, 쿼리|질의|SQL문|SQL 문|SQL 구문|SQL 명령|query, 검증|필터링|이스케이프|치환|화이트리스트, prepared statement|preparedstatement|프리페어드|준비된 문장|매개변수|파라미터|바인딩|바인드',
    ],
    rubricKeywords: ['사용자 입력값', 'SQL문(쿼리) 조작', '입력값 검증·필터링', 'Prepared Statement(매개변수화)'],
    matchMode: 'keyword-all',
    hints: ['ㅇㄹㄱ ㄱㅈ, P_______ S________', '입력이 데이터가 아니라 명령의 일부로 해석되는 순간을 떠올린다. 쿼리의 구조를 먼저 고정하면 막을 수 있다.'],
    explanation:
      "로그인 창에 ' OR '1'='1 같은 값을 넣으면 WHERE 조건이 항상 참이 되어 인증을 우회할 수 있다. 입력값 검증은 위험한 문자와 예약어를 걸러 내고, Prepared Statement는 쿼리 구조를 미리 정한 뒤 입력을 값으로만 다룬다. DB 계정에 최소 권한만 주고 오류 메시지를 숨기는 것도 피해를 줄인다.",
    tags: ['SQL Injection', '입력값 검증'],
  },
  {
    ...common,
    id: 'sec-08',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: 'SSO, EAI, 형상관리 용어',
    prompt: `다음 ㉠~㉢에 들어갈 용어를 차례로 쓰시오.

- ( ㉠ ): 한 번의 인증으로 여러 시스템을 추가 로그인 없이 이용하게 하는 기술 (영문 약어)
- ( ㉡ ): 기업의 여러 애플리케이션을 연계하는 EAI의 구축 유형 중, 중앙 시스템을 통해 데이터를 전달하는 중앙 집중형 방식. Point-to-Point보다 확장이 쉽지만 중앙에 장애가 나면 전체에 영향을 준다.
- ( ㉢ ): 형상관리에서 정식으로 검토하고 합의한 산출물의 기준선. 이후의 변경은 공식 절차로만 할 수 있다.`,
    answers: [
      'SSO, Hub & Spoke, 베이스라인',
      'SSO|single sign-on|싱글 사인온|통합 인증, hub & spoke|hub and spoke|hub spoke|허브 & 스포크|허브 앤 스포크|허브 앤드 스포크|허브 스포크, 베이스라인|베이스 라인|baseline|base line|기준선',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['S__, H__ & S____, ㅂㅇㅅㄹㅇ', '㉡은 자전거 바퀴의 축과 바큇살을 떠올린다. ㉢은 변경을 통제하는 출발점이다.'],
    explanation:
      'SSO(Single Sign-On)는 통합 인증 기술이다. EAI의 구축 유형은 직접 연결하는 Point-to-Point, 중앙 허브를 두는 Hub & Spoke, 미들웨어 버스로 잇는 Message Bus(ESB), 그룹 안은 허브, 그룹 사이는 버스를 쓰는 Hybrid의 네 가지이다. 형상관리는 식별, 통제, 감사, 기록(보고) 순서로 이루어지며 베이스라인은 변경 통제의 기준이 된다.',
    tags: ['SSO', 'EAI', '형상관리', '베이스라인'],
  },
  {
    ...common,
    id: 'sec-10',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '실행 틈을 노리는 공격과 길목을 노리는 공격',
    prompt: `다음 설명에 해당하는 공격을 ㉠, ㉡ 순서로 쓰시오.

- ( ㉠ ): 관리자 권한으로 동작하는 프로그램이 임시 파일을 확인한 뒤 열기까지의 짧은 틈에, 공격자가 그 파일을 중요 파일을 가리키는 심볼릭 링크로 바꿔치기한다. 실행 순서에 따라 결과가 달라지는 점을 악용한다.
- ( ㉡ ): 표적 조직의 구성원이 자주 방문하는 웹사이트를 미리 감염시켜 두고, 그들이 접속하면 악성 코드를 내려받게 한다.`,
    answers: [
      '레이스 컨디션, 워터링 홀',
      '레이스 컨디션|레이스 콘디션|race condition|경쟁 조건|경쟁 상태|경합 조건|경쟁 상황, 워터링 홀|watering hole',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['R___ C________, W_______ H___', '㉠은 두 프로세스가 앞서려고 다투는 모습, ㉡은 사자가 물웅덩이 옆에서 먹이를 기다리는 모습에서 온 이름이다.'],
    explanation:
      '레이스 컨디션은 검사 시점과 사용 시점의 차이(TOCTOU)를 노린다. 임시 파일 이름을 예측할 수 없게 만들고, 심볼릭 링크인지 확인하며, 검사와 사용을 하나의 동작으로 묶어 막는다. 워터링 홀은 표적이 믿고 찾는 사이트를 거치는 표적 공격으로, 메일로 직접 속이는 스피어 피싱과 구분한다.',
    tags: ['레이스 컨디션', '심볼릭 링크', '워터링 홀', '최신기출경향'],
  },
  {
    ...common,
    id: 'sec-11',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '공급망 보안 명세서와 침입 은닉 도구',
    prompt: `다음 ㉠, ㉡에 들어갈 용어를 차례로 쓰시오.

- ( ㉠ ): 소프트웨어를 이루는 오픈소스와 라이브러리의 이름, 버전, 공급자, 의존 관계를 적은 명세서. 취약점이 발견되었을 때 영향을 받는 제품을 빠르게 찾을 수 있어 공급망 보안의 기본 자료로 쓰인다. (영문 약어)
- ( ㉡ ): 침입에 성공한 공격자가 관리자 권한을 유지하면서 자신의 프로세스, 파일, 접속 흔적을 숨기는 데 쓰는 프로그램 모음`,
    answers: [
      'SBOM, 루트킷',
      'SBOM|software bill of materials|소프트웨어 자재 명세서|소프트웨어 명세서|소프트웨어 구성 명세서, 루트킷|루트 킷|rootkit|root kit',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['S___, ㄹㅌㅋ', '㉠은 제조업의 부품 명세서(Bill of Materials)를 소프트웨어에 적용한 것이다. ㉡은 최고 관리자 계정의 이름과 도구 모음을 뜻하는 말을 합친 이름이다.'],
    explanation:
      'SBOM(Software Bill of Materials)은 소프트웨어의 구성 요소 목록이다. 널리 쓰는 라이브러리에 취약점이 생겨도 어떤 제품이 영향을 받는지 바로 확인할 수 있다. 루트킷은 시스템 명령이나 커널을 바꾸어 침입 사실을 숨긴다. 인증을 우회하는 출입구인 백도어, 정상 프로그램으로 위장하는 트로이 목마, 스스로 복제하는 웜과 구분한다.',
    tags: ['SBOM', '공급망 보안', '루트킷', '최신기출경향'],
  },
  {
    ...common,
    id: 'sec-12',
    subcategory: 'security',
    type: 'short-answer',
    difficulty: 2,
    title: '블록 암호 알고리즘 구분',
    prompt: `다음 설명에 해당하는 대칭키 블록 암호의 이름을 ㉠~㉣ 순서로 쓰시오. (영문)

- ( ㉠ ): 라이(Lai)와 매시(Massey)가 설계했다. 64비트 블록과 128비트 키를 쓰며, 전자우편 보안 프로그램 PGP에 사용되었다.
- ( ㉡ ): 미국 국가안보국(NSA)이 개발하여 클리퍼 칩에 넣은 알고리즘이다. 64비트 블록과 80비트 키를 쓰며, 주로 전화기의 음성을 암호화하는 데 쓰였다.
- ( ㉢ ): DES를 대신하도록 미국 NIST가 공모하여 정한 표준이다. 128비트 블록과 128, 192, 256비트 키를 쓴다.
- ( ㉣ ): 국내 학계, 연구기관, 정부가 함께 개발한 국가 표준이다. 128비트 블록과 128, 192, 256비트 키를 쓰며 경량 환경과 하드웨어 구현에 알맞다.`,
    answers: [
      'IDEA, Skipjack, AES, ARIA',
      'IDEA|international data encryption algorithm, skipjack|스킵잭, AES|advanced encryption standard|rijndael|레인달, ARIA|아리아',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['I___, S_______, A__, A___', '㉢과 ㉣은 블록과 키의 길이가 같으므로 만든 곳으로 구분한다. ㉣의 이름에는 학계(Academy), 연구기관(Research Institute), 정부(Agency)가 들어 있다.'],
    explanation:
      'IDEA는 64비트 블록에 128비트 키, Skipjack은 64비트 블록에 80비트 키를 쓴다. AES는 Rijndael이 채택된 미국 표준이고 ARIA는 국내 표준이며, 둘 다 SPN 계열의 구조이다. 국내 알고리즘인 SEED는 한국인터넷진흥원이 개발했고 128비트 블록과 128비트 키를 쓰는 페이스텔(Feistel) 구조라는 점이 ARIA와 다르다.',
    tags: ['블록 암호', '대칭키', 'IDEA', 'Skipjack', 'AES', 'ARIA', '최신기출경향'],
  },
]
