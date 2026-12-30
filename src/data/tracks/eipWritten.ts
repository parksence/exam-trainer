import type { TrackContent } from './content.ts'

export const EIP_WRITTEN: TrackContent = {
  questions: [
    {
      id: 'wr-sw-01',
      track: 'eip-written',
      category: 'w-sw-dev',
      subcategory: 'w-test',
      type: 'multiple-choice',
      difficulty: 2,
      title: '경계값 분석의 테스트 데이터',
      prompt:
        '1 이상 100 이하의 정수만 입력받는 항목이 있다. 경계값 분석(Boundary Value Analysis)에 따라 고른 테스트 데이터로 가장 알맞은 것은?',
      choices: ['-50, 50, 150', '20, 40, 60, 80', '0, 1, 100, 101', '1, 50, 100'],
      choiceExplanations: [
        '무효, 유효, 무효 구간에서 대표값을 하나씩 뽑았으므로 동치 분할이다.',
        '모두 유효 구간의 안쪽 값이라 경계의 오류를 찾지 못한다.',
        '두 경계와 바로 바깥 값을 모두 넣어 부등호를 잘못 쓴 오류를 찾아낸다.',
        '경계 바로 바깥의 0과 101이 빠져 있어 범위 밖 입력을 확인하지 못한다.',
      ],
      answers: ['3'],
      matchMode: 'choice-index',
      hints: ['오류는 구간의 가운데보다 끝에서 많이 생긴다.', '범위의 끝값과 그 바로 바깥 값이 모두 있는지 살펴본다.'],
      explanation:
        '경계값 분석은 입력 구간의 경계와 그 주변 값을 고르는 블랙박스 테스트 기법이다. 유효 범위가 1~100이면 경계인 1과 100, 바로 바깥인 0과 101을 넣는다. 조건을 x > 1처럼 잘못 쓴 오류는 구간의 가운데 값으로는 드러나지 않는다.',
      tags: ['경계값 분석', '블랙박스 테스트', '동치 분할'],
      source: 'builtin',
    },
    {
      id: 'wr-db-01',
      track: 'eip-written',
      category: 'w-db',
      subcategory: 'w-sql',
      type: 'multiple-choice',
      difficulty: 2,
      title: '집계 함수와 NULL',
      prompt:
        '다음 BONUS 테이블에 SQL을 실행했을 때 세 열의 값을 순서대로 나열한 것은?\n\n| EMP_ID | AMOUNT |\n|---|---|\n| 1 | 100 |\n| 2 | NULL |\n| 3 | 200 |\n| 4 | NULL |\n| 5 | 300 |',
      code: { language: 'sql', content: 'SELECT COUNT(*), COUNT(AMOUNT), AVG(AMOUNT)\nFROM BONUS;' },
      choices: ['5, 5, 120', '5, 3, 200', '3, 3, 200', '5, 3, 120'],
      choiceExplanations: [
        'COUNT(AMOUNT)에 NULL인 행까지 넣어 세었다.',
        '행은 5개, NULL이 아닌 값은 3개이고 평균은 600을 3으로 나눈 200이다.',
        'COUNT(*)는 NULL과 관계없이 모든 행을 센다.',
        'AVG는 NULL인 행을 0으로 보지 않고 계산에서 아예 뺀다.',
      ],
      answers: ['2'],
      matchMode: 'choice-index',
      hints: ['별표를 넣은 COUNT와 열 이름을 넣은 COUNT는 세는 대상이 다르다.', '평균을 낼 때 나누는 수가 몇인지 먼저 정한다.'],
      explanation:
        'COUNT(*)는 행의 수를 세므로 5이다. 열을 지정한 집계 함수는 NULL을 빼고 계산하므로 COUNT(AMOUNT)는 3, AVG(AMOUNT)는 (100 + 200 + 300) / 3 = 200이다. NULL을 0으로 보고 평균을 내려면 AVG(COALESCE(AMOUNT, 0))처럼 바꿔야 한다.',
      tags: ['집계 함수', 'NULL', 'SELECT'],
      source: 'builtin',
    },
    {
      id: 'wr-prog-01',
      track: 'eip-written',
      category: 'w-prog',
      subcategory: 'w-lang',
      type: 'multiple-choice',
      difficulty: 3,
      title: '포인터와 증가 연산자',
      prompt: '다음 C 프로그램의 실행 결과로 옳은 것은?',
      code: {
        language: 'c',
        content: `#include <stdio.h>

int main(void) {
    int a[5] = {3, 1, 4, 1, 5};
    int *p = a + 1;
    int x = *p++;
    int y = ++*p;
    printf("%d %d %d\\n", x, y, a[2]);
    return 0;
}`,
      },
      choices: ['1 5 5', '1 5 4', '4 5 5', '1 1 4'],
      choiceExplanations: [
        'x에 1을 넣은 뒤 p가 a[2]로 옮겨 가고, ++*p가 a[2] 자체를 5로 바꾼다.',
        '++*p는 값을 읽기만 하는 것이 아니라 p가 가리키는 a[2]를 늘린다.',
        '*p++는 옮겨 가기 전의 위치인 a[1]의 값을 돌려준다.',
        '++*p를 주소를 한 칸 옮기는 *++p로 잘못 읽은 결과이다.',
      ],
      answers: ['1'],
      matchMode: 'choice-index',
      hints: ['후위 증가는 지금 값을 쓴 다음에 일어난다.', '++가 주소에 붙는지, 주소가 가리키는 값에 붙는지 구분한다.'],
      explanation:
        'p는 처음에 a[1]을 가리킨다. *p++는 *(p++)와 같아서 a[1]의 값 1을 x에 넣은 뒤 p를 a[2]로 옮긴다. ++*p는 ++(*p)와 같아서 a[2]를 4에서 5로 늘리고 그 값을 y에 넣는다. 배열 원소가 바뀌었으므로 a[2]도 5로 출력된다.',
      tags: ['포인터', '증가 연산자', '배열'],
      source: 'builtin',
    },
    {
      id: 'wr-sys-01',
      track: 'eip-written',
      category: 'w-sys-mgmt',
      subcategory: 'w-sec',
      type: 'multiple-choice',
      difficulty: 2,
      title: '전자서명에 쓰는 키',
      prompt:
        '송신자 A가 수신자 B에게 보내는 계약서에 공개키 암호 방식의 전자서명을 붙이려고 한다. 서명을 만들고 확인할 때 쓰는 키로 옳은 것은?',
      choices: [
        'B의 공개키로 만들고 B의 개인키로 확인한다',
        'A의 공개키로 만들고 A의 개인키로 확인한다',
        'B의 개인키로 만들고 B의 공개키로 확인한다',
        'A의 개인키로 만들고 A의 공개키로 확인한다',
      ],
      choiceExplanations: [
        'B만 내용을 볼 수 있게 하는 기밀성 목적의 암호화 방식이다.',
        '공개키는 누구나 가질 수 있어 A가 만들었다는 증거가 되지 않는다.',
        'A는 B의 개인키를 가질 수 없다.',
        'A만 가진 키로 만들었으므로 인증과 부인 방지가 되고, 누구나 확인할 수 있다.',
      ],
      answers: ['4'],
      matchMode: 'choice-index',
      hints: ['서명은 본인만 할 수 있어야 하고 확인은 누구나 할 수 있어야 한다.', '송신자만 가지고 있는 키가 무엇인지 생각한다.'],
      explanation:
        '전자서명은 송신자만 가진 개인키로 문서의 해시값에 서명하고, 수신자는 송신자의 공개키로 확인한다. 이 과정으로 인증, 무결성, 부인 방지를 얻는다. 반대로 기밀성을 위한 암호화는 수신자의 공개키로 암호화하고 수신자의 개인키로 복호화한다.',
      tags: ['전자서명', '비대칭키', '부인 방지'],
      source: 'builtin',
    },
  ],
  flashcards: [
    {
      id: 'wr-card-test-01',
      category: 'w-sw-dev',
      subcategory: 'w-test',
      front: '동치 분할과 경계값 분석은 테스트 데이터를 고르는 위치가 어떻게 다른가?',
      back: '동치 분할은 구간마다 대표값을 하나씩 고르고, 경계값 분석은 구간의 끝값과 그 바로 바깥 값을 고른다.',
      mnemonic: '분할은 가운데, 경계는 끝',
      tags: ['동치 분할', '경계값 분석', '블랙박스 테스트'],
    },
    {
      id: 'wr-card-sql-01',
      category: 'w-db',
      subcategory: 'w-sql',
      front: '집계 함수는 NULL을 어떻게 처리하는가?',
      back: 'COUNT(*)만 모든 행을 세고, 열을 지정한 COUNT, SUM, AVG, MAX, MIN은 NULL을 빼고 계산한다. 값이 모두 NULL이면 COUNT는 0, 나머지는 NULL이다.',
      tags: ['집계 함수', 'NULL'],
    },
    {
      id: 'wr-card-lang-01',
      category: 'w-prog',
      subcategory: 'w-lang',
      front: 'C에서 *p++와 ++*p는 각각 무엇을 바꾸는가?',
      back: '*p++는 지금 가리키는 값을 돌려준 뒤 포인터를 다음 칸으로 옮긴다. ++*p는 포인터를 그대로 두고 가리키는 값을 1 늘린다.',
      mnemonic: '++가 p 옆이면 주소, * 옆이면 값',
      tags: ['포인터', '증가 연산자'],
    },
    {
      id: 'wr-card-sec-01',
      category: 'w-sys-mgmt',
      subcategory: 'w-sec',
      front: '공개키 방식에서 기밀성과 전자서명은 각각 누구의 키로 시작하는가?',
      back: '기밀성은 수신자의 공개키로 암호화하고, 전자서명은 송신자의 개인키로 서명한다.',
      mnemonic: '숨길 때는 받는 사람, 증명할 때는 보내는 사람',
      tags: ['전자서명', '비대칭키'],
    },
  ],
  cheatsheets: [
    {
      id: 'wr-sheet-2027',
      category: 'w-sw-dev',
      title: '2027 필기 합격 기준',
      summary: '바뀐 과목 구성과 과락 기준, 과목별로 자주 헷갈리는 내용',
      sections: [
        {
          heading: '과목과 합격 기준',
          table: {
            headers: ['과목', '문항', '과락 기준'],
            rows: [
              ['소프트웨어 개발', '20', '7문항 이하'],
              ['데이터베이스 구축', '20', '7문항 이하'],
              ['프로그래밍 언어 활용', '20', '7문항 이하'],
              ['정보시스템 구축관리', '20', '7문항 이하'],
            ],
          },
          items: ['전체 80문항 중 48문항 이상을 맞히고, 과목마다 8문항 이상을 맞혀야 합격이다.'],
        },
        {
          heading: '헷갈리기 쉬운 짝',
          table: {
            headers: ['구분', '앞의 것', '뒤의 것'],
            rows: [
              ['동치 분할 / 경계값 분석', '구간의 대표값', '구간의 끝값과 바로 바깥 값'],
              ['COUNT(*) / COUNT(열)', '모든 행', 'NULL이 아닌 행'],
              ['*p++ / ++*p', '주소를 옮긴다', '값을 늘린다'],
              ['암호화 / 전자서명', '수신자의 공개키', '송신자의 개인키'],
            ],
          },
        },
      ],
      pitfalls: [
        '평균이 60점을 넘어도 한 과목이 40점 아래면 불합격이다.',
        'AVG는 NULL인 행을 0으로 치지 않고 나누는 수에서도 뺀다.',
      ],
    },
  ],
  mockSets: [],
}
