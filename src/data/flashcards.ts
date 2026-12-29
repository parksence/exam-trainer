import type { CategoryId, Flashcard, Subcategory } from '../types/exam.ts'

type Row = [subcategory: Subcategory, front: string, back: string, tags: string[], mnemonic?: string]

const build = (category: CategoryId, prefix: string, rows: Row[]): Flashcard[] =>
  rows.map(([subcategory, front, back, tags, mnemonic], i) => ({
    id: `card-${prefix}-${String(i + 1).padStart(2, '0')}`,
    category,
    subcategory,
    front,
    back,
    tags,
    ...(mnemonic ? { mnemonic } : {}),
  }))

export const FLASHCARDS: Flashcard[] = [
  ...build('programming', 'prog', [
    ['c', 'C에서 static 지역변수의 초기화 시점과 수명은?', '프로그램 시작 시 한 번만 초기화되고 프로그램이 끝날 때까지 값을 유지한다. 초깃값을 쓰지 않으면 0이다.', ['static']],
    ['c', 'int *p[3]과 int (*p)[3]의 차이는?', 'int *p[3]은 int 포인터 3개를 담은 배열이고, int (*p)[3]은 int 3개짜리 배열을 가리키는 포인터이다.', ['포인터'], '괄호가 없으면 []가 먼저 결합하여 배열이 된다'],
    ['c', '*p++와 (*p)++의 차이는?', '*p++는 현재 값을 사용한 뒤 포인터를 다음 칸으로 옮긴다. (*p)++는 포인터는 그대로 두고 가리키는 값을 1 늘린다.', ['포인터', '증감연산자']],
    ['c', '배열 s가 char s[] = "ABC"일 때 sizeof(s)와 strlen(s)의 값은?', 'sizeof(s)는 널 문자를 포함한 4, strlen(s)는 널 문자를 제외한 3이다.', ['문자열']],
    ['java', 'Java에서 동적 바인딩이 적용되는 멤버는?', '오버라이딩된 인스턴스 메서드에만 적용된다. 필드와 static 메서드는 변수의 선언 타입을 따른다.', ['오버라이딩']],
    ['java', '오버로딩과 오버라이딩의 차이는?', '오버로딩은 같은 이름의 메서드를 매개변수의 개수나 타입을 달리하여 여러 개 정의하는 것이고, 오버라이딩은 상속받은 메서드를 같은 시그니처로 재정의하는 것이다.', ['오버로딩', '오버라이딩']],
    ['java', '자식 객체를 생성할 때 생성자 본문의 실행 순서는?', '부모 생성자 본문이 먼저, 자식 생성자 본문이 나중에 실행된다. 자식 생성자에 super()가 없으면 컴파일러가 자동으로 넣는다.', ['생성자']],
    ['java', 'try에서 return할 때 finally는 실행되는가?', '실행된다. 기본형 반환값은 finally보다 먼저 확정되므로 finally에서 변수를 바꿔도 반환값은 그대로이다.', ['예외처리']],
    ['python', 'Python에서 a[::-1]의 의미는?', '처음부터 끝까지 역순으로 뒤집은 새 객체를 만든다. 원본은 바뀌지 않는다.', ['슬라이싱']],
    ['python', '리스트의 append와 extend의 차이는?', 'append([1, 2])는 리스트 자체를 원소 하나로 추가하고, extend([1, 2])는 1과 2를 각각 추가한다.', ['리스트']],
    ['python', 'Python에서 -7 // 2와 -7 % 2의 값은?', '몫은 음의 무한대 방향으로 내림하여 -4이고, 나머지는 1이다. C와 Java에서는 각각 -3과 -1이다.', ['연산자']],
  ]),
  ...build('sql-db', 'db', [
    ['sql', 'SELECT문의 논리적 실행 순서는?', 'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY 순서이다. 그래서 WHERE에는 집계 함수를 쓸 수 없다.', ['SELECT'], '프웨그해셀오'],
    ['sql', 'DDL, DML, DCL의 대표 명령어는?', 'DDL은 CREATE, ALTER, DROP, TRUNCATE이고 DML은 SELECT, INSERT, UPDATE, DELETE이다. DCL은 GRANT, REVOKE이며 COMMIT, ROLLBACK, SAVEPOINT는 TCL로 구분한다.', ['DDL', 'DML', 'DCL']],
    ['sql', 'DELETE, TRUNCATE, DROP의 차이는?', 'DELETE는 조건에 맞는 행을 지우고 구조를 남긴다. TRUNCATE는 모든 행을 비우고 구조를 남긴다. DROP은 테이블 구조까지 삭제한다.', ['DDL', 'DML']],
    ['sql', 'UNION과 UNION ALL의 차이는?', 'UNION은 중복된 행을 제거하고, UNION ALL은 중복을 포함하여 모두 출력한다.', ['집합 연산']],
    ['sql', '인덱스의 장점과 단점은?', '검색 속도를 높이지만 추가 저장 공간이 필요하고, 삽입, 수정, 삭제 때 인덱스도 갱신해야 하므로 변경이 잦으면 성능이 떨어진다.', ['인덱스']],
    ['db-theory', '정규화 단계별로 제거하는 대상은?', '1NF는 원자값이 아닌 도메인, 2NF는 부분 함수 종속, 3NF는 이행 함수 종속, BCNF는 후보키가 아닌 결정자, 4NF는 다치 종속, 5NF는 후보키를 통하지 않는 조인 종속을 제거한다.', ['정규화'], '도부이결다조'],
    ['db-theory', '트랜잭션의 네 가지 특성은?', '원자성(Atomicity), 일관성(Consistency), 격리성(Isolation), 지속성(Durability)이다.', ['트랜잭션'], 'ACID'],
    ['db-theory', '격리수준을 낮은 것부터 나열하면?', 'READ UNCOMMITTED, READ COMMITTED, REPEATABLE READ, SERIALIZABLE 순서이다. 높을수록 이상 현상은 줄지만 동시성이 낮아진다.', ['격리수준']],
    ['db-theory', '이상 현상(Anomaly)의 세 종류는?', '삽입 이상, 삭제 이상, 갱신 이상이다. 데이터 중복 때문에 생기며 정규화로 줄인다.', ['이상 현상'], '삽삭갱'],
    ['db-theory', '관계대수의 순수 관계 연산자와 기호는?', 'Select σ, Project π, Join ⋈, Division ÷이다. Select는 행을, Project는 열을 추출한다.', ['관계대수']],
    ['db-theory', '차수(Degree)와 카디널리티(Cardinality)의 뜻은?', '차수는 속성(열)의 개수, 카디널리티는 튜플(행)의 개수이다.', ['릴레이션'], '속차튜카'],
  ]),
  ...build('network-security', 'net', [
    ['network', 'OSI 7계층을 1계층부터 나열하면?', '물리, 데이터 링크, 네트워크, 전송, 세션, 표현, 응용 계층이다.', ['OSI'], '물데네전세표응'],
    ['network', 'OSI 1~4계층의 전송 단위는?', '물리 계층은 비트, 데이터 링크 계층은 프레임, 네트워크 계층은 패킷, 전송 계층은 세그먼트이다.', ['OSI'], '비프패세'],
    ['network', 'TCP와 UDP의 차이는?', 'TCP는 연결형이며 순서 보장, 흐름 제어, 혼잡 제어, 재전송을 제공한다. UDP는 비연결형이라 신뢰성은 낮지만 헤더가 작고 빠르다.', ['TCP', 'UDP']],
    ['network', '흐름 제어와 혼잡 제어의 차이는?', '흐름 제어는 수신자의 처리 능력에 맞춰 송신량을 조절하며 슬라이딩 윈도우를 쓴다. 혼잡 제어는 네트워크의 혼잡도에 맞춰 조절하며 느린 시작과 혼잡 회피를 쓴다.', ['TCP']],
    ['network', 'IPv4와 IPv6의 주소 길이는?', 'IPv4는 8비트씩 4부분으로 32비트, IPv6는 16비트씩 8부분으로 128비트이다.', ['IP']],
    ['network', 'NAT의 역할은?', '사설 IP 주소를 공인 IP 주소로 변환하여 여러 내부 호스트가 적은 수의 공인 주소로 인터넷을 쓰게 한다.', ['NAT']],
    ['security', '정보보안의 3요소는?', '기밀성(Confidentiality), 무결성(Integrity), 가용성(Availability)이다.', ['보안 3요소'], 'CIA'],
    ['security', '대칭키와 비대칭키 암호화의 차이는?', '대칭키는 암호화와 복호화에 같은 키를 써서 빠르지만 키 전달이 어렵다. 비대칭키는 공개키와 개인키를 나눠 키 전달이 쉽지만 느리다.', ['암호화']],
    ['security', 'SYN Flooding의 원리는?', '3-Way Handshake에서 SYN만 대량으로 보내고 마지막 ACK를 보내지 않아 서버의 연결 대기 큐를 소진시킨다.', ['DoS']],
    ['security', 'AAA의 세 요소는?', '인증(Authentication), 인가(Authorization), 계정 관리(Accounting)이다.', ['AAA'], '인증은 누구인지, 인가는 무엇을 할 수 있는지'],
    ['security', '솔트(Salt)의 용도는?', '비밀번호를 해시하기 전에 덧붙이는 임의의 값이다. 같은 비밀번호도 다른 해시값을 갖게 하여 레인보우 테이블 공격을 어렵게 한다.', ['해시']],
  ]),
  ...build('sw-engineering', 'sw', [
    ['sw-design', '결합도를 낮은 것부터 나열하면?', '자료, 스탬프, 제어, 외부, 공통, 내용 결합도 순서이다. 낮을수록 좋다.', ['결합도'], '자스제외공내'],
    ['sw-design', '응집도를 높은 것부터 나열하면?', '기능적, 순차적, 교환적(통신적), 절차적, 시간적, 논리적, 우연적 응집도 순서이다. 높을수록 좋다.', ['응집도'], '기순교절시논우'],
    ['sw-design', '팬인(Fan-in)과 팬아웃(Fan-out)의 뜻은?', '팬인은 어떤 모듈을 호출하는 상위 모듈의 수, 팬아웃은 그 모듈이 호출하는 하위 모듈의 수이다.', ['모듈화'], '들어오면 인, 나가면 아웃'],
    ['sw-design', '객체지향 설계 원칙 SOLID는?', '단일 책임(SRP), 개방-폐쇄(OCP), 리스코프 치환(LSP), 인터페이스 분리(ISP), 의존 역전(DIP) 원칙이다.', ['객체지향'], 'SOLID'],
    ['design-pattern', 'GoF 생성 패턴 5가지는?', 'Abstract Factory, Builder, Factory Method, Prototype, Singleton이다.', ['디자인 패턴'], '추빌팩프싱'],
    ['design-pattern', 'GoF 구조 패턴 7가지는?', 'Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy이다.', ['디자인 패턴'], 'ABCDFFP'],
    ['testing', '구문, 결정, 조건 커버리지의 차이는?', '구문은 모든 문장을 한 번 이상 실행하고, 결정은 전체 조건식의 참과 거짓을, 조건은 개별 조건식의 참과 거짓을 한 번 이상 확인한다.', ['커버리지']],
    ['testing', '알파 테스트와 베타 테스트의 차이는?', '알파 테스트는 개발자의 환경에서 사용자가 개발자와 함께 수행하고, 베타 테스트는 실제 사용 환경에서 선정된 사용자가 수행한다.', ['인수 테스트']],
    ['os-algo', '교착상태의 네 가지 필요조건은?', '상호 배제, 점유와 대기, 비선점, 환형 대기이다. 하나라도 깨지면 교착상태가 생기지 않는다.', ['교착상태'], '상점비환'],
    ['os-algo', 'HRN 스케줄링의 우선순위 계산식은?', '(대기시간 + 서비스시간) / 서비스시간이며, 값이 클수록 먼저 실행한다.', ['스케줄링']],
    ['os-algo', '스래싱(Thrashing)이란?', '프로세스의 실행 시간보다 페이지 교체에 쓰는 시간이 더 많아지는 현상이다. 워킹셋을 메모리에 유지하거나 다중 프로그래밍 정도를 낮춰 줄인다.', ['가상 메모리']],
  ]),
]
