import type { Question } from '../../types/exam.ts'

const common = { category: 'sw-engineering', source: 'builtin' } as const

export const swEngineeringQuestions: Question[] = [
  {
    ...common,
    id: 'sw-01',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: '결합도 유형 구분',
    prompt: `다음 ㉠, ㉡에 해당하는 결합도의 이름을 차례로 쓰시오.

- ㉠: 두 모듈이 배열이나 레코드 같은 자료 구조를 매개변수로 주고받을 때의 결합도
- ㉡: 여러 모듈이 하나의 전역 데이터 영역을 함께 참조하고 갱신할 때의 결합도`,
    answers: ['스탬프 결합도, 공통 결합도', '스탬프|스템프|stamp|검인, 공통|공유|common'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅅㅌㅍ, ㄱㅌ', '낮은 순서인 자료, 스탬프, 제어, 외부, 공통, 내용에서 찾는다.'],
    explanation:
      '스탬프 결합도는 자료 구조 전체를 전달하는 경우이고, 필요한 값만 매개변수로 전달하면 자료 결합도이다. 공통 결합도는 전역 데이터를 공유하는 경우로 한 모듈의 변경이 다른 모듈에 영향을 준다. 결합도는 낮을수록, 응집도는 높을수록 좋은 설계이다.',
    tags: ['결합도', '모듈화'],
  },
  {
    ...common,
    id: 'sw-02',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: '응집도 유형 구분',
    prompt:
      '모듈 안에서 한 활동의 출력 데이터를 다음 활동의 입력 데이터로 사용하는 경우의 응집도를 쓰시오. (예: 파일에서 읽은 자료를 그대로 넘겨받아 합계를 계산하는 모듈)',
    answers: ['순차적 응집도', '순차 응집도', '순차적', '순차', 'Sequential Cohesion', '순차적 응집도(Sequential Cohesion)'],
    matchMode: 'normalized-text',
    hints: ['ㅅㅊㅈ', '같은 입력을 쓰는 교환적 응집도, 순서만 정해진 절차적 응집도와 구분한다.'],
    explanation:
      '앞 활동의 출력이 뒤 활동의 입력이 되면 순차적 응집도이다. 교환적 응집도는 여러 활동이 같은 입력과 출력을 사용하지만 서로 데이터를 넘기지는 않는다. 절차적 응집도는 정해진 순서로 수행될 뿐 데이터로 이어지지 않는다.',
    tags: ['응집도', '모듈화'],
  },
  {
    ...common,
    id: 'sw-03',
    subcategory: 'design-pattern',
    type: 'short-answer',
    difficulty: 1,
    title: '상태 변화 통지 패턴',
    prompt: `다음 설명에 해당하는 GoF 디자인 패턴의 이름을 영문으로 쓰시오.

- 한 객체의 상태가 바뀌면 그 객체에 의존하는 다른 객체들에게 자동으로 알림이 가고 내용이 갱신된다.
- 일대다 의존 관계를 정의하는 행위 패턴이며, 발행과 구독 구조에 자주 쓰인다.`,
    answers: ['Observer', '옵저버', '옵서버', 'Observer Pattern', '옵저버 패턴', '옵서버 패턴', 'Observer(옵저버)'],
    matchMode: 'normalized-text',
    hints: ['O_______', '상태를 지켜보는 관찰자를 떠올린다.'],
    explanation:
      'Observer는 주체(Subject)에 관찰자를 등록해 두고 상태가 바뀔 때 일괄 통지하는 행위 패턴이다. 객체 사이의 복잡한 상호작용을 중재자에 모으는 Mediator, 상태에 따라 객체의 행동을 바꾸는 State와 구분한다.',
    tags: ['디자인 패턴', '행위 패턴', 'Observer'],
  },
  {
    ...common,
    id: 'sw-04',
    subcategory: 'design-pattern',
    type: 'short-answer',
    difficulty: 2,
    title: '비슷한 구조 패턴 구분',
    prompt: `다음 ㉠, ㉡에 해당하는 GoF 구조 패턴의 이름을 영문으로 차례로 쓰시오.

- ㉠: 실제 객체에 대한 대리 객체를 두어 접근 제어, 지연 생성, 원격 접근 등을 처리한다.
- ㉡: 상속을 쓰지 않고 객체를 겹겹이 감싸 책임이나 기능을 동적으로 추가한다.`,
    answers: ['Proxy, Decorator', 'Proxy|프록시, Decorator|데코레이터|데커레이터'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['P____, D________', '둘 다 원래 객체를 감싸지만, 하나는 접근 통제가, 다른 하나는 기능 확장이 목적이다.'],
    explanation:
      'Proxy는 같은 인터페이스를 가진 대리인이 실제 객체에 대한 접근을 통제한다. Decorator는 원래 객체를 감싸 기능을 덧붙인다. 서로 맞지 않는 인터페이스를 변환해 연결하는 것은 Adapter, 복잡한 하위 시스템에 단순한 창구를 제공하는 것은 Facade이다.',
    tags: ['디자인 패턴', '구조 패턴', 'Proxy', 'Decorator'],
  },
  {
    ...common,
    id: 'sw-05',
    subcategory: 'testing',
    type: 'calculation',
    difficulty: 1,
    title: 'McCabe 순환복잡도',
    prompt:
      '어떤 모듈의 제어 흐름 그래프가 연결된 그래프 1개로 이루어져 있고 노드가 9개, 간선이 11개이다. McCabe의 순환복잡도를 계산하시오.',
    answers: ['4'],
    matchMode: 'normalized-text',
    hints: ['V(G) = E - N + 2', 'E는 간선(화살표), N은 노드이다. 두 값을 바꿔 넣지 않도록 주의한다.'],
    explanation:
      'V(G) = 간선 수 - 노드 수 + 2 = 11 - 9 + 2 = 4이다. 모든 분기가 참과 거짓 두 갈래라면 조건 노드 수 + 1로도 구할 수 있으므로 이 모듈의 조건 노드는 3개이다. 이 값은 기본 경로 테스트에서 필요한 독립 경로의 수와 같다.',
    traceSteps: [
      { title: '값 확인', state: 'E = 11, N = 9' },
      { title: '공식 대입', state: 'V(G) = 11 - 9 + 2' },
      { title: '결과', state: 'V(G) = 4', note: '독립 경로 4개' },
    ],
    tags: ['순환복잡도', '화이트박스 테스트'],
  },
  {
    ...common,
    id: 'sw-06',
    subcategory: 'testing',
    type: 'short-answer',
    difficulty: 3,
    title: '화이트박스 커버리지 판별',
    prompt: `다음 조건문을 테스트 케이스 두 개로 검사했다. 단축 평가는 하지 않는다고 가정한다.

if (a > 0 AND b > 0) then x = 1

- 테스트 1: a = 1, b = -1
- 테스트 2: a = -1, b = 1

구문(문장), 결정(분기), 조건 커버리지 중에서 100% 달성한 것을 쓰시오.`,
    answers: ['조건 커버리지', '조건', 'Condition Coverage', '조건 검증 기준', '조건 커버리지(Condition Coverage)'],
    matchMode: 'normalized-text',
    hints: ['개별 조건식과 전체 결과를 따로 보기', 'a > 0, b > 0 각각의 참과 거짓, 그리고 전체 조건의 참과 거짓을 표로 적는다.'],
    explanation:
      'a > 0은 참과 거짓, b > 0은 거짓과 참이 한 번씩 나오므로 조건 커버리지는 100%이다. 그러나 전체 조건은 두 번 모두 거짓이라 참 분기를 지나지 않아 결정 커버리지는 만족하지 않는다. x = 1도 실행되지 않으므로 구문 커버리지도 만족하지 않는다.',
    traceSteps: [
      { title: '테스트 1', state: 'a > 0 참, b > 0 거짓, 전체 거짓' },
      { title: '테스트 2', state: 'a > 0 거짓, b > 0 참, 전체 거짓' },
      { title: '구문', state: 'x = 1이 실행되지 않음', note: '미달성' },
      { title: '결정', state: '전체 조건의 참이 없음', note: '미달성' },
      { title: '조건', state: '개별 조건의 참과 거짓이 모두 나옴', note: '달성' },
    ],
    tags: ['화이트박스 테스트', '커버리지'],
  },
  {
    ...common,
    id: 'sw-07',
    subcategory: 'testing',
    type: 'short-answer',
    difficulty: 1,
    title: '블랙박스 테스트 기법',
    prompt:
      '입력값의 유효 범위가 0 이상 100 이하인 프로그램을 검사하기 위해 -1, 0, 1, 99, 100, 101을 테스트 값으로 선택했다. 이때 사용한 블랙박스 테스트 기법의 이름을 쓰시오.',
    answers: ['경계값 분석', '경곗값 분석', '경계값 분석 테스트', '경계 값 분석', '한계값 분석', 'Boundary Value Analysis', '경계값 분석(Boundary Value Analysis)', 'BVA'],
    matchMode: 'normalized-text',
    hints: ['ㄱㄱㄱ ㅂㅅ', '구간마다 대표값 하나를 고르는 동치 분할과 달리 구간의 끝에 집중한다.'],
    explanation:
      '오류는 범위의 경계에서 많이 발생하므로 경계와 그 바로 안팎의 값을 고르는 기법이 경계값 분석이다. 동치 분할은 -10, 50, 150처럼 각 구간의 대표값을 고른다. 이 밖에 원인-효과 그래프, 비교 테스트, 오류 예측도 블랙박스 기법이다.',
    tags: ['블랙박스 테스트', '경계값 분석', '동치 분할'],
  },
  {
    ...common,
    id: 'sw-08',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: 'UML 클래스 관계',
    prompt: `다음 설명에 해당하는 UML 관계의 이름을 쓰시오.

- 전체와 부분의 관계이며, 부분은 전체에 종속되어 전체가 사라지면 함께 사라진다.
- 전체 쪽 끝에 속이 채워진 마름모를 그려 표현한다. (예: 집과 방)`,
    answers: [
      '합성 관계',
      '합성',
      '포함 관계',
      '포함',
      '복합 관계',
      '복합',
      '복합 연관',
      '합성 연관',
      '컴포지션',
      'Composition',
      '합성 관계(Composition)',
      '포함 관계(Composition)',
    ],
    matchMode: 'normalized-text',
    hints: ['C__________', '속이 빈 마름모인 집합 관계에서는 부분이 독립적으로 존재할 수 있다.'],
    explanation:
      '합성(Composition)은 전체와 부분의 생명주기가 같고 채워진 마름모로 표현한다. 교재에 따라 포함 관계라고도 한다. 집합(Aggregation)은 부분이 독립적으로 존재할 수 있고 빈 마름모로 표현한다. 일반화는 빈 삼각형 화살표 실선, 실체화는 빈 삼각형 화살표 점선, 의존은 점선 화살표이다.',
    tags: ['UML', '클래스 다이어그램', '합성'],
  },
  {
    ...common,
    id: 'sw-09',
    subcategory: 'os-algo',
    type: 'calculation',
    difficulty: 3,
    title: 'FIFO와 LRU 페이지 부재 횟수',
    prompt: `페이지 프레임이 3개이고 처음에는 모두 비어 있다. 다음 순서로 페이지를 참조할 때 FIFO와 LRU 알고리즘의 페이지 부재 횟수를 차례로 쓰시오. (쉼표로 구분)

참조 순서: 1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5`,
    answers: ['9, 10', 'FIFO 9, LRU 10', '9회, 10회', '9번, 10번', 'FIFO 9회, LRU 10회'],
    matchMode: 'normalized-text',
    hints: ['들어온 순서와 사용한 순서', 'FIFO는 적중해도 순서가 바뀌지 않고, LRU는 적중한 페이지가 가장 최근으로 옮겨진다.'],
    explanation:
      '처음 7번의 참조는 두 알고리즘 모두 부재이다. FIFO는 그다음 1, 2가 적중하고 3, 4가 부재, 5가 적중하여 총 9회이다. LRU는 1, 2가 적중한 뒤 3, 4, 5가 모두 부재라서 총 10회이다. 차이는 1과 2가 적중했을 때 LRU만 순서를 갱신한다는 데서 생긴다.',
    traceSteps: [
      { title: '참조 1, 2, 3', state: 'FIFO [1, 2, 3], LRU [1, 2, 3]', note: '부재 누적 FIFO 3, LRU 3. 왼쪽이 다음 교체 대상' },
      { title: '참조 4', state: 'FIFO [2, 3, 4], LRU [2, 3, 4]', note: '부재 누적 FIFO 4, LRU 4' },
      { title: '참조 1', state: 'FIFO [3, 4, 1], LRU [3, 4, 1]', note: '부재 누적 FIFO 5, LRU 5' },
      { title: '참조 2', state: 'FIFO [4, 1, 2], LRU [4, 1, 2]', note: '부재 누적 FIFO 6, LRU 6' },
      { title: '참조 5', state: 'FIFO [1, 2, 5], LRU [1, 2, 5]', note: '부재 누적 FIFO 7, LRU 7' },
      { title: '참조 1', state: 'FIFO [1, 2, 5], LRU [2, 5, 1]', note: '둘 다 적중. LRU만 순서 변경' },
      { title: '참조 2', state: 'FIFO [1, 2, 5], LRU [5, 1, 2]', note: '둘 다 적중. LRU만 순서 변경' },
      { title: '참조 3', state: 'FIFO [2, 5, 3], LRU [1, 2, 3]', note: '부재 누적 FIFO 8, LRU 8' },
      { title: '참조 4', state: 'FIFO [5, 3, 4], LRU [2, 3, 4]', note: '부재 누적 FIFO 9, LRU 9' },
      { title: '참조 5', state: 'FIFO [5, 3, 4], LRU [3, 4, 5]', note: 'FIFO 적중 9, LRU 부재 10' },
    ],
    tags: ['페이지 교체', 'FIFO', 'LRU'],
  },
  {
    ...common,
    id: 'sw-10',
    subcategory: 'os-algo',
    type: 'calculation',
    difficulty: 3,
    title: 'SJF와 SRT 평균 대기시간',
    prompt: `다음 프로세스를 비선점 SJF와 선점형 SRT로 각각 스케줄링할 때의 평균 대기시간을 차례로 쓰시오. (쉼표로 구분, 문맥 교환 시간은 무시)

| 프로세스 | 도착시간 | 실행시간 |
|----------|----------|----------|
| P1       | 0        | 8        |
| P2       | 1        | 4        |
| P3       | 2        | 9        |
| P4       | 3        | 5        |`,
    answers: ['7.75, 6.5', '7.75, 6.50', 'SJF 7.75, SRT 6.5'],
    matchMode: 'normalized-text',
    hints: ['대기시간 = 완료 - 도착 - 실행', 'SJF는 P1이 끝난 뒤에 고르고, SRT는 새 프로세스가 도착할 때마다 남은 시간을 비교한다.'],
    explanation:
      'SJF는 P1, P2, P4, P3 순서로 실행되어 대기시간이 P1 0, P2 7, P3 15, P4 9이고 평균은 31 / 4 = 7.75이다. SRT는 시점 1에 P2가 P1을 선점하여 P1, P2, P4, P1, P3 순서로 실행된다. 대기시간은 P1 9, P2 0, P3 15, P4 2이고 평균은 26 / 4 = 6.5이다.',
    traceSteps: [
      { title: 'SJF 실행 순서', state: 'P1(0~8), P2(8~12), P4(12~17), P3(17~26)' },
      { title: 'SJF 대기시간', state: 'P1 0, P2 8 - 1 = 7, P3 17 - 2 = 15, P4 12 - 3 = 9', note: '합 31, 평균 7.75' },
      { title: 'SRT 시점 1', state: 'P1 남은 시간 7, P2 실행시간 4', note: 'P2가 선점' },
      { title: 'SRT 시점 5', state: 'P1 7, P3 9, P4 5', note: 'P4 선택' },
      { title: 'SRT 실행 순서', state: 'P1(0~1), P2(1~5), P4(5~10), P1(10~17), P3(17~26)' },
      { title: 'SRT 대기시간', state: 'P1 10 - 1 = 9, P2 0, P3 17 - 2 = 15, P4 5 - 3 = 2', note: '합 26, 평균 6.5' },
    ],
    tags: ['스케줄링', 'SJF', 'SRT', '대기시간'],
  },
  {
    ...common,
    id: 'sw-11',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 1,
    title: '스크럼 이벤트',
    prompt: `스크럼(Scrum)에 대한 다음 설명에서 ㉠, ㉡에 들어갈 회의의 이름을 차례로 쓰시오.

- ( ㉠ ): 스프린트 기간에 매일 약 15분 동안 진행 상황과 장애 요소를 공유한다.
- ( ㉡ ): 스프린트가 끝난 뒤 일하는 방식을 돌아보고 개선점을 찾는다. 결과물을 시연하고 의견을 받는 검토 회의와는 다르다.`,
    answers: [
      '일일 스크럼 회의, 스프린트 회고',
      '일일 스크럼|데일리 스크럼|daily scrum|일일 스탠드업|데일리 스탠드업|daily standup, 회고|retrospective|레트로스펙티브',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅇㅇ ㅅㅋㄹ, ㅎㄱ', '㉠은 Daily, ㉡은 Retrospective에 해당한다.'],
    explanation:
      '스크럼은 스프린트 계획, 일일 스크럼 회의, 스프린트 검토, 스프린트 회고 순서로 진행된다. 검토는 제품을, 회고는 일하는 과정을 다룬다. XP는 짝 프로그래밍, 테스트 주도 개발, 지속적 통합 같은 실천 방법을 강조하는 애자일 방법론이다.',
    tags: ['애자일', '스크럼', 'XP'],
  },
  {
    ...common,
    id: 'sw-12',
    subcategory: 'testing',
    type: 'short-answer',
    difficulty: 1,
    title: '통합 테스트의 임시 모듈',
    prompt: `다음 ㉠, ㉡에 들어갈 용어를 차례로 쓰시오.

- 하향식 통합 테스트에서는 아직 개발되지 않은 하위 모듈을 대신하여 정해진 값만 돌려주는 ( ㉠ )을 사용한다.
- 상향식 통합 테스트에서는 아직 개발되지 않은 상위 모듈을 대신하여 하위 모듈을 호출하고 결과를 확인하는 ( ㉡ )를 사용한다.`,
    answers: ['스텁, 드라이버', '스텁|스터브|stub|테스트 스텁, 드라이버|driver|테스트 드라이버'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅅㅌ, ㄷㄹㅇㅂ', '호출당하는 쪽을 대신하는지, 호출하는 쪽을 대신하는지 구분한다.'],
    explanation:
      '하향식은 상위 모듈부터 통합하므로 호출받을 하위 모듈을 흉내 내는 스텁이 필요하다. 상향식은 하위 모듈부터 묶은 클러스터를 호출해 줄 드라이버가 필요하다. 통합할 때마다 기존 기능에 새 오류가 없는지 다시 확인하는 것은 회귀 테스트이다.',
    tags: ['통합 테스트', '스텁', '드라이버'],
  },
  {
    ...common,
    id: 'sw-13',
    subcategory: 'os-algo',
    type: 'calculation',
    difficulty: 3,
    title: 'HRN 스케줄링 순서와 평균 반환시간',
    prompt: `다음 프로세스를 비선점 HRN으로 스케줄링할 때 실행 순서와 평균 반환시간을 차례로 쓰시오. (쉼표로 구분, 문맥 교환 시간은 무시)

| 프로세스 | 도착시간 | 서비스시간 |
|----------|----------|------------|
| P1       | 0        | 5          |
| P2       | 1        | 7          |
| P3       | 2        | 3          |
| P4       | 4        | 2          |`,
    answers: [
      'P1, P3, P4, P2, 8.25',
      'P1 → P3 → P4 → P2, 8.25',
      'P1 -> P3 -> P4 -> P2, 8.25',
      'P1 > P3 > P4 > P2, 8.25',
    ],
    matchMode: 'normalized-text',
    hints: ['(대기 + 서비스) / 서비스', '프로세스 하나가 끝날 때마다 그 시점의 대기시간으로 응답률을 다시 계산하고 가장 큰 것을 고른다.'],
    explanation:
      '시점 5의 응답률은 P2 (4 + 7) / 7 ≈ 1.57, P3 (3 + 3) / 3 = 2, P4 (1 + 2) / 2 = 1.5이므로 P3이 먼저이다. 시점 8에는 P2 (7 + 7) / 7 = 2, P4 (4 + 2) / 2 = 3이라 P4가 실행된다. 반환시간은 P1 5, P3 8 - 2 = 6, P4 10 - 4 = 6, P2 17 - 1 = 16이고 평균은 33 / 4 = 8.25이다. 가장 짧은 작업부터 고르는 SJF였다면 시점 5에 P4가 먼저 실행된다.',
    traceSteps: [
      { title: '시점 0', state: 'P1만 도착, P1(0~5)' },
      { title: '시점 5의 응답률', state: 'P2 11 / 7 ≈ 1.57, P3 6 / 3 = 2, P4 3 / 2 = 1.5', note: 'P3 선택, P3(5~8)' },
      { title: '시점 8의 응답률', state: 'P2 14 / 7 = 2, P4 6 / 2 = 3', note: 'P4 선택, P4(8~10)' },
      { title: '시점 10', state: 'P2(10~17)' },
      { title: '반환시간', state: 'P1 5, P2 16, P3 6, P4 6', note: '합 33, 평균 8.25' },
    ],
    tags: ['스케줄링', 'HRN', '반환시간'],
  },
  {
    ...common,
    id: 'sw-14',
    subcategory: 'os-algo',
    type: 'calculation',
    difficulty: 3,
    title: '라운드 로빈 평균 대기시간',
    prompt: `다음 네 프로세스가 시점 0에 P1, P2, P3, P4 순서로 준비 큐에 들어왔다. 시간 할당량이 2인 라운드 로빈(RR)으로 스케줄링할 때의 평균 대기시간을 쓰시오. (문맥 교환 시간은 무시)

| 프로세스 | 실행시간 |
|----------|----------|
| P1       | 5        |
| P2       | 2        |
| P3       | 4        |
| P4       | 3        |`,
    answers: ['7.25', '29/4'],
    matchMode: 'normalized-text',
    hints: ['끝나지 않은 프로세스는 큐의 맨 뒤로', '간트 차트에 2칸씩 채우고 완료 시점을 표시한다. 모두 0에 도착했으므로 대기시간은 완료시간 - 실행시간이다.'],
    explanation:
      '실행 순서는 P1(0~2), P2(2~4), P3(4~6), P4(6~8), P1(8~10), P3(10~12), P4(12~13), P1(13~14)이다. 대기시간은 P1 14 - 5 = 9, P2 4 - 2 = 2, P3 12 - 4 = 8, P4 13 - 3 = 10이고 평균은 29 / 4 = 7.25이다. 시간 할당량이 아주 크면 FCFS와 같아지고, 너무 작으면 문맥 교환이 잦아진다.',
    traceSteps: [
      { title: '첫 바퀴', state: 'P1(0~2), P2(2~4), P3(4~6), P4(6~8)', note: 'P2 완료. 남은 시간 P1 3, P3 2, P4 1' },
      { title: '둘째 바퀴', state: 'P1(8~10), P3(10~12), P4(12~13)', note: 'P3, P4 완료. P4는 1만 쓰고 끝난다' },
      { title: '셋째 바퀴', state: 'P1(13~14)', note: 'P1 완료' },
      { title: '대기시간', state: 'P1 9, P2 2, P3 8, P4 10', note: '합 29, 평균 7.25' },
    ],
    tags: ['스케줄링', 'RR', '대기시간'],
  },
  {
    ...common,
    id: 'sw-15',
    subcategory: 'os-algo',
    type: 'short-answer',
    difficulty: 2,
    title: '교착상태의 조건과 회피',
    prompt: `교착상태(Deadlock)에 대한 다음 설명에서 ㉠~㉢에 들어갈 용어를 차례로 쓰시오.

- 교착상태의 네 가지 필요조건은 상호 배제, ( ㉠ ), 비선점, ( ㉡ )이다.
- ㉠은 프로세스가 자원을 가진 채 다른 프로세스의 자원을 기다리는 것이고, ㉡은 자원을 기다리는 프로세스들이 원형으로 이어지는 것이다.
- 자원을 요청받을 때마다 안전 상태가 유지되는지 확인하고 할당하는 ( ㉢ ) 알고리즘은 대표적인 교착상태 회피 기법이다.`,
    answers: [
      '점유와 대기, 환형 대기, 은행원 알고리즘',
      '점유와 대기|점유 대기|점유 및 대기|점유 후 대기|보유와 대기|보유 및 대기|hold and wait|hold & wait, 환형 대기|순환 대기|원형 대기|circular wait, 은행원|은행가|뱅커|banker',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅈㅇㅇ ㄷㄱ, ㅎㅎ ㄷㄱ, ㅇㅎㅇ', '㉢은 돈을 빌려줄 때 모든 고객의 요구를 들어줄 수 있는지 따지는 직업에서 이름을 따왔다.'],
    explanation:
      '상호 배제, 점유와 대기, 비선점, 환형 대기가 모두 성립해야 교착상태가 생길 수 있다. 예방은 네 조건 중 하나를 미리 막는 방법, 회피는 은행원 알고리즘처럼 안전 상태일 때만 할당하는 방법, 발견은 자원 할당 그래프로 확인하는 방법, 회복은 프로세스를 종료하거나 자원을 빼앗는 방법이다.',
    tags: ['교착상태', '은행원 알고리즘'],
  },
  {
    ...common,
    id: 'sw-16',
    subcategory: 'os-algo',
    type: 'short-answer',
    difficulty: 2,
    title: 'RAID 레벨 구분',
    prompt: `다음 ㉠~㉢에 해당하는 RAID 레벨을 차례로 쓰시오.

- ㉠: 데이터를 여러 디스크에 나누어 저장(스트라이핑)하여 빠르지만, 디스크 하나만 고장 나도 데이터를 잃는다.
- ㉡: 같은 데이터를 다른 디스크에 그대로 복제(미러링)하여 안전하지만, 쓸 수 있는 용량이 절반이 된다.
- ㉢: 데이터와 패리티를 모든 디스크에 분산 저장한다. 디스크가 3개 이상 필요하고 1개의 고장까지 복구할 수 있다.`,
    answers: [
      'RAID 0, RAID 1, RAID 5',
      'RAID 0|0|레벨 0|레이드 0, RAID 1|1|레벨 1|레이드 1, RAID 5|5|레벨 5|레이드 5',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['세 레벨은 모두 5 이하의 숫자', '중복 저장이 없는 것, 통째로 복제하는 것, 패리티를 나눠 저장하는 것의 순서이다. 패리티를 한 디스크에 몰아 두면 RAID 4이다.'],
    explanation:
      'RAID 0은 중복이 없어 속도와 용량이 가장 좋지만 장애에 대비하지 못한다. RAID 1은 복제본이 있어 안전하지만 용량의 절반만 쓴다. RAID 5는 패리티를 분산 저장하여 디스크 n개 중 n - 1개만큼의 용량을 쓴다. 패리티를 두 벌 두어 디스크 2개의 고장까지 견디는 것은 RAID 6이다.',
    tags: ['RAID', '스트라이핑', '미러링', '패리티'],
  },
  {
    ...common,
    id: 'sw-17',
    subcategory: 'testing',
    type: 'essay',
    difficulty: 2,
    title: '화이트박스 테스트와 블랙박스 테스트',
    prompt:
      '화이트박스 테스트와 블랙박스 테스트의 차이를 무엇을 보고 테스트하는지를 기준으로 서술하고, 각각에 속하는 테스트 기법을 한 가지씩 쓰시오.',
    answers: [
      '화이트박스 테스트는 소스 코드의 내부 구조와 실행 경로를 보고 테스트하며 기본 경로 테스트가 이에 속한다. 블랙박스 테스트는 내부를 보지 않고 요구사항 명세를 기준으로 입력에 대한 출력을 확인하며 경계값 분석이 이에 속한다.',
      '내부|소스 코드|논리 구조|로직, 명세|요구사항|기능|입력, 기본 경로|기초 경로|제어 구조|제어 흐름|조건 검사|루프 검사|데이터 흐름|커버리지|구문 검증|분기 검증, 경계값|경곗값|경계 값|동치|동등 분할|원인 효과|원인 결과|비교 검사|비교 테스트|오류 예측|페어와이즈|상태 전이',
    ],
    rubricKeywords: ['화이트박스: 내부 구조', '블랙박스: 명세·기능', '화이트박스 기법', '블랙박스 기법'],
    matchMode: 'keyword-all',
    hints: ['상자 안이 보이는가', '코드를 볼 수 있어야 만들 수 있는 테스트와, 명세서만 있으면 만들 수 있는 테스트를 나눈다.'],
    explanation:
      '화이트박스 테스트는 구조 기반으로, 기본 경로 테스트와 제어 구조 검사(조건, 루프, 데이터 흐름)가 있고 커버리지로 충분한지 평가한다. 블랙박스 테스트는 명세 기반으로, 동치 분할, 경계값 분석, 원인-효과 그래프, 비교 테스트, 오류 예측이 있다. 화이트박스는 주로 단위 테스트에서, 블랙박스는 시스템과 인수 테스트에서 많이 쓴다.',
    tags: ['화이트박스 테스트', '블랙박스 테스트', '경계값 분석'],
  },
  {
    ...common,
    id: 'sw-18',
    subcategory: 'sw-design',
    type: 'essay',
    difficulty: 2,
    title: '결합도와 응집도의 설계 원칙',
    prompt:
      '모듈 설계에서 결합도와 응집도가 각각 무엇을 나타내는지 서술하고, 좋은 설계가 되려면 두 값이 어떠해야 하는지와 그 효과를 쓰시오.',
    answers: [
      '결합도는 모듈 사이의 상호 의존 정도이고, 응집도는 한 모듈 안의 요소들이 하나의 기능을 위해 서로 관련된 정도이다. 결합도는 낮고 응집도는 높게 설계해야 모듈의 독립성이 높아져 변경의 영향이 줄고 유지보수와 재사용이 쉬워진다.',
      '의존|연관|영향을 주|영향을 미치, 하나의 기능|단일 기능|한 가지 기능|기능적|관련|긴밀, 결합도는 낮|결합도를 낮|결합도가 낮|결합도 낮|낮은 결합도|결합도는 최소|결합도를 최소|결합도를 줄|결합도는 약|느슨한 결합, 응집도는 높|응집도를 높|응집도가 높|응집도 높|높은 응집도|응집도는 최대|응집도를 최대|응집도는 강|강한 응집, 독립|유지보수|유지 보수|재사용|파급',
    ],
    rubricKeywords: ['결합도: 모듈 사이의 의존', '응집도: 모듈 내부의 관련성', '낮은 결합도', '높은 응집도', '독립성·유지보수 효과'],
    matchMode: 'keyword-all',
    hints: ['사이와 내부', '하나는 모듈과 모듈의 관계이고 다른 하나는 모듈 안 요소들의 관계이다. 한 모듈을 고칠 때 다른 모듈까지 고쳐야 하는지 생각한다.'],
    explanation:
      '결합도가 낮으면 한 모듈을 고쳐도 다른 모듈에 미치는 파급이 작고, 응집도가 높으면 모듈의 역할이 분명해 이해하고 재사용하기 쉽다. 결합도는 자료, 스탬프, 제어, 외부, 공통, 내용 순서로 높아지고, 응집도는 기능적, 순차적, 교환적, 절차적, 시간적, 논리적, 우연적 순서로 낮아진다.',
    tags: ['결합도', '응집도', '모듈화'],
  },
  {
    ...common,
    id: 'sw-19',
    subcategory: 'os-algo',
    type: 'calculation',
    difficulty: 2,
    title: '이진 트리의 세 가지 순회',
    prompt: `루트가 A인 이진 트리의 자식 관계가 다음과 같다. 전위(Preorder), 중위(Inorder), 후위(Postorder) 순회의 방문 순서를 쉼표로 구분하여 차례로 쓰시오. (예: ABC, BAC, BCA)

| 노드 | 왼쪽 자식 | 오른쪽 자식 |
|------|-----------|-------------|
| A    | B         | C           |
| B    | D         | E           |
| C    | 없음      | F           |
| E    | G         | 없음        |`,
    answers: ['ABDEGCF, DBGEACF, DGEBFCA'],
    matchMode: 'normalized-text',
    hints: ['이름은 루트를 방문하는 시점을 뜻한다', '왼쪽은 언제나 오른쪽보다 먼저이다. 서브트리를 하나의 묶음으로 보고 묶음 안에서도 같은 규칙을 적용한다.'],
    explanation:
      '전위는 루트, 왼쪽, 오른쪽 순서이므로 A 다음에 B의 서브트리(B, D, E, G)와 C의 서브트리(C, F)가 온다. 중위는 왼쪽, 루트, 오른쪽이다. E의 서브트리는 G, E 순서이고, C는 왼쪽 자식이 없어 바로 C, F가 된다. 후위는 왼쪽, 오른쪽, 루트이므로 루트 A가 마지막이다. 전위의 첫 글자와 후위의 마지막 글자가 루트인지 보면 검산할 수 있다.',
    traceSteps: [
      { title: '트리 그리기', state: 'A(B(D, E(G, 없음)), C(없음, F))', note: '괄호 안은 (왼쪽, 오른쪽)' },
      { title: '전위', state: 'A → [B D E G] → [C F]', note: 'ABDEGCF' },
      { title: '중위', state: '[D B G E] → A → [C F]', note: 'DBGEACF' },
      { title: '후위', state: '[D G E B] → [F C] → A', note: 'DGEBFCA' },
    ],
    tags: ['이진 트리', '트리 순회', '최신기출경향'],
  },
  {
    ...common,
    id: 'sw-20',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: 'UML 패키지 다이어그램의 의존 관계',
    prompt: `UML 패키지 다이어그램에서 점선 화살표에 붙이는 스테레오타입을 ㉠~㉢ 순서로 쓰시오. (영문)

- ( ㉠ ): 다른 패키지의 공개 요소를 자기 이름공간에 공개(public)로 추가한다. 자신을 가져다 쓰는 제3의 패키지에서도 그 요소가 보인다.
- ( ㉡ ): 다른 패키지의 공개 요소를 비공개(private)로 추가한다. 자기 안에서만 쓰고 밖으로 다시 드러내지 않는다.
- ( ㉢ ): 다른 패키지의 내용을 자기 내용에 결합한다. 이름이 같은 요소는 하나로 합쳐 확장한다.`,
    answers: ['import, access, merge', 'import|임포트, access|액세스|엑세스, merge|머지'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['i_____, a_____, m____', '㉠과 ㉡은 가져온 요소의 가시성이 다르다. ㉢은 형상관리에서 두 브랜치를 합칠 때도 쓰는 말이다.'],
    explanation:
      '«import»와 «access»는 모두 다른 패키지의 요소를 이름만으로 쓰게 한다. «import»는 공개로 들여와 다시 전달되고, «access»는 비공개로 들여와 전달되지 않는다. «merge»는 두 패키지의 내용을 합쳐 같은 이름의 요소를 확장한다. 패키지 다이어그램은 패키지 사이의 의존 관계를 나타내는 구조 다이어그램이며, 화살표는 의존하는 쪽에서 대상 쪽으로 그린다.',
    tags: ['UML', '패키지 다이어그램', '최신기출경향'],
  },
  {
    ...common,
    id: 'sw-21',
    subcategory: 'design-pattern',
    type: 'short-answer',
    difficulty: 2,
    title: 'GoF 생성 패턴 구분',
    prompt: `다음 상황에 알맞은 GoF 생성 패턴을 ㉠~㉢ 순서로 쓰시오. (영문)

- ( ㉠ ): 문서 편집기의 상위 클래스는 문서를 여는 순서만 정하고, 어떤 문서 객체를 만들지는 하위 클래스가 메서드를 재정의하여 결정한다.
- ( ㉡ ): 선택 항목이 많은 주문 객체를 단계별로 조립한다. 같은 조립 절차로 서로 다른 표현의 결과를 만들 수 있다.
- ( ㉢ ): 화면 테마를 바꾸면 버튼, 메뉴, 창이 한 벌로 함께 바뀐다. 구체적인 클래스를 지정하지 않고 서로 관련된 객체들의 묶음을 만든다.`,
    answers: [
      'Factory Method, Builder, Abstract Factory',
      'factory method|팩토리 메서드|팩토리 메소드|팩터리 메서드|팩터리 메소드, builder|빌더, abstract factory|추상 팩토리|추상 팩터리|앱스트랙트 팩토리|앱스트랙트 팩터리',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['F______ M_____, B______, A_______ F______', '㉠은 상속으로 제품 하나의 생성을 맡기고, ㉢은 제품군 전체를 만든다. ㉡은 생성 과정과 표현을 분리한다.'],
    explanation:
      'Factory Method는 객체 생성을 하위 클래스의 메서드에 맡기고, Abstract Factory는 관련된 객체들의 묶음(제품군)을 만드는 인터페이스를 제공한다. Builder는 복잡한 객체의 생성 과정과 표현을 분리하여 단계별로 조립한다. 나머지 생성 패턴은 원본을 복제하는 Prototype과 인스턴스를 하나만 두는 Singleton이다.',
    tags: ['디자인 패턴', '생성 패턴', 'Factory Method', 'Builder', 'Abstract Factory', '최신기출경향'],
  },
  {
    ...common,
    id: 'sw-22',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: 'UI의 유형과 설계 원칙',
    prompt: `다음 설명에 알맞은 용어를 ㉠~㉣ 순서로 쓰시오. (㉠은 영문 약어, 나머지는 한글)

- ( ㉠ ): 키보드나 마우스 없이 터치, 음성, 몸짓처럼 사람의 자연스러운 동작으로 조작하는 사용자 인터페이스
- ( ㉡ ): 누구나 쉽게 이해하고 쓸 수 있어야 한다는 UI 설계 원칙
- ( ㉢ ): 사용자가 이루려는 목적을 정확하고 완벽하게 달성할 수 있어야 한다는 UI 설계 원칙
- ( ㉣ ): 누구나 쉽게 배우고 익힐 수 있어야 한다는 UI 설계 원칙`,
    answers: ['NUI, 직관성, 유효성, 학습성', 'NUI|Natural User Interface, 직관성|직관, 유효성|유효, 학습성|학습'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['N__, ㅈㄱㅅ, ㅇㅎㅅ, ㅎㅅㅅ', '유형은 CLI, GUI, NUI, OUI에서 고른다. 설계 원칙은 네 가지이고, 여기에 나오지 않은 나머지 하나는 유연성이다.'],
    explanation:
      'NUI(Natural User Interface)는 터치, 음성, 몸짓으로 조작한다. CLI는 명령어를 글자로 입력하고, GUI는 아이콘과 메뉴를 마우스로 고르며, OUI는 사물의 형태와 움직임 자체가 입력과 출력이 된다. UI 설계의 네 원칙은 직관성(쉽게 이해), 유효성(목적 달성), 학습성(쉽게 습득), 유연성(요구 수용과 오류 방지)이다.',
    tags: ['UI', '화면 설계', 'NUI'],
  },
  {
    ...common,
    id: 'sw-23',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: '인터페이스 데이터 형식과 연계 기술',
    prompt: `시스템 사이의 인터페이스를 구현할 때 쓰는 기술이다. ㉠~㉣에 알맞은 용어를 영문 약어로 차례로 쓰시오.

- ( ㉠ ): 중괄호 안에 "이름": 값의 쌍을 적는 가벼운 텍스트 데이터 형식. 자바스크립트의 객체 표기에서 나왔지만 언어에 독립적이다.
- ( ㉡ ): 사용자가 정의한 태그로 데이터의 의미와 구조를 나타내는 마크업 언어. 여는 태그와 닫는 태그가 짝을 이룬다.
- ( ㉢ ): 자원을 URI로 나타내고 GET, POST, PUT, DELETE 같은 HTTP 메서드로 조작하는 아키텍처 스타일
- ( ㉣ ): 응용 계층과 TCP 사이에서 인증서로 서버를 확인하고 전송 구간을 암호화하는 보안 프로토콜. HTTPS가 이 프로토콜을 사용한다.`,
    answers: [
      'JSON, XML, REST, TLS',
      'JSON|제이슨|JavaScript Object Notation, XML|eXtensible Markup Language, REST|RESTful|Representational State Transfer, TLS|SSL|SSL/TLS|Transport Layer Security',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['J___, X__, R___, T__', '㉠과 ㉡은 데이터를 표현하는 형식이고 ㉢은 자원을 다루는 방식이다. ㉣의 이전 이름은 SSL이다.'],
    explanation:
      'JSON은 이름과 값의 쌍으로 데이터를 나타내어 XML보다 짧고 읽기 쉽다. XML은 태그를 직접 정의할 수 있어 구조를 엄격하게 표현한다. REST는 자원의 위치는 URI로, 자원에 할 동작은 HTTP 메서드로 나타낸다. 인터페이스로 오가는 데이터는 TLS로 전송 구간을 암호화하며, 네트워크 계층에서 보호할 때는 IPSec을 쓴다.',
    tags: ['인터페이스 구현', 'JSON', 'XML', 'REST', 'TLS'],
  },
  {
    ...common,
    id: 'sw-24',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: 'DRM 구성 요소와 배포 문서',
    prompt: `소프트웨어를 패키징하고 배포할 때 쓰는 용어이다. ㉠~㉣에 알맞은 용어를 차례로 쓰시오.

- ( ㉠ ): 콘텐츠를 메타데이터와 함께 배포할 수 있는 단위로 묶고 암호화하는 도구
- ( ㉡ ): 키 관리, 라이선스 발급, 사용 내역에 따른 정산을 맡는 곳
- ( ㉢ ): 배포된 콘텐츠의 이용 권한을 사용자의 기기에서 통제하는 프로그램
- ( ㉣ ): 새 버전에서 추가한 기능, 고친 오류, 알려진 문제를 정리하여 사용자에게 알리는 문서`,
    answers: [
      '패키저, 클리어링 하우스, DRM 컨트롤러, 릴리스 노트',
      '패키저|Packager, 클리어링 하우스|클리어링하우스|Clearing House, DRM 컨트롤러|DRM 콘트롤러|DRM Controller, 릴리스 노트|릴리즈 노트|Release Note|Release Notes',
    ],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㅍㅋㅈ, ㅋㄹㅇㄹ ㅎㅇㅅ, DRM ㅋㅌㄹㄹ, ㄹㄹㅅ ㄴㅌ', '㉠은 묶는 도구, ㉡은 정산하는 기관, ㉢은 통제하는 프로그램이다. ㉣에는 버전, 날짜, 변경 내용, 사용자가 할 일을 적는다.'],
    explanation:
      'DRM은 디지털 저작물이 허가된 사용자와 범위에서만 쓰이도록 관리하는 기술이다. 콘텐츠 제공자가 만든 콘텐츠를 패키저가 암호화하여 묶고, 분배자가 유통하며, 클리어링 하우스가 라이선스와 정산을 맡고, 소비자의 기기에서는 DRM 컨트롤러가 이용 권한을 통제한다. 릴리스 노트에는 버전과 날짜, 개요, 변경 내용, 영향, 유의 사항을 적는다.',
    tags: ['DRM', '패키징', '릴리스 노트'],
  },
  {
    ...common,
    id: 'sw-25',
    subcategory: 'sw-design',
    type: 'short-answer',
    difficulty: 2,
    title: '요구공학의 개발 절차',
    prompt: `요구사항을 개발하는 네 단계의 활동을 진행 순서대로 설명하였다. 각 단계의 이름을 ㉠~㉣ 순서로 쓰시오.

- ( ㉠ ): 인터뷰, 설문, 브레인스토밍, 프로토타이핑으로 이해관계자가 원하는 것을 찾아 모은다.
- ( ㉡ ): 모은 내용의 충돌과 중복, 누락을 찾아 해결하고 개발 범위를 정한다.
- ( ㉢ ): 정리한 내용을 자연어나 정형 기법으로 작성하여 문서로 남긴다.
- ( ㉣ ): 작성한 문서가 정확하고 완전한지 동료 검토, 워크스루, 인스펙션으로 검사한다.`,
    answers: ['도출, 분석, 명세, 확인', '도출|추출|수집|elicitation, 분석|analysis, 명세|specification, 확인|검증|validation'],
    matchMode: 'keyword-all',
    ordered: true,
    hints: ['ㄷㅊ, ㅂㅅ, ㅁㅅ, ㅎㅇ', '찾아 모으고, 다듬고, 글로 쓰고, 맞는지 살펴보는 순서이다.'],
    explanation:
      '요구사항 개발은 도출, 분석, 명세, 확인의 순서로 진행한다. 도출에서 모은 요구는 분석에서 충돌을 해결하고, 명세에서 요구사항 명세서로 작성한 뒤, 확인에서 검토한다. 시스템이 해야 할 일은 기능 요구사항이고, 성능, 보안, 가용성 같은 품질과 제약은 비기능 요구사항이다.',
    tags: ['요구공학', '요구사항 분석', '요구사항 명세'],
  },
]
