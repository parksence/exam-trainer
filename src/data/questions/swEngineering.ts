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
]
