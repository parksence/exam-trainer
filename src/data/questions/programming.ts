import type { Question } from '../../types/exam.ts'

const common = {
  category: 'programming',
  type: 'code-trace',
  matchMode: 'exact-multiline',
  source: 'builtin',
} as const

const PROMPT = '다음 코드의 실행 결과를 쓰시오.'

const blank = {
  ...common,
  type: 'code-blank',
  matchMode: 'keyword-all',
  ordered: true,
  difficulty: 2,
} as const

const BLANK_PROMPT = '실행 결과가 아래와 같도록 빈칸에 들어갈 코드를 쓰시오.'

const cQuestions: Question[] = [
  {
    ...common,
    id: 'prog-c-01',
    subcategory: 'c',
    difficulty: 3,
    title: '배열 포인터와 포인터 연산',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int main(void) {
    int arr[2][3] = {{3, 5, 7}, {2, 4, 9}};
    int (*p)[3] = arr;
    int *q = arr[1];

    printf("%d\n", *(*(p + 1) + 2));
    printf("%d\n", *(q + 1) + *q);
    printf("%d\n", (*p)[1] + *p[1]);
    return 0;
}`,
    },
    answers: ['9\n6\n7'],
    hints: ['int (*p)[3]은 배열 포인터', 'p에 1을 더하면 int 3개 묶음, 즉 한 행만큼 이동한다. []가 *보다 먼저 결합한다.'],
    explanation:
      'p는 int 3개짜리 배열을 가리키므로 p + 1은 두 번째 행을 가리킨다. *(*(p + 1) + 2)는 arr[1][2]인 9이다. q는 arr[1][0]의 주소이므로 *(q + 1) + *q는 4 + 2 = 6이다. (*p)[1]은 arr[0][1]인 5이고, *p[1]은 *(p[1])로 해석되어 arr[1][0]인 2이므로 합은 7이다.',
    traceSteps: [
      { line: 5, title: 'p 초기화', state: 'p → arr[0] 행 {3, 5, 7}' },
      { line: 6, title: 'q 초기화', state: 'q → arr[1][0] (값 2)' },
      { line: 8, title: '행 이동 후 열 이동', state: 'p + 1 → {2, 4, 9}, 두 칸 뒤 = 9', note: '9 출력' },
      { line: 9, title: '일반 포인터 연산', state: '*(q + 1) = 4, *q = 2', note: '4 + 2 = 6 출력' },
      { line: 10, title: '괄호 유무 비교', state: '(*p)[1] = 5, *p[1] = 2', note: '5 + 2 = 7 출력' },
    ],
    tags: ['포인터', '배열 포인터', '2차원 배열'],
  },
  {
    ...common,
    id: 'prog-c-02',
    subcategory: 'c',
    difficulty: 2,
    title: '구조체 포인터와 연결 리스트',
    prompt: PROMPT,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

struct node {
    int value;
    struct node *next;
};

int main(void) {
    struct node a = {10, NULL};
    struct node b = {20, NULL};
    struct node c = {30, NULL};
    struct node *p = &a;
    int sum = 0;

    a.next = &c;
    c.next = &b;
    p->next->value += 5;
    while (p != NULL) {
        sum = sum * 2 + p->value;
        p = p->next;
    }
    printf("%d %d\n", c.value, sum);
    return 0;
}`,
    },
    answers: ['35 130'],
    hints: ['노드의 연결 순서', '선언 순서가 아니라 next가 가리키는 순서로 방문한다. 먼저 연결 그림을 그린다.'],
    explanation:
      '연결 순서는 a → c → b이다. p->next는 c이므로 c.value가 35가 된다. 반복문에서 sum은 10, 10 * 2 + 35 = 55, 55 * 2 + 20 = 130으로 바뀐다.',
    traceSteps: [
      { line: 16, title: '연결 완성', state: 'a(10) → c(30) → b(20) → NULL' },
      { line: 17, title: 'p->next의 값 변경', state: 'p->next는 c, c.value = 35', vars: { 'c.value': '35' } },
      { line: 19, title: '1회전', state: 'a 방문, sum = 0 * 2 + 10 = 10', vars: { 'p->value': '10', sum: '10' } },
      { line: 19, title: '2회전', state: 'c 방문, sum = 10 * 2 + 35 = 55', vars: { 'p->value': '35', sum: '55' } },
      { line: 19, title: '3회전', state: 'b 방문, sum = 55 * 2 + 20 = 130', vars: { 'p->value': '20', sum: '130' } },
      { line: 22, title: '출력', state: 'c.value = 35, sum = 130' },
    ],
    tags: ['구조체', '포인터', '연결 리스트'],
  },
  {
    ...common,
    id: 'prog-c-03',
    subcategory: 'c',
    difficulty: 2,
    title: '분기가 있는 재귀함수',
    prompt: PROMPT,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int f(int n) {
    if (n <= 1)
        return 1;
    if (n % 2 == 0)
        return f(n / 2) + n;
    return f(n - 1) + f(n - 2);
}

int main(void) {
    printf("%d\n", f(7));
    return 0;
}`,
    },
    answers: ['21'],
    hints: ['재귀 호출과 종료 조건', '작은 값인 f(1), f(2), f(3)부터 표로 채우면 중복 계산을 피할 수 있다.'],
    explanation:
      '짝수면 f(n / 2) + n, 홀수면 f(n - 1) + f(n - 2)이다. f(1) = 1, f(2) = 3, f(3) = 4, f(4) = 7, f(5) = 11, f(6) = 10이므로 f(7) = 10 + 11 = 21이다.',
    traceSteps: [
      { line: 5, title: '종료 조건', state: 'f(1) = 1' },
      { line: 7, title: '짝수 분기', state: 'f(2) = f(1) + 2 = 3' },
      { line: 8, title: '홀수 분기', state: 'f(3) = f(2) + f(1) = 4' },
      { line: 7, title: '짝수 분기', state: 'f(4) = f(2) + 4 = 7' },
      { line: 8, title: '홀수 분기', state: 'f(5) = f(4) + f(3) = 11' },
      { line: 7, title: '짝수 분기', state: 'f(6) = f(3) + 6 = 10' },
      { line: 8, title: '최종 호출', state: 'f(7) = f(6) + f(5) = 21' },
    ],
    tags: ['재귀함수'],
  },
  {
    ...common,
    id: 'prog-c-04',
    subcategory: 'c',
    difficulty: 2,
    title: 'static 지역변수와 자동 지역변수',
    prompt: PROMPT,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int counter(int step) {
    static int total = 10;
    int local = 10;
    total += step;
    local += step;
    return total + local;
}

int main(void) {
    int i, result = 0;
    for (i = 1; i <= 3; i++)
        result += counter(i);
    printf("%d\n", result);
    return 0;
}`,
    },
    answers: ['76'],
    hints: ['static 변수는 한 번만 초기화', '호출마다 total은 이어지고 local은 10으로 돌아간다. 두 열로 나눠 적는다.'],
    explanation:
      'static 지역변수 total은 프로그램 시작 시 한 번만 10으로 초기화되고 함수가 끝나도 값이 남는다. local은 호출할 때마다 10으로 다시 만들어진다. 반환값은 차례로 22, 25, 29이고 합은 76이다.',
    traceSteps: [
      { line: 14, title: 'counter(1)', state: 'total = 11, local = 11, 반환 22, result = 22', vars: { total: '11', local: '11', result: '22' } },
      { line: 14, title: 'counter(2)', state: 'total = 13, local = 12, 반환 25, result = 47', vars: { total: '13', local: '12', result: '47' } },
      { line: 14, title: 'counter(3)', state: 'total = 16, local = 13, 반환 29, result = 76', vars: { total: '16', local: '13', result: '76' } },
      { line: 15, title: '출력', state: 'result = 76' },
    ],
    tags: ['static', '지역변수', '변수 수명'],
  },
  {
    ...common,
    id: 'prog-c-05',
    subcategory: 'c',
    difficulty: 2,
    title: '비트 연산과 시프트 우선순위',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int main(void) {
    unsigned int a = 12, b = 10;
    unsigned int r1 = a & b;
    unsigned int r2 = a ^ b;
    unsigned int r3 = (a | b) << 2;
    unsigned int r4 = a >> 2 & 1;

    printf("%u %u\n", r1, r2);
    printf("%u %u\n", r3, r4);
    return 0;
}`,
    },
    answers: ['8 6\n56 1'],
    hints: ['12는 1100, 10은 1010', '두 수를 4자리 이진수로 세로로 맞춰 쓴다. 시프트가 &보다 먼저 계산된다.'],
    explanation:
      '1100과 1010의 AND는 1000(8), XOR은 0110(6), OR은 1110(14)이다. 왼쪽으로 2비트 이동하면 4배가 되므로 14 << 2는 56이다. 시프트는 비트 AND보다 우선순위가 높아 a >> 2 & 1은 (12 >> 2) & 1 = 3 & 1 = 1이다.',
    traceSteps: [
      { line: 5, title: 'AND', state: '1100 & 1010 = 1000, r1 = 8' },
      { line: 6, title: 'XOR', state: '1100 ^ 1010 = 0110, r2 = 6' },
      { line: 7, title: 'OR 후 왼쪽 시프트', state: '1110(14) << 2 = 111000, r3 = 56' },
      { line: 8, title: '시프트 후 AND', state: '1100 >> 2 = 11(3), 3 & 1 = 1, r4 = 1' },
      { line: 10, title: '출력', state: '첫 줄 8 6, 둘째 줄 56 1' },
    ],
    tags: ['비트 연산', '시프트', '연산자 우선순위'],
  },
  {
    ...common,
    id: 'prog-c-06',
    subcategory: 'c',
    difficulty: 2,
    title: '문자열 포인터와 널 문자',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int main(void) {
    char s[] = "KOREA";
    char *p = s;
    int n = 0;

    s[3] = '\0';
    while (*p++)
        n++;
    printf("%s\n", s);
    printf("%s\n", s + 1);
    printf("%d %c\n", n, s[4]);
    return 0;
}`,
    },
    answers: ['KOR\nOR\n3 A'],
    hints: ['%s는 널 문자 앞까지만 출력', '널 문자를 넣어도 뒤쪽 배열 원소가 지워지지는 않는다.'],
    explanation:
      's[3]을 널 문자로 바꾸면 문자열은 KOR에서 끝난다. s + 1부터 출력하면 OR이다. while 문은 널 문자를 만날 때까지 세 번 돌아 n은 3이다. s[4]는 배열에 그대로 남아 있는 A이다.',
    traceSteps: [
      { line: 8, title: '널 문자 대입', state: "s = {K, O, R, \\0, A, \\0}" },
      { line: 9, title: '길이 세기', state: 'K, O, R에서 참, 널 문자에서 종료', note: 'n = 3' },
      { line: 11, title: '%s 출력', state: '처음부터 널 문자 앞까지 = KOR' },
      { line: 12, title: 's + 1 출력', state: '두 번째 문자부터 = OR' },
      { line: 13, title: '개별 원소 접근', state: 'n = 3, s[4] = A' },
    ],
    tags: ['문자열', '포인터', '널 문자'],
  },
  {
    ...common,
    id: 'prog-c-07',
    subcategory: 'c',
    difficulty: 3,
    title: '이중 포인터와 swap',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

void swap_value(int a, int b) {
    int t = a;
    a = b;
    b = t;
}

void swap_ptr(int **a, int **b) {
    int *t = *a;
    *a = *b;
    *b = t;
}

int main(void) {
    int x = 3, y = 7;
    int *p = &x, *q = &y;

    swap_value(x, y);
    printf("%d %d\n", x, y);
    swap_ptr(&p, &q);
    *p += 10;
    printf("%d %d\n", x, y);
    printf("%d %d\n", *p, *q);
    return 0;
}`,
    },
    answers: ['3 7\n3 17\n17 3'],
    hints: ['값에 의한 호출', 'swap_ptr은 x와 y의 값이 아니라 p와 q가 가리키는 대상을 바꾼다.'],
    explanation:
      'swap_value는 복사된 값만 바꾸므로 x와 y는 그대로 3과 7이다. swap_ptr은 p와 q에 저장된 주소를 맞바꿔 p는 y를, q는 x를 가리킨다. 이후 *p에 10을 더하면 y가 17이 된다.',
    traceSteps: [
      { line: 19, title: '값에 의한 호출', state: 'x = 3, y = 7', note: '복사본만 바뀐다', vars: { x: '3', y: '7' } },
      { line: 20, title: '첫 번째 출력', state: '3 7' },
      { line: 21, title: '포인터 교환', state: 'p → y (7), q → x (3)', vars: { '*p': '7', '*q': '3' } },
      { line: 22, title: '*p에 10 더하기', state: 'y = 17, x = 3', vars: { x: '3', y: '17' } },
      { line: 23, title: '두 번째 출력', state: '3 17' },
      { line: 24, title: '세 번째 출력', state: '*p = 17, *q = 3' },
    ],
    tags: ['이중 포인터', 'swap', '값에 의한 호출'],
  },
  {
    ...common,
    id: 'prog-c-08',
    subcategory: 'c',
    difficulty: 1,
    title: 'break가 빠진 switch',
    prompt: PROMPT,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int main(void) {
    int i, score = 0;

    for (i = 1; i <= 4; i++) {
        switch (i) {
            case 1:
                score += 1;
            case 2:
                score += 2;
                break;
            case 3:
                score += 3;
            default:
                score += 10;
        }
    }
    printf("%d\n", score);
    return 0;
}`,
    },
    answers: ['28'],
    hints: ['fall-through', 'break를 만날 때까지 다음 case의 문장도 계속 실행된다.'],
    explanation:
      'i가 1이면 case 1과 case 2를 이어서 실행해 3을 더하고, 2이면 2를 더한다. i가 3이면 case 3과 default를 실행해 13을 더하고, 4이면 default만 실행해 10을 더한다. 합은 3 + 2 + 13 + 10 = 28이다.',
    traceSteps: [
      { line: 7, title: 'i = 1', state: 'score = 0 + 1 + 2 = 3', note: 'case 1에서 case 2로 흘러간다' },
      { line: 7, title: 'i = 2', state: 'score = 3 + 2 = 5' },
      { line: 7, title: 'i = 3', state: 'score = 5 + 3 + 10 = 18', note: 'case 3에서 default로 흘러간다' },
      { line: 7, title: 'i = 4', state: 'score = 18 + 10 = 28' },
      { line: 19, title: '출력', state: 'score = 28' },
    ],
    tags: ['switch', 'fall-through', '반복문'],
  },
  {
    ...common,
    id: 'prog-c-09',
    subcategory: 'c',
    difficulty: 3,
    title: '동적 메모리 할당과 포인터 이동',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성, 메모리 할당은 성공한다고 가정)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int n = 4, sum = 0;
    int *p = malloc(n * sizeof(int));
    int *q = p;

    if (p == NULL)
        return 1;
    for (int i = 0; i < n; i++)
        *(p + i) = (i + 1) * 3;
    q += 2;
    *q = q[-1] + q[1];
    for (int i = 0; i < n; i += 2)
        sum += p[i];
    printf("%d %d\n", *q, sum);
    printf("%d\n", (int)(q - p));
    free(p);
    return 0;
}`,
    },
    answers: ['18 21\n2'],
    hints: ['q[-1]은 *(q - 1)과 같다', '할당한 4칸을 배열처럼 그리고 p와 q가 가리키는 칸을 따로 표시한다. 포인터끼리 빼면 바이트 수가 아니라 원소 개수가 나온다.'],
    explanation:
      'malloc으로 받은 4칸에 3, 6, 9, 12가 들어간다. q를 2칸 옮기면 p[2]를 가리키므로 q[-1]은 6, q[1]은 12이고 p[2]는 18로 바뀐다. sum은 p[0]과 p[2]의 합인 3 + 18 = 21이다. 같은 메모리 블록 안에서 q - p는 두 포인터 사이의 원소 개수인 2이다. 다 쓴 메모리는 free로 반납한다.',
    traceSteps: [
      { line: 12, title: '반복문으로 채우기 완료', state: 'p가 가리키는 칸 = {3, 6, 9, 12}', vars: { 'p[1]': '6', 'p[3]': '12' } },
      { line: 13, title: 'q 이동', state: 'q → p[2] (값 9)', vars: { '*q': '9' } },
      { line: 14, title: 'q가 가리키는 칸 변경', state: '*q = 6 + 12 = 18', note: 'p[2]도 같은 칸이므로 18이 된다', vars: { 'p[2]': '18' } },
      { line: 16, title: '합계 1회전', state: 'i = 0, sum = 0 + 3 = 3', vars: { i: '0', sum: '3' } },
      { line: 16, title: '합계 2회전', state: 'i = 2, sum = 3 + 18 = 21', vars: { i: '2', sum: '21' } },
      { line: 18, title: '포인터의 뺄셈', state: 'q - p = 2', note: '원소 개수로 계산한다' },
    ],
    tags: ['동적 메모리', 'malloc', '포인터'],
  },
  {
    ...common,
    id: 'prog-c-10',
    subcategory: 'c',
    difficulty: 2,
    title: '공용체와 구조체의 메모리 차이',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성, unsigned int는 4바이트)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

union data {
    unsigned int n;
    unsigned char b[4];
};

struct pair {
    unsigned int n;
    unsigned char b[4];
};

int main(void) {
    union data u;
    struct pair s = {7, {1, 2, 3, 4}};
    int i, sum = 0;

    u.n = 0x02020202;
    for (i = 0; i < 4; i++)
        sum += u.b[i];
    for (i = 0; i < 4; i++)
        u.b[i] = s.b[i] = 0;
    printf("%d %d\n", (int)sizeof(u), (int)sizeof(s));
    printf("%d %u %u\n", sum, u.n, s.n);
    return 0;
}`,
    },
    answers: ['4 8\n8 0 7'],
    hints: ['공용체의 멤버는 같은 메모리를 쓴다', '공용체의 크기는 가장 큰 멤버를 기준으로, 구조체의 크기는 멤버를 모두 더해 생각한다. 16진수 두 자리가 1바이트이다.'],
    explanation:
      '공용체는 모든 멤버가 같은 4바이트를 공유하므로 크기가 4이고, 구조체는 멤버마다 자리가 따로 있어 4 + 4 = 8이다. u.n에 0x02020202를 넣으면 네 바이트가 모두 2라서 u.b의 합은 8이다. u.b를 0으로 채우면 같은 메모리를 보는 u.n도 0이 되지만, 구조체에서는 s.b를 바꿔도 s.n은 7 그대로이다.',
    traceSteps: [
      { line: 18, title: 'u.n에 대입', state: 'u의 네 바이트 = {2, 2, 2, 2}', vars: { 'u.b[0]': '2', 'u.b[3]': '2' } },
      { line: 20, title: '바이트 합계 완료', state: 'sum = 2 + 2 + 2 + 2 = 8', vars: { sum: '8' } },
      { line: 22, title: 'b를 0으로 채우기 완료', state: 'u.n = 0, s.n = 7', note: 'u.b는 u.n과 겹치고 s.b는 s.n과 겹치지 않는다', vars: { 'u.n': '0', 's.n': '7' } },
      { line: 23, title: '크기 출력', state: 'sizeof(u) = 4, sizeof(s) = 8' },
      { line: 24, title: '값 출력', state: '8 0 7' },
    ],
    tags: ['공용체', '구조체', 'sizeof'],
  },
  {
    ...common,
    id: 'prog-c-11',
    subcategory: 'c',
    difficulty: 3,
    title: '함수 포인터 배열과 콜백',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int add(int a, int b) { return a + b; }
int sub(int a, int b) { return a - b; }
int mul(int a, int b) { return a * b; }

int apply(int (*op)(int, int), int x, int y) {
    return op(x, y) + 1;
}

int main(void) {
    int (*table[3])(int, int) = {add, sub, mul};
    int r = 4;

    for (int i = 0; i < 3; i++)
        r = table[i](r, i + 3);
    printf("%d\n", r);
    r = apply(table[1], r, 4);
    printf("%d\n", r);
    printf("%d\n", apply(mul, r, table[0](1, 1)));
    return 0;
}`,
    },
    answers: ['15\n12\n25'],
    hints: ['함수 이름은 함수의 주소', 'table[i]를 그 자리에 저장된 함수 이름으로 바꿔 쓰면 일반 함수 호출이 된다. apply는 마지막에 1을 더한다.'],
    explanation:
      'table은 함수 포인터 3개를 담은 배열이다. 반복문은 add(4, 3) = 7, sub(7, 4) = 3, mul(3, 5) = 15를 차례로 계산한다. apply(sub, 15, 4)는 11에 1을 더한 12이다. 마지막 줄은 table[0](1, 1)이 2이므로 mul(12, 2) + 1 = 25이다.',
    traceSteps: [
      { line: 16, title: '1회전 (i = 0)', state: 'r = add(4, 3) = 7', vars: { r: '7' } },
      { line: 16, title: '2회전 (i = 1)', state: 'r = sub(7, 4) = 3', vars: { r: '3' } },
      { line: 16, title: '3회전 (i = 2)', state: 'r = mul(3, 5) = 15', vars: { r: '15' } },
      { line: 18, title: '콜백 호출', state: 'r = sub(15, 4) + 1 = 12', vars: { r: '12' } },
      { line: 20, title: '중첩 호출', state: 'mul(12, add(1, 1)) + 1 = 25', note: '안쪽 table[0](1, 1)을 먼저 계산한다' },
    ],
    tags: ['함수 포인터', '콜백', '배열'],
  },
  {
    ...common,
    id: 'prog-c-12',
    subcategory: 'c',
    difficulty: 3,
    title: '이진 트리의 전위 순회와 후위 순회',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

struct node {
    char data;
    struct node *left;
    struct node *right;
};

int count = 0;

void preorder(struct node *t) {
    if (t == NULL) return;
    count++;
    printf("%c", t->data);
    preorder(t->left);
    preorder(t->right);
}

int postorder(struct node *t) {
    if (t == NULL) return 0;
    int l = postorder(t->left);
    int r = postorder(t->right);
    printf("%c", t->data);
    return (l > r ? l : r) + 1;
}

int main(void) {
    struct node e = {'E', NULL, NULL}, d = {'D', NULL, NULL};
    struct node c = {'C', &e, NULL}, b = {'B', NULL, &d};
    struct node a = {'A', &b, &c};

    preorder(&a);
    printf("\n");
    int h = postorder(&a);
    printf("\n%d %d\n", count, h);
    return 0;
}`,
    },
    answers: ['ABDCE\nDBECA\n5 3'],
    hints: ['printf가 재귀 호출보다 앞에 있으면 전위, 뒤에 있으면 후위', '먼저 트리를 그린다. B는 오른쪽 자식만, C는 왼쪽 자식만 있다. postorder의 반환값은 더 깊은 쪽에 1을 더한 값이다.'],
    explanation:
      'A의 왼쪽은 B, 오른쪽은 C이고 D는 B의 오른쪽, E는 C의 왼쪽 자식이다. 전위 순회는 자신을 먼저 출력하므로 A, B, D, C, E이고, 후위 순회는 자식을 모두 마친 뒤 출력하므로 D, B, E, C, A이다. count는 방문한 노드 수 5이다. postorder는 NULL에서 0을 돌려주고 올라올 때마다 1을 더하므로 h는 트리의 높이 3이다.',
    traceSteps: [
      { line: 13, title: '루트 방문', state: 'A 방문, count = 1', vars: { count: '1' } },
      { line: 13, title: '루트의 왼쪽 서브트리를 마친 시점', state: 'B, D 방문, count = 3', note: 'B의 왼쪽은 NULL이라 바로 돌아온다', vars: { count: '3' } },
      { line: 13, title: '루트의 오른쪽 서브트리를 마친 시점', state: 'C, E 방문, count = 5', vars: { count: '5' } },
      { line: 22, title: 'postorder(&b)의 두 재귀 호출이 끝난 시점', state: 'l = 0, r = 1', note: 'D를 출력한 뒤 B를 출력하고 2를 반환한다', vars: { l: '0', r: '1' } },
      { line: 22, title: 'postorder(&c)의 두 재귀 호출이 끝난 시점', state: 'l = 1, r = 0', note: 'E를 출력한 뒤 C를 출력하고 2를 반환한다', vars: { l: '1', r: '0' } },
      { line: 34, title: '반환값 저장', state: 'h = 2 + 1 = 3', vars: { h: '3' } },
    ],
    tags: ['이진 트리', '트리 순회', '재귀함수', '구조체', '포인터', '최신기출경향'],
  },
  {
    ...common,
    id: 'prog-c-13',
    subcategory: 'c',
    difficulty: 2,
    title: '포인터 배열과 소수점 출력',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int main(void) {
    int a = 7, b = 2, c = 10;
    int *p[3] = {&a, &b, &c};
    double avg;

    *p[1] += 2;
    avg = (*p[0] + b) / 3;
    printf("%.2f\n", avg);
    avg = (double)(*p[0] + *p[1]) / 3;
    printf("%.2f\n", avg);
    p[0] = p[2];
    *p[0] -= 5;
    printf("%d %d %.2f\n", a, c, (double)*p[2] / b);
    return 0;
}`,
    },
    answers: ['3.00\n3.67\n7 5 1.25'],
    hints: ['정수끼리 나눈 뒤에 double에 넣으면 이미 늦다', '*p[1]은 p[1]이 가리키는 변수이다. p[0] = p[2]는 값이 아니라 주소를 복사하므로 그 뒤의 *p[0]은 a가 아니다.'],
    explanation:
      '*p[1] += 2로 b가 4가 된다. 첫 나눗셈은 int끼리의 11 / 3 = 3이고, 이 값이 double로 바뀌어 3.00이 출력된다. 두 번째는 나누기 전에 double로 바꾸므로 3.666...이 반올림되어 3.67이다. p[0] = p[2] 뒤에는 p[0]도 c를 가리키므로 c만 5로 줄고 a는 7 그대로이다. 마지막 값은 5 / 4.0 = 1.25이다.',
    traceSteps: [
      { line: 8, title: '포인터로 값 변경', state: 'p[1]은 b를 가리킴, b = 2 + 2 = 4', vars: { b: '4' } },
      { line: 9, title: '첫 번째 나눗셈', state: 'avg = 11 / 3 = 3', note: '정수 나눗셈의 결과를 double에 저장한다', vars: { avg: '3' } },
      { line: 11, title: '형변환 뒤 나눗셈', state: 'avg = 11.0 / 3 = 3.666...', note: '%.2f가 셋째 자리에서 반올림하여 3.67을 출력한다' },
      { line: 14, title: '포인터를 바꾼 뒤 뺄셈', state: 'p[0]과 p[2]가 모두 c를 가리킴, c = 10 - 5 = 5, a = 7', vars: { a: '7', c: '5' } },
      { line: 15, title: '마지막 출력', state: '5.0 / 4 = 1.25' },
    ],
    tags: ['포인터 배열', '포인터', '형변환', 'printf', '최신기출경향'],
  },
  {
    ...blank,
    id: 'prog-c-14',
    subcategory: 'c',
    title: '구조체 포인터와 값 교환의 빈칸',
    prompt: `sell은 포인터로 받은 구조체의 재고를 줄이고, swap은 두 변수의 값을 맞바꾼다. ${BLANK_PROMPT}`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

struct item {
    int code;
    int stock;
};

void sell(struct item *p, int count) {
    p( ㉠ )stock -= count;
}

void swap(int *a, int *b) {
    int temp = ( ㉡ );
    *a = *b;
    *b = temp;
}

int main(void) {
    struct item x = {7, 30};

    sell(( ㉢ ), 4);
    swap(&x.code, &x.stock);
    printf("%d %d\n", x.code, x.stock);
    return 0;
}`,
    },
    expectedOutput: '26 7',
    answers: ['->, *a, &x', '->, *a|a[0]|*(a), &x|&(x)'],
    hints: ['화살표 연산자, 역참조 연산자, 주소 연산자', '㉠은 구조체 포인터로 멤버에 접근한다. ㉡은 *b를 덮어쓰기 전에 a가 가리키는 값을 보관한다. ㉢은 매개변수가 포인터이므로 구조체 자체가 아니라 그 주소를 넘긴다.'],
    explanation:
      'p는 구조체를 가리키는 포인터이므로 멤버에는 p->stock 또는 (*p).stock으로 접근한다. a는 주소이므로 값을 임시 변수에 담으려면 역참조한 *a를 쓴다. sell이 원본을 바꾸려면 주소 &x를 받아야 한다. 재고는 30 - 4 = 26이 되고, 교환한 뒤 code는 26, stock은 7이다.',
    traceSteps: [
      { line: 21, title: '주소를 넘겨 호출', state: 'p → x, count = 4' },
      { line: 9, title: '재고 감소', state: 'x.stock = 30 - 4 = 26' },
      { line: 13, title: '첫 값 보관', state: 'temp = x.code = 7' },
      { line: 15, title: '교환 완료', state: 'x.code = 26, x.stock = 7' },
      { line: 23, title: '출력', state: '26 7' },
    ],
    tags: ['포인터', '구조체', 'swap', '코드 빈칸'],
  },
  {
    ...blank,
    id: 'prog-c-15',
    subcategory: 'c',
    title: '동적 배열의 할당과 해제 빈칸',
    prompt: `정수 5개를 담을 메모리를 할당하여 모든 칸에 제곱수를 채우고, 다 쓴 메모리를 돌려준다. ${BLANK_PROMPT}`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int n = 5;
    int sum = 0;
    int *arr = (int *)( ㉠ )(n * ( ㉡ )(int));

    if (arr == NULL) {
        return 1;
    }
    for (int i = 0; ( ㉢ ); i++) {
        arr[i] = (i + 1) * (i + 1);
        sum += arr[i];
    }
    printf("%d %d\n", arr[n - 1], sum);
    ( ㉣ )(arr);
    return 0;
}`,
    },
    expectedOutput: '25 55',
    answers: [
      'malloc, sizeof, i < n, free',
      'malloc, sizeof, i < n|n > i|i != n|n != i|i <= n - 1|i < 5|i <= 4, free',
    ],
    hints: ['stdlib.h의 할당 함수와 해제 함수, 자료형의 크기를 구하는 연산자', '㉡은 자료형 하나의 바이트 수를 구해 칸 수와 곱한다. ㉢은 마지막 첨자가 n - 1이 되도록 반복을 멈추는 조건이다.'],
    explanation:
      'malloc은 필요한 바이트 수를 받아 메모리를 할당하고, sizeof(int)는 int 하나의 바이트 수를 구한다. 첨자는 0부터 n - 1까지이므로 조건은 i < n이다. i <= n으로 쓰면 할당한 범위를 벗어난다. 마지막 칸은 5 * 5 = 25이고 합은 1 + 4 + 9 + 16 + 25 = 55이다. 다 쓴 메모리는 free로 해제한다.',
    traceSteps: [
      { line: 7, title: '메모리 할당', state: 'arr → int 5칸, 값은 아직 정해지지 않음' },
      { line: 14, title: 'i = 0부터 2까지', state: 'arr = {1, 4, 9}, sum = 14' },
      { line: 14, title: 'i = 3과 4', state: 'arr[3] = 16, arr[4] = 25, sum = 55' },
      { line: 12, title: '반복 종료', state: 'i = 5, 5 < 5는 거짓' },
      { line: 17, title: '메모리 해제', state: '25 55를 출력한 뒤 arr을 해제' },
    ],
    tags: ['동적 메모리', 'malloc', 'sizeof', '반복문', '코드 빈칸'],
  },
  {
    ...blank,
    id: 'prog-c-16',
    subcategory: 'c',
    difficulty: 3,
    title: '재귀로 1인 비트 세기의 빈칸',
    prompt: `count_bits는 n을 2진수로 나타냈을 때 1인 비트의 수를, power는 base의 e제곱을 재귀로 구한다. ㉡과 ㉢에는 비트 연산자를 쓴다. ${BLANK_PROMPT}`,
    code: {
      language: 'c',
      content: String.raw`#include <stdio.h>

int count_bits(unsigned int n) {
    if (n == 0) {
        return ( ㉠ );
    }
    return (int)(n ( ㉡ ) 1u) + count_bits(n ( ㉢ ) 1);
}

int power(int base, int e) {
    if (e == 0) {
        return 1;
    }
    return base * power(base, ( ㉣ ));
}

int main(void) {
    printf("%d %d\n", count_bits(13), count_bits(255));
    printf("%d\n", power(3, 4));
    return 0;
}`,
    },
    expectedOutput: '3 8\n81',
    answers: ['0, &, >>, e - 1', '0, &, >>, e - 1|e + -1|-1 + e'],
    hints: ['비트 AND, 오른쪽 시프트', '㉡은 맨 오른쪽 비트만 남기고, ㉢은 그 비트를 버려 다음 비트를 맨 오른쪽으로 옮긴다. ㉠과 ㉣은 재귀가 끝나는 값과 문제의 크기를 줄이는 식이다.'],
    explanation:
      'n & 1은 맨 오른쪽 비트가 1이면 1, 아니면 0이다. n >> 1은 비트를 오른쪽으로 한 칸 밀어 다음 비트를 검사하게 한다. n이 0이면 남은 1이 없으므로 0을 돌려준다. 13은 2진수로 1101이라 3개, 255는 11111111이라 8개이다. power는 지수를 1씩 줄이며 base를 곱하므로 3을 네 번 곱한 81이 된다.',
    traceSteps: [
      { line: 7, title: 'count_bits(13)', state: '1101의 끝 비트 1, 다음 호출은 count_bits(6)' },
      { line: 7, title: 'count_bits(6), count_bits(3)', state: '110의 끝 비트 0, 11의 끝 비트 1' },
      { line: 7, title: 'count_bits(1)', state: '끝 비트 1, 다음 호출은 count_bits(0)' },
      { line: 5, title: '재귀 종료', state: 'count_bits(0) = 0, 합계 1 + 0 + 1 + 1 = 3' },
      { line: 14, title: 'power(3, 4)', state: '3 * 3 * 3 * 3 * power(3, 0) = 81' },
    ],
    tags: ['재귀함수', '비트 연산', '시프트', '코드 빈칸'],
  },
]

const javaQuestions: Question[] = [
  {
    ...common,
    id: 'prog-java-01',
    subcategory: 'java',
    difficulty: 3,
    title: '오버라이딩과 필드·static 메서드 숨김',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`class Parent {
    int x = 10;
    static String name() { return "P"; }
    int getX() { return x; }
}

class Child extends Parent {
    int x = 20;
    static String name() { return "C"; }
    int getX() { return x + 1; }
}

public class Main {
    public static void main(String[] args) {
        Parent obj = new Child();
        System.out.println(obj.x);
        System.out.println(obj.getX());
        System.out.println(obj.name());
        System.out.println(((Child) obj).x);
    }
}`,
    },
    answers: ['10\n21\nP\n20'],
    hints: ['동적 바인딩은 인스턴스 메서드에만 적용', '필드와 static 메서드는 변수의 선언 타입을, 인스턴스 메서드는 실제 객체의 타입을 따른다.'],
    explanation:
      '필드와 static 메서드는 오버라이딩되지 않고 숨겨지므로 선언 타입인 Parent 기준으로 obj.x는 10, obj.name()은 P이다. getX()는 인스턴스 메서드라서 실제 객체인 Child의 것이 실행되어 20 + 1 = 21이다. Child로 형 변환하면 Child의 x인 20에 접근한다.',
    traceSteps: [
      { line: 15, title: '객체 생성', state: '선언 타입 Parent, 실제 타입 Child, Parent.x = 10, Child.x = 20' },
      { line: 16, title: '필드 접근', state: '선언 타입 Parent의 x = 10' },
      { line: 17, title: '인스턴스 메서드', state: 'Child.getX() = 20 + 1 = 21', note: '동적 바인딩' },
      { line: 18, title: 'static 메서드', state: 'Parent.name() = P', note: '정적 바인딩' },
      { line: 19, title: '형 변환 후 필드 접근', state: 'Child의 x = 20' },
    ],
    tags: ['상속', '오버라이딩', '동적 바인딩', '필드 숨김'],
  },
  {
    ...common,
    id: 'prog-java-02',
    subcategory: 'java',
    difficulty: 3,
    title: '생성자 호출 순서와 this()',
    prompt: PROMPT,
    code: {
      language: 'java',
      content: String.raw`class Base {
    Base() {
        this(5);
        System.out.print("A");
    }
    Base(int n) {
        System.out.print("B" + n);
    }
}

class Derived extends Base {
    Derived() {
        this("X");
        System.out.print("C");
    }
    Derived(String s) {
        System.out.print("D" + s);
    }
}

public class Main {
    public static void main(String[] args) {
        new Derived();
        System.out.println();
    }
}`,
    },
    answers: ['B5ADXC'],
    hints: ['부모 생성자가 먼저', 'this()로 시작하는 생성자에는 super()가 자동으로 들어가지 않는다. 마지막에 호출된 생성자에서 super()가 실행된다.'],
    explanation:
      'Derived()는 this("X")로 Derived(String)을 부르고, 여기에는 super()가 자동으로 삽입된다. Base()는 this(5)로 Base(int)를 먼저 실행하므로 B5, A 순서로 출력된다. 이어서 Derived(String)의 DX, Derived()의 C가 출력된다.',
    traceSteps: [
      { line: 13, title: 'Derived() 진입', state: 'Derived(String) 호출', note: '아직 출력 없음' },
      { line: 16, title: '암묵적 super()', state: 'Base() 호출' },
      { line: 3, title: 'Base()의 this(5)', state: 'Base(int) 호출' },
      { line: 7, title: 'Base(int) 본문', state: '출력 누적: B5' },
      { line: 4, title: 'Base() 나머지', state: '출력 누적: B5A' },
      { line: 17, title: 'Derived(String) 본문', state: '출력 누적: B5ADX' },
      { line: 14, title: 'Derived() 나머지', state: '출력 누적: B5ADXC' },
    ],
    tags: ['생성자', 'this', 'super', '상속'],
  },
  {
    ...common,
    id: 'prog-java-03',
    subcategory: 'java',
    difficulty: 2,
    title: 'static 변수 공유',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`class Counter {
    static int total = 0;
    int id;

    Counter() {
        total++;
        id = total;
    }

    void add(int n) {
        total += n;
        id += n;
    }
}

public class Main {
    public static void main(String[] args) {
        Counter a = new Counter();
        Counter b = new Counter();
        a.add(3);
        Counter c = new Counter();
        b.add(c.id);
        System.out.println(a.id + " " + b.id + " " + c.id);
        System.out.println(Counter.total);
    }
}`,
    },
    answers: ['4 8 6\n12'],
    hints: ['클래스 변수는 하나', 'total 하나와 객체별 id를 따로 표로 만들어 추적한다.'],
    explanation:
      'total은 모든 객체가 공유하고 id는 객체마다 따로 있다. a와 b를 만들면 id는 1과 2, total은 2이다. a.add(3) 이후 total은 5, a.id는 4이다. c를 만들면 total과 c.id가 6이 되고, b.add(6)으로 total은 12, b.id는 8이 된다.',
    traceSteps: [
      { line: 18, title: 'a 생성', state: 'total = 1, a.id = 1', vars: { total: '1', 'a.id': '1' } },
      { line: 19, title: 'b 생성', state: 'total = 2, b.id = 2', vars: { total: '2', 'b.id': '2' } },
      { line: 20, title: 'a.add(3)', state: 'total = 5, a.id = 4', vars: { total: '5', 'a.id': '4' } },
      { line: 21, title: 'c 생성', state: 'total = 6, c.id = 6', vars: { total: '6', 'c.id': '6' } },
      { line: 22, title: 'b.add(c.id)', state: 'n = 6, total = 12, b.id = 8', vars: { total: '12', 'b.id': '8' } },
      { line: 23, title: '출력', state: '첫 줄 4 8 6, 둘째 줄 12' },
    ],
    tags: ['static', '클래스 변수', '인스턴스 변수'],
  },
  {
    ...common,
    id: 'prog-java-04',
    subcategory: 'java',
    difficulty: 3,
    title: 'try-catch-finally와 반환값',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`public class Main {
    static int calc(int a, int b) {
        int r = 1;
        try {
            r = a / b;
            System.out.println("T");
            return r;
        } catch (ArithmeticException e) {
            System.out.println("C");
            r = -1;
            return r;
        } finally {
            r = 100;
            System.out.println("F");
        }
    }

    public static void main(String[] args) {
        System.out.println(calc(8, 2));
        System.out.println(calc(8, 0));
    }
}`,
    },
    answers: ['T\nF\n4\nC\nF\n-1'],
    hints: ['finally는 항상 실행', 'return할 기본형 값은 finally가 실행되기 전에 이미 정해진다.'],
    explanation:
      'return r을 만나면 반환값을 먼저 확정한 뒤 finally를 실행한다. 따라서 finally에서 r을 100으로 바꿔도 반환값에는 영향이 없다. calc(8, 2)는 T, F를 출력하고 4를 반환한다. calc(8, 0)은 나눗셈에서 예외가 발생해 T를 건너뛰고 C, F를 출력한 뒤 -1을 반환한다.',
    traceSteps: [
      { line: 5, title: 'calc(8, 2)의 나눗셈', state: 'r = 4' },
      { line: 6, title: '정상 흐름', state: 'T 출력, 반환값 4 확정' },
      { line: 14, title: 'finally', state: 'F 출력, r = 100', note: '확정된 반환값 4는 그대로' },
      { line: 19, title: '첫 번째 결과', state: '4 출력' },
      { line: 5, title: 'calc(8, 0)의 나눗셈', state: 'ArithmeticException 발생', note: 'T는 출력되지 않는다' },
      { line: 9, title: 'catch', state: 'C 출력, 반환값 -1 확정' },
      { line: 14, title: 'finally', state: 'F 출력' },
      { line: 20, title: '두 번째 결과', state: '-1 출력' },
    ],
    tags: ['예외처리', 'finally', 'return'],
  },
  {
    ...common,
    id: 'prog-java-05',
    subcategory: 'java',
    difficulty: 2,
    title: '문자열 비교와 연결',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`public class Main {
    public static void main(String[] args) {
        String a = "java";
        String b = "java";
        String c = new String("java");

        System.out.println(a == b);
        System.out.println(a == c);
        System.out.println(a.equals(c));
        System.out.println(a == c.intern());
        System.out.println(1 + 2 + a + 1 + 2);
    }
}`,
    },
    answers: ['true\nfalse\ntrue\ntrue\n3java12'],
    hints: ['문자열 상수 풀', '==는 참조를, equals()는 내용을 비교한다. + 연산은 왼쪽부터 계산한다.'],
    explanation:
      '같은 문자열 리터럴은 상수 풀의 객체 하나를 공유하므로 a == b는 true이다. new로 만든 c는 별도 객체라서 a == c는 false이고, 내용은 같아서 equals는 true이다. intern()은 상수 풀의 객체를 돌려주므로 true이다. 마지막 줄은 1 + 2가 먼저 3이 되고, 문자열을 만난 뒤에는 계속 문자열로 이어 붙인다.',
    traceSteps: [
      { line: 4, title: '리터럴 공유', state: 'a와 b → 상수 풀의 "java"' },
      { line: 5, title: 'new로 생성', state: 'c → 힙의 새 객체 "java"' },
      { line: 7, title: 'a == b', state: '같은 객체이므로 true' },
      { line: 8, title: 'a == c', state: '다른 객체이므로 false' },
      { line: 9, title: 'a.equals(c)', state: '내용이 같으므로 true' },
      { line: 10, title: 'a == c.intern()', state: '상수 풀의 객체이므로 true' },
      { line: 11, title: '왼쪽부터 덧셈', state: '3 → 3java → 3java1 → 3java12' },
    ],
    tags: ['String', 'equals', '상수 풀'],
  },
  {
    ...common,
    id: 'prog-java-06',
    subcategory: 'java',
    difficulty: 3,
    title: '인터페이스 default 메서드와 추상클래스',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`interface Shape {
    int area();
    default String info() { return "S" + area(); }
}

abstract class Base implements Shape {
    int w;
    Base(int w) { this.w = w; }
    public String info() { return "B" + area(); }
}

class Square extends Base {
    Square(int w) { super(w); }
    public int area() { return w * w; }
}

class Rect extends Base {
    int h;
    Rect(int w, int h) { super(w); this.h = h; }
    public int area() { return w * h; }
    public String info() { return "R" + super.info(); }
}

public class Main {
    public static void main(String[] args) {
        Shape[] list = { new Square(3), new Rect(2, 5), () -> 7 };
        for (Shape s : list)
            System.out.println(s.info());
    }
}`,
    },
    answers: ['B9\nRB10\nS7'],
    hints: ['가장 가까운 재정의를 찾기', '실제 객체의 클래스부터 부모 방향으로 올라가며 info()를 찾는다. 람다는 area()만 구현한다.'],
    explanation:
      'Square에는 info()가 없으므로 부모인 Base의 것이 실행되어 B9이다. Rect는 info()를 재정의하고 그 안에서 super.info()를 부르므로 R 뒤에 B10이 붙는다. 이때 area()는 실제 객체인 Rect의 것이다. 람다식 객체는 추상 메서드 area()만 구현하므로 인터페이스의 default info()가 실행되어 S7이다.',
    traceSteps: [
      { line: 26, title: '배열 생성', state: 'Square(w = 3), Rect(w = 2, h = 5), 람다(area = 7)' },
      { line: 9, title: 'Square의 info()', state: 'Base.info(), area = 3 * 3', note: 'B9 출력' },
      { line: 21, title: 'Rect의 info()', state: '"R" + Base.info(), area = 2 * 5', note: 'RB10 출력' },
      { line: 3, title: '람다의 info()', state: 'Shape의 default 메서드, area = 7', note: 'S7 출력' },
    ],
    tags: ['인터페이스', '추상클래스', 'default 메서드', '람다'],
  },
  {
    ...common,
    id: 'prog-java-07',
    subcategory: 'java',
    difficulty: 2,
    title: '배열 참조 전달과 재귀 합계',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`public class Main {
    static void change(int[] arr, int n) {
        arr[0] += n;
        arr = new int[]{100, 200, 300};
        arr[1] = n;
        n = 0;
    }

    static int sum(int[] arr, int i) {
        if (i == arr.length) return 0;
        return arr[i] + sum(arr, i + 1);
    }

    public static void main(String[] args) {
        int[] data = {1, 2, 3};
        int n = 5;
        change(data, n);
        System.out.println(data[0] + " " + data[1] + " " + n);
        System.out.println(sum(data, 0));
    }
}`,
    },
    answers: ['6 2 5\n11'],
    hints: ['참조값의 복사', '매개변수 arr에 새 배열을 대입한 뒤의 변경은 원래 배열에 닿지 않는다.'],
    explanation:
      'arr[0] += n은 원래 배열을 직접 바꾸므로 data[0]은 6이다. 그다음 arr이 새 배열을 가리키게 되므로 이후의 변경은 data와 무관하다. 기본형 n도 복사본이라 5로 남는다. sum은 6 + 2 + 3 = 11이다.',
    traceSteps: [
      { line: 3, title: '원본 배열 변경', state: 'data = {6, 2, 3}' },
      { line: 4, title: '매개변수에 새 배열 대입', state: 'arr → {100, 200, 300}, data는 그대로' },
      { line: 5, title: '새 배열 변경', state: 'arr = {100, 5, 300}, data = {6, 2, 3}' },
      { line: 18, title: '첫 번째 출력', state: '6 2 5' },
      { line: 11, title: '재귀 합계', state: '6 + (2 + (3 + 0)) = 11' },
      { line: 19, title: '두 번째 출력', state: '11' },
    ],
    tags: ['배열', '참조 전달', '재귀함수'],
  },
  {
    ...common,
    id: 'prog-java-08',
    subcategory: 'java',
    difficulty: 2,
    title: '증감연산자와 단락평가',
    prompt: PROMPT,
    code: {
      language: 'java',
      content: String.raw`public class Main {
    public static void main(String[] args) {
        int a = 3, b = 5, c = 0;

        if (a++ > 3 && b++ > 0) c = 10;
        if (a > 3 || ++b > 0) c += 1;
        if (a++ > 3 & b++ > 10) c += 100;
        int d = a++ + ++b;

        System.out.println(a + " " + b + " " + c + " " + d);
    }
}`,
    },
    answers: ['6 7 1 12'],
    hints: ['&&와 ||는 결과가 정해지면 멈춤', '&는 단락평가를 하지 않으므로 오른쪽 증감도 반드시 실행된다.'],
    explanation:
      '첫 조건은 3 > 3이 거짓이라 b++를 건너뛰고 a만 4가 된다. 둘째 조건은 4 > 3이 참이라 ++b를 건너뛰고 c가 1이 된다. 셋째 조건의 &는 양쪽을 모두 계산하므로 a는 5, b는 6이 되지만 5 > 10이 거짓이라 c는 그대로이다. d는 5 + 7 = 12이고 a는 6, b는 7이 된다.',
    traceSteps: [
      { line: 5, title: '첫 번째 if', state: 'a = 4, b = 5, c = 0', note: '3 > 3이 거짓이라 b++는 실행되지 않는다', vars: { a: '4', b: '5', c: '0' } },
      { line: 6, title: '두 번째 if', state: 'a = 4, b = 5, c = 1', note: '4 > 3이 참이라 ++b는 실행되지 않는다', vars: { a: '4', b: '5', c: '1' } },
      { line: 7, title: '세 번째 if', state: 'a = 5, b = 6, c = 1', note: '&는 양쪽을 모두 계산하고, 참 & 거짓은 거짓이다', vars: { a: '5', b: '6', c: '1' } },
      { line: 8, title: 'a++ + ++b', state: 'd = 5 + 7 = 12, a = 6, b = 7', vars: { a: '6', b: '7', d: '12' } },
      { line: 10, title: '출력', state: '6 7 1 12' },
    ],
    tags: ['증감연산자', '단락평가', '논리연산자'],
  },
  {
    ...common,
    id: 'prog-java-09',
    subcategory: 'java',
    difficulty: 3,
    title: '제네릭 클래스와 HashMap 집계',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Box<T> {
    private final List<T> items = new ArrayList<>();
    void put(T item) { items.add(item); }
    T last() { return items.get(items.size() - 1); }
    int size() { return items.size(); }
}

public class Main {
    public static void main(String[] args) {
        String[] words = {"db", "os", "db", "net", "os", "db"};
        Map<String, Integer> count = new HashMap<>();
        Box<String> box = new Box<>();

        for (String w : words) {
            int c = count.getOrDefault(w, 0) + 1;
            count.put(w, c);
            if (c == 2) box.put(w);
        }
        count.remove("net");
        System.out.println(count.get("db") + " " + count.size());
        System.out.println(box.last() + " " + box.size());
        System.out.println(count.get("net"));
    }
}`,
    },
    answers: ['3 2\nos 2\nnull'],
    hints: ['getOrDefault는 키가 없을 때 두 번째 인자를 돌려준다', '단어마다 count의 값을 적고, 값이 2가 되는 순간의 단어만 box에 넣는다. 없는 키를 get하면 예외가 아니라 null이다.'],
    explanation:
      '단어별 개수는 db 3, os 2, net 1이다. 개수가 2가 되는 순간에만 box에 넣으므로 db, os 순서로 들어가 last()는 os, size()는 2이다. net을 지우면 count에는 db와 os만 남아 크기는 2이고, 지운 키를 get하면 null이 출력된다.',
    traceSteps: [
      { line: 22, title: '1번째 단어까지 처리', state: 'count = {db: 1}, box.size() = 0', vars: { c: '1', 'box.size()': '0' } },
      { line: 22, title: '3번째 단어까지 처리', state: 'count = {db: 2, os: 1}, box = [db]', vars: { c: '2', 'box.size()': '1' } },
      { line: 22, title: '5번째 단어까지 처리', state: 'count = {db: 2, os: 2, net: 1}, box = [db, os]', vars: { c: '2', 'box.size()': '2' } },
      { line: 22, title: '6번째 단어까지 처리', state: 'count = {db: 3, os: 2, net: 1}, box = [db, os]', note: 'c가 3이라 box에는 넣지 않는다', vars: { c: '3', 'box.size()': '2' } },
      { line: 24, title: 'net 삭제', state: 'count = {db: 3, os: 2}', vars: { 'count.size()': '2' } },
      { line: 27, title: '없는 키 조회', state: 'count.get("net") = null' },
    ],
    tags: ['제네릭', '컬렉션', 'HashMap', 'ArrayList'],
  },
  {
    ...common,
    id: 'prog-java-10',
    subcategory: 'java',
    difficulty: 2,
    title: 'Deque로 만든 스택과 큐',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`import java.util.ArrayDeque;
import java.util.Deque;

public class Main {
    public static void main(String[] args) {
        Deque<Integer> stack = new ArrayDeque<>();
        Deque<Integer> queue = new ArrayDeque<>();
        int[] data = {4, 7, 2, 9};

        for (int n : data) {
            stack.push(n);
            queue.offer(n);
        }
        int r = stack.pop() * 10 + queue.poll();
        stack.push(queue.poll());
        queue.offer(stack.pop() + 1);
        System.out.println(r);
        System.out.println(stack.peek() + " " + queue.size());
        System.out.println(queue);
    }
}`,
    },
    answers: ['94\n2 3\n[2, 9, 8]'],
    hints: ['스택은 LIFO, 큐는 FIFO', 'push와 pop은 맨 앞에서, offer는 맨 뒤에서, poll은 맨 앞에서 일어난다. peek은 꺼내지 않고 보기만 한다.'],
    explanation:
      '스택의 맨 위는 마지막에 넣은 9, 큐의 맨 앞은 처음 넣은 4이므로 r은 9 * 10 + 4 = 94이다. 큐에서 7을 꺼내 스택에 넣었다가 다시 꺼내 1을 더한 8을 큐의 뒤에 넣는다. 스택에는 위에서부터 2, 7, 4가 남고, 큐는 2, 9, 8이 되어 크기는 3이다.',
    traceSteps: [
      { line: 12, title: '데이터 넣기 완료', state: 'stack(위부터) = [9, 2, 7, 4], queue(앞부터) = [4, 7, 2, 9]', vars: { 'stack의 맨 위': '9', 'queue의 맨 앞': '4' } },
      { line: 14, title: '하나씩 꺼내 계산', state: 'r = 9 * 10 + 4 = 94, stack = [2, 7, 4], queue = [7, 2, 9]', vars: { r: '94' } },
      { line: 15, title: '큐에서 스택으로 이동', state: 'stack = [7, 2, 7, 4], queue = [2, 9]', vars: { 'stack의 맨 위': '7', 'queue의 맨 앞': '2' } },
      { line: 16, title: '스택에서 큐로 이동', state: 'stack = [2, 7, 4], queue = [2, 9, 8]', vars: { 'stack의 맨 위': '2', 'queue의 맨 뒤': '8' } },
      { line: 18, title: '두 번째 출력', state: '맨 위 2, 큐의 크기 3', note: 'peek은 값을 꺼내지 않는다' },
    ],
    tags: ['스택', '큐', 'Deque', '컬렉션'],
  },
  {
    ...common,
    id: 'prog-java-11',
    subcategory: 'java',
    difficulty: 3,
    title: '스레드의 join과 스트림',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`import java.util.Arrays;
import java.util.List;

class Worker implements Runnable {
    static int total = 0;
    private final int n;
    Worker(int n) { this.n = n; }
    public void run() {
        for (int i = 1; i <= n; i++) total += i;
        System.out.println("W" + n + " " + total);
    }
}

public class Main {
    public static void main(String[] args) throws InterruptedException {
        List<Integer> list = Arrays.asList(3, 4, 2);
        for (int n : list) {
            Thread t = new Thread(new Worker(n));
            t.start();
            t.join();
        }
        int even = list.stream()
            .filter(x -> x % 2 == 0)
            .map(x -> x * x)
            .reduce(1, (a, b) -> a + b);
        System.out.println(even + " " + Worker.total);
    }
}`,
    },
    answers: ['W3 6\nW4 16\nW2 19\n21 19'],
    hints: ['join은 스레드가 끝날 때까지 기다린다', 'start 바로 뒤에 join이 있어 스레드는 한 번에 하나씩 실행된다. reduce의 첫 인자 1은 누적의 시작값이다.'],
    explanation:
      '반복할 때마다 start한 스레드를 join으로 기다리므로 실행 순서가 3, 4, 2로 정해진다. static 변수 total은 모든 Worker가 공유하여 6, 6 + 10 = 16, 16 + 3 = 19로 쌓인다. 스트림은 짝수 4와 2를 제곱한 16과 4를 시작값 1에 더해 21을 만든다.',
    traceSteps: [
      { line: 9, title: '첫 번째 스레드의 반복 완료', state: 'n = 3, total = 0 + 1 + 2 + 3 = 6', note: 'W3 6 출력', vars: { total: '6' } },
      { line: 9, title: '두 번째 스레드의 반복 완료', state: 'n = 4, total = 6 + 10 = 16', note: 'W4 16 출력', vars: { total: '16' } },
      { line: 9, title: '세 번째 스레드의 반복 완료', state: 'n = 2, total = 16 + 3 = 19', note: 'W2 19 출력', vars: { total: '19' } },
      { line: 23, title: '짝수만 남기기', state: '4, 2' },
      { line: 25, title: '제곱하여 누적', state: '1 + 16 + 4 = 21', note: '시작값 1을 빠뜨리지 않는다', vars: { even: '21' } },
      { line: 26, title: '출력', state: '21 19' },
    ],
    tags: ['스레드', 'join()', '람다', '스트림'],
  },
  {
    ...common,
    id: 'prog-java-12',
    subcategory: 'java',
    difficulty: 3,
    title: '2차원 배열의 clone과 참조 공유',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[][] a = {{1, 2}, {3, 4}};
        int[][] b = a;
        int[][] c = a.clone();
        int[][] d = new int[a.length][];
        for (int i = 0; i < a.length; i++)
            d[i] = a[i].clone();

        b[0][0] = 10;
        c[1][1] = 40;
        c[0] = new int[]{7, 8};
        d[1][0] = 30;
        System.out.println(Arrays.toString(a[0]) + Arrays.toString(a[1]));
        System.out.println(Arrays.toString(c[0]) + c[1][0]);
        System.out.println(d[0][0] + d[1][0] + d[1][1]);
        System.out.println((a == b) + " " + (a[1] == c[1]));
    }
}`,
    },
    answers: ['[10, 2][3, 40]\n[7, 8]3\n35\ntrue true'],
    hints: ['2차원 배열의 clone은 바깥 배열만 복사한다', 'a, b, c가 가리키는 행을 화살표로 그린다. c[0]에 새 배열을 넣는 것은 행의 값을 바꾸는 것이 아니라 화살표를 옮기는 것이다.'],
    explanation:
      'b는 a와 같은 배열이다. c는 바깥 배열만 새로 만들고 행은 a와 함께 쓰므로 c[1][1] = 40이 a에도 보인다. 반면 c[0] = new int[]{7, 8}은 c의 0번 칸만 새 행으로 바꾸므로 a[0]은 그대로 [10, 2]이다. d는 행마다 clone했으므로 완전히 분리되어 1 + 30 + 4 = 35이다. a[1]과 c[1]은 같은 행을 가리켜 비교 결과가 true이다.',
    traceSteps: [
      { line: 10, title: '복사 완료', state: 'b는 a와 같은 배열, c는 행만 공유, d는 행까지 새로 만듦' },
      { line: 12, title: 'b를 통한 변경', state: 'a[0][0] = 10, d[0][0] = 1', note: 'a, b, c의 0번 행은 아직 같은 배열이다', vars: { 'a[0][0]': '10', 'd[0][0]': '1' } },
      { line: 13, title: 'c를 통한 변경', state: 'a[1][1] = 40, d[1][1] = 4', vars: { 'a[1][1]': '40', 'd[1][1]': '4' } },
      { line: 14, title: 'c의 행 교체', state: 'c[0] = [7, 8], a[0] = [10, 2]', vars: { 'c[0]': '[7, 8]', 'a[0]': '[10, 2]' } },
      { line: 15, title: 'd를 통한 변경', state: 'd[1][0] = 30, a[1][0] = 3', vars: { 'd[1][0]': '30', 'a[1][0]': '3' } },
      { line: 18, title: '세 번째 출력', state: '1 + 30 + 4 = 35' },
    ],
    tags: ['얕은 복사', 'clone()', '2차원 배열', '참조 전달', '최신기출경향'],
  },
  {
    ...common,
    id: 'prog-java-13',
    subcategory: 'java',
    difficulty: 2,
    title: 'enum의 생성자, values()와 switch',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'java',
      content: String.raw`public class Main {
    enum Level {
        LOW(1), MID(3), HIGH(5);

        private final int weight;

        Level(int weight) {
            this.weight = weight;
        }

        int score(int n) {
            return weight * n + ordinal();
        }
    }

    public static void main(String[] args) {
        int sum = 0;
        for (Level lv : Level.values()) {
            sum += lv.score(2);
        }
        System.out.println(sum);

        Level now = Level.valueOf("MID");
        switch (now) {
            case LOW: sum += 1; break;
            case MID: sum *= 2; break;
            default: sum = 0;
        }
        System.out.println(now + " " + now.compareTo(Level.HIGH) + " " + sum);
    }
}`,
    },
    answers: ['21\nMID -1 42'],
    hints: ['ordinal()은 선언한 순서이며 0부터 시작한다', 'values()는 상수를 선언한 순서대로 담은 배열이다. compareTo는 두 상수의 ordinal을 뺀 값을 돌려준다.'],
    explanation:
      '상수마다 생성자가 한 번씩 실행되어 weight가 1, 3, 5로 정해진다. score(2)는 LOW 2 + 0 = 2, MID 6 + 1 = 7, HIGH 10 + 2 = 12이므로 합은 21이다. now는 MID이므로 switch에서 sum이 42가 된다. enum을 출력하면 상수 이름이 나오고, compareTo(HIGH)는 1 - 2 = -1이다.',
    traceSteps: [
      { line: 19, title: '1회전 (LOW)', state: 'sum = 0 + (1 * 2 + 0) = 2', vars: { sum: '2' } },
      { line: 19, title: '2회전 (MID)', state: 'sum = 2 + (3 * 2 + 1) = 9', vars: { sum: '9' } },
      { line: 19, title: '3회전 (HIGH)', state: 'sum = 9 + (5 * 2 + 2) = 21', vars: { sum: '21' } },
      { line: 26, title: 'switch 실행', state: 'sum = 21 * 2 = 42', note: 'break가 있어 default로 내려가지 않는다', vars: { sum: '42' } },
      { line: 29, title: '마지막 출력', state: 'MID, 1 - 2 = -1, 42' },
    ],
    tags: ['enum', '생성자', 'switch', '최신기출경향'],
  },
  {
    ...blank,
    id: 'prog-java-14',
    subcategory: 'java',
    title: '상속과 인터페이스 구현의 빈칸',
    prompt: `Manager는 추상 클래스 Staff를 상속하고 인터페이스 Payable을 구현한다. Manager의 생성자는 부모 생성자를 호출한다. ${BLANK_PROMPT}`,
    code: {
      language: 'java',
      content: String.raw`interface Payable {
    int pay();
}

abstract class Staff {
    protected String name;

    Staff(String name) {
        this.name = name;
    }
}

class Manager ( ㉠ ) Staff ( ㉡ ) Payable {
    private int base;

    Manager(String name, int base) {
        ( ㉢ )(name);
        this.base = base;
    }

    public int pay() {
        return base + 50;
    }
}

public class Main {
    public static void main(String[] args) {
        Manager m = new Manager("Kim", 300);
        Payable p = m;
        System.out.println(m.name + " " + p.pay());
    }
}`,
    },
    expectedOutput: 'Kim 350',
    answers: ['extends, implements, super'],
    hints: ['클래스 상속, 인터페이스 구현, 부모 생성자 호출에 쓰는 예약어', '클래스는 하나만 상속할 수 있고 인터페이스는 여러 개를 구현할 수 있다. 부모 생성자 호출은 자식 생성자의 첫 문장에 쓴다.'],
    explanation:
      '클래스를 상속할 때는 extends, 인터페이스를 구현할 때는 implements를 쓰며 extends가 먼저 온다. Staff에는 매개변수 없는 생성자가 없으므로 Manager의 생성자가 super(name)으로 부모 생성자를 직접 호출해야 한다. pay()는 300 + 50 = 350을 돌려준다.',
    traceSteps: [
      { line: 28, title: '객체 생성', state: 'Manager("Kim", 300) 호출' },
      { line: 17, title: '부모 생성자 호출', state: 'Staff의 생성자가 name = "Kim"으로 초기화' },
      { line: 18, title: '자식 필드 초기화', state: 'base = 300' },
      { line: 30, title: '출력', state: 'p.pay() = 300 + 50 = 350', note: 'Kim 350' },
    ],
    tags: ['상속', '인터페이스', '추상클래스', 'super', '코드 빈칸'],
  },
  {
    ...blank,
    id: 'prog-java-15',
    subcategory: 'java',
    difficulty: 3,
    title: 'HashSet의 중복 판단 메서드 빈칸',
    prompt: `HashSet이 좌표가 같은 Point를 같은 원소로 다루도록 Object의 두 메서드를 재정의한다. ㉣은 집합을 바꾸지 않고 원소가 있는지만 확인하는 메서드이다. ${BLANK_PROMPT}`,
    code: {
      language: 'java',
      content: String.raw`import java.util.HashSet;
import java.util.Set;

class Point {
    private final int x, y;

    Point(int x, int y) {
        this.x = x;
        this.y = y;
    }

    @Override
    public boolean ( ㉠ )(Object o) {
        if (!(o ( ㉡ ) Point)) {
            return false;
        }
        Point p = (Point) o;
        return x == p.x && y == p.y;
    }

    @Override
    public int ( ㉢ )() {
        return 31 * x + y;
    }
}

public class Main {
    public static void main(String[] args) {
        Set<Point> set = new HashSet<>();
        set.add(new Point(1, 2));
        set.add(new Point(1, 2));
        set.add(new Point(2, 1));
        System.out.println(set.size());
        System.out.println(set.( ㉣ )(new Point(2, 1)));
    }
}`,
    },
    expectedOutput: '2\ntrue',
    answers: ['equals, instanceof, hashCode, contains'],
    hints: ['내용 비교 메서드, 형 검사 연산자, 해시값 메서드, 포함 여부 메서드', 'HashSet은 먼저 해시값으로 저장 위치를 찾고, 같은 위치에 있는 객체끼리 내용을 비교한다. 그래서 두 메서드를 함께 재정의해야 한다.'],
    explanation:
      'HashSet은 hashCode()로 위치를 찾고 equals()로 같은 객체인지 확인한다. 둘을 함께 재정의했으므로 좌표가 (1, 2)인 두 객체는 하나로 저장되어 크기는 2이다. instanceof는 객체가 그 클래스의 인스턴스인지 검사한다. contains도 같은 방법으로 비교하므로 새로 만든 Point(2, 1)을 찾아 true를 돌려준다.',
    traceSteps: [
      { line: 30, title: '첫 번째 추가', state: '(1, 2)의 해시값 33, 새 원소로 저장' },
      { line: 31, title: '두 번째 추가', state: '해시값 33이 같고 내용 비교도 true', note: '중복이므로 추가하지 않는다' },
      { line: 32, title: '세 번째 추가', state: '(2, 1)의 해시값 63, 새 원소로 저장' },
      { line: 33, title: '크기 출력', state: '2' },
      { line: 34, title: '포함 여부 출력', state: '해시값 63과 좌표가 같은 원소가 있으므로 true' },
    ],
    tags: ['equals', '컬렉션', '오버라이딩', 'HashSet', '코드 빈칸'],
  },
  {
    ...blank,
    id: 'prog-java-16',
    subcategory: 'java',
    title: '예외 처리와 배열 순회의 빈칸',
    prompt: `배열의 문자열을 하나씩 정수로 바꿔 더하고, 정수로 바꿀 수 없는 값이 있으면 합계에서 1을 뺀다. ${BLANK_PROMPT}`,
    code: {
      language: 'java',
      content: String.raw`public class Main {
    static int parse(String[] values) {
        int sum = 0;
        for (String v ( ㉠ ) values) {
            ( ㉡ ) {
                sum += Integer.parseInt(v);
            } ( ㉢ ) (NumberFormatException e) {
                sum -= 1;
            }
        }
        return sum;
    }

    public static void main(String[] args) {
        String[] data = {"10", "x", "25"};
        int[] nums = {4, 8, 15};

        System.out.println(parse(data));
        System.out.println(nums[nums.( ㉣ ) - 1]);
    }
}`,
    },
    expectedOutput: '34\n15',
    answers: [':, try, catch, length'],
    hints: ['향상된 for문의 구분 기호, 예외 처리 예약어 두 개, 배열의 크기', '예외가 날 수 있는 문장을 감싸는 블록과 예외를 받는 블록을 구분한다. 배열의 크기는 메서드가 아니라 필드라서 괄호를 붙이지 않는다.'],
    explanation:
      '향상된 for문은 for (자료형 변수 : 배열) 형식이다. 예외가 날 수 있는 문장은 try 블록에 두고 catch에서 예외를 받는다. "x"는 정수로 바꿀 수 없어 1을 빼므로 10 - 1 + 25 = 34이다. 배열의 크기는 필드 length로 구하며, 마지막 첨자는 length - 1이라 15가 출력된다.',
    traceSteps: [
      { line: 6, title: '첫 번째 값 "10"', state: 'sum = 0 + 10 = 10' },
      { line: 8, title: '두 번째 값 "x"', state: 'NumberFormatException 발생, sum = 10 - 1 = 9' },
      { line: 6, title: '세 번째 값 "25"', state: 'sum = 9 + 25 = 34' },
      { line: 19, title: '마지막 원소 출력', state: 'nums[3 - 1] = 15' },
    ],
    tags: ['예외처리', '배열', '반복문', '코드 빈칸'],
  },
]

const pythonQuestions: Question[] = [
  {
    ...common,
    id: 'prog-py-01',
    subcategory: 'python',
    difficulty: 2,
    title: '음수 인덱스와 스텝 슬라이싱',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`s = "INFORMATION"
a = [10, 20, 30, 40, 50, 60]

print(s[-5:-1])
print(s[::-3])
print(a[1:5:2])
print(a[4:1:-1])`,
    },
    answers: ['ATIO\nNTRN\n[20, 40]\n[50, 40, 30]'],
    hints: ['끝 인덱스는 포함하지 않음', '문자 위에 0부터 10까지 번호를 매긴다. 스텝이 음수면 뒤에서 앞으로 간다.'],
    explanation:
      's의 길이는 11이므로 s[-5:-1]은 인덱스 6부터 9까지인 ATIO이다. s[::-3]은 마지막 인덱스 10에서 3씩 줄어 10, 7, 4, 1번 문자인 NTRN이다. a[1:5:2]는 1번과 3번, a[4:1:-1]은 4, 3, 2번 원소이다.',
    traceSteps: [
      { line: 4, title: '음수 인덱스 변환', state: '-5 → 6, -1 → 10, 인덱스 6~9', note: 'ATIO' },
      { line: 5, title: '역방향 3칸씩', state: '인덱스 10, 7, 4, 1', note: 'NTRN' },
      { line: 6, title: '2칸씩', state: '인덱스 1, 3', note: '[20, 40]' },
      { line: 7, title: '역방향 1칸씩', state: '인덱스 4, 3, 2', note: '1번은 포함하지 않아 [50, 40, 30]' },
    ],
    tags: ['슬라이싱', '음수 인덱스'],
  },
  {
    ...common,
    id: 'prog-py-02',
    subcategory: 'python',
    difficulty: 2,
    title: '중첩 리스트 컴프리헨션',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`m = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]

a = [row[i] for i, row in enumerate(m)]
b = [x * 2 for row in m for x in row if x % 2 == 0]
c = [[row[i] for row in m] for i in range(2)]

print(a)
print(b)
print(c)`,
    },
    answers: ['[1, 5, 9]\n[4, 8, 12, 16]\n[[1, 4, 7], [2, 5, 8]]'],
    hints: ['for는 왼쪽부터 바깥 반복', 'a는 대각선, b는 짝수만 두 배, c는 열을 행으로 바꾼 결과이다.'],
    explanation:
      'a는 i번째 행의 i번째 원소를 모은 대각선이다. b는 모든 원소 중 짝수 2, 4, 6, 8을 골라 두 배로 만든다. c는 바깥 반복의 i가 열 번호이므로 0번 열과 1번 열을 각각 리스트로 만든다.',
    traceSteps: [
      { line: 3, title: '대각선 추출', state: 'm[0][0], m[1][1], m[2][2]', note: 'a = [1, 5, 9]' },
      { line: 4, title: '짝수 필터 후 두 배', state: '2, 4, 6, 8 → 4, 8, 12, 16', note: 'b = [4, 8, 12, 16]' },
      { line: 5, title: 'i = 0', state: '0번 열 = [1, 4, 7]' },
      { line: 5, title: 'i = 1', state: '1번 열 = [2, 5, 8]', note: 'range(2)이므로 2번 열은 없다' },
    ],
    tags: ['리스트 컴프리헨션', 'enumerate', '2차원 리스트'],
  },
  {
    ...common,
    id: 'prog-py-03',
    subcategory: 'python',
    difficulty: 2,
    title: '딕셔너리와 집합 연산',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`d = {"a": 1, "b": 2}
d["c"] = d.get("c", 10) + 1
d.update({"a": 5})

s1 = {1, 2, 3, 4}
s2 = {3, 4, 5}

print(d)
print(sum(d.values()), len(s1 | s2))
print(sorted(s1 ^ s2))
print(len(s1 & s2), max(s1 - s2))`,
    },
    answers: ["{'a': 5, 'b': 2, 'c': 11}\n18 5\n[1, 2, 5]\n2 2"],
    hints: ['get의 두 번째 인자는 기본값', '|는 합집합, &는 교집합, -는 차집합, ^는 대칭 차집합이다.'],
    explanation:
      '키 c가 없으므로 get은 10을 돌려주고 d["c"]는 11이 된다. update는 a의 값만 5로 바꾸며 키 순서는 유지된다. 값의 합은 18이다. 합집합은 5개, 대칭 차집합은 {1, 2, 5}, 교집합은 {3, 4}, 차집합은 {1, 2}이다.',
    traceSteps: [
      { line: 2, title: 'get 기본값', state: "d = {'a': 1, 'b': 2, 'c': 11}" },
      { line: 3, title: 'update', state: "d = {'a': 5, 'b': 2, 'c': 11}" },
      { line: 9, title: '합계와 합집합', state: '5 + 2 + 11 = 18, {1, 2, 3, 4, 5}의 크기 5' },
      { line: 10, title: '대칭 차집합', state: '한쪽에만 있는 원소 [1, 2, 5]' },
      { line: 11, title: '교집합과 차집합', state: '{3, 4}의 크기 2, {1, 2}의 최댓값 2' },
    ],
    tags: ['딕셔너리', '집합'],
  },
  {
    ...common,
    id: 'prog-py-04',
    subcategory: 'python',
    difficulty: 3,
    title: '가변 기본인자와 참조 공유',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`def add(item, box=[]):
    box.append(item)
    return box

a = add(1)
b = add(2, [])
c = add(3)
d = c[:]
d.append(9)

print(a)
print(b)
print(a is c, len(c), len(d))`,
    },
    answers: ['[1, 3]\n[2]\nTrue 2 3'],
    hints: ['기본인자는 함수 정의 때 한 번만 생성', 'box를 생략한 호출끼리는 같은 리스트를 쓴다. [:]는 새 리스트를 만든다.'],
    explanation:
      '기본인자 리스트는 함수를 정의할 때 한 번 만들어져 계속 재사용된다. 따라서 a와 c는 같은 리스트이고 최종값은 [1, 3]이다. b는 새 리스트를 넘겼으므로 [2]이다. d는 슬라이싱으로 만든 복사본이라 9를 추가해도 c의 길이는 2로 유지된다.',
    traceSteps: [
      { line: 5, title: 'add(1)', state: '기본 리스트 = [1], a → 기본 리스트', vars: { a: '[1]' } },
      { line: 6, title: 'add(2, [])', state: 'b = [2]', note: '기본 리스트와 무관', vars: { b: '[2]' } },
      { line: 7, title: 'add(3)', state: '기본 리스트 = [1, 3], c → 기본 리스트', note: 'a도 [1, 3]으로 보인다', vars: { a: '[1, 3]', c: '[1, 3]' } },
      { line: 8, title: '슬라이싱 복사', state: 'd = [1, 3] (새 리스트)' },
      { line: 9, title: 'd에만 추가', state: 'd = [1, 3, 9], c = [1, 3]', vars: { c: '[1, 3]', d: '[1, 3, 9]' } },
      { line: 13, title: '마지막 출력', state: 'a is c = True, len(c) = 2, len(d) = 3' },
    ],
    tags: ['기본인자', '참조', '얕은 복사'],
  },
  {
    ...common,
    id: 'prog-py-05',
    subcategory: 'python',
    difficulty: 1,
    title: '문자열 메서드',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`s = "2026-01-15,sql,java"
parts = s.split(",")
date = parts[0].split("-")

print("/".join(date[::-1]))
print(parts[1].upper() + parts[2].replace("a", "A", 1))
print(" a b ".strip().split(" "))
print("banana".count("an"), "banana".find("n"))`,
    },
    answers: ["15/01/2026\nSQLjAva\n['a', 'b']\n2 2"],
    hints: ['split, join, replace의 인자 확인', 'replace의 세 번째 인자는 바꿀 횟수이다. find는 처음 나타난 인덱스를 돌려준다.'],
    explanation:
      '날짜를 - 기준으로 나눠 뒤집은 뒤 /로 이으면 15/01/2026이다. replace는 횟수가 1이므로 첫 번째 a만 바뀌어 jAva가 된다. strip으로 양끝 공백을 없앤 a b를 공백으로 나누면 두 원소가 된다. banana에 an은 두 번 나오고 n은 인덱스 2에서 처음 나온다.',
    traceSteps: [
      { line: 2, title: '쉼표로 분리', state: "parts = ['2026-01-15', 'sql', 'java']" },
      { line: 3, title: '붙임표로 분리', state: "date = ['2026', '01', '15']" },
      { line: 5, title: '뒤집어 연결', state: '15/01/2026' },
      { line: 6, title: '대문자 변환과 1회 치환', state: 'SQL + jAva' },
      { line: 7, title: '양끝 공백 제거 후 분리', state: "['a', 'b']" },
      { line: 8, title: '횟수와 위치', state: 'an 2회, 첫 n의 인덱스 2' },
    ],
    tags: ['문자열', 'split', 'join', 'replace'],
  },
  {
    ...common,
    id: 'prog-py-06',
    subcategory: 'python',
    difficulty: 2,
    title: 'lambda, map, filter',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`nums = [1, 2, 3, 4, 5, 6]
f = lambda x, y=2: x ** y

a = list(map(f, filter(lambda n: n % 2, nums)))
b = list(map(lambda x, y: x * y, nums, a))
c = sorted(["bb", "a", "ccc"], key=lambda w: -len(w))

print(a)
print(sum(b))
print(c)`,
    },
    answers: ["[1, 9, 25]\n94\n['ccc', 'bb', 'a']"],
    hints: ['n % 2가 0이 아니면 참', 'map에 길이가 다른 리스트를 여러 개 넘기면 가장 짧은 쪽에 맞춰 끝난다.'],
    explanation:
      'filter는 나머지가 1인 홀수 1, 3, 5만 남기고 f가 제곱해 [1, 9, 25]가 된다. b는 nums와 a를 앞에서부터 짝지어 1 * 1, 2 * 9, 3 * 25를 계산하고 짧은 a에 맞춰 끝나므로 합은 94이다. c는 길이의 음수로 정렬하므로 긴 문자열이 먼저 온다.',
    traceSteps: [
      { line: 4, title: 'filter', state: '홀수 1, 3, 5' },
      { line: 4, title: 'map으로 제곱', state: 'a = [1, 9, 25]' },
      { line: 5, title: '두 리스트를 짝지어 곱셈', state: 'b = [1, 18, 75]', note: '합 94' },
      { line: 6, title: '길이 내림차순 정렬', state: '키 -3, -2, -1', note: "c = ['ccc', 'bb', 'a']" },
    ],
    tags: ['lambda', 'map', 'filter', 'sorted'],
  },
  {
    ...common,
    id: 'prog-py-07',
    subcategory: 'python',
    difficulty: 3,
    title: '클래스 변수와 인스턴스 변수',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`class Team:
    members = []
    count = 0

    def __init__(self, name):
        self.members.append(name)
        self.count += 1

a = Team("A")
b = Team("B")
Team.count = 10
print(a.members)
print(a.count, b.count, Team.count)

b.members = ["C"]
print(len(Team.members), len(b.members))`,
    },
    answers: ["['A', 'B']\n1 1 10\n2 1"],
    hints: ['append는 공유, 대입은 분리', 'self.count += 1은 클래스 변수를 읽어 인스턴스 변수를 새로 만든다.'],
    explanation:
      'members.append는 클래스 변수 리스트를 직접 바꾸므로 두 객체가 같은 내용을 본다. 반면 self.count += 1은 클래스 변수 0을 읽고 1을 인스턴스 변수로 저장한다. 그래서 Team.count를 10으로 바꿔도 a.count와 b.count는 1이다. b.members에 대입하면 b에만 새 변수가 생겨 Team.members의 길이는 2로 유지된다.',
    traceSteps: [
      { line: 9, title: 'a 생성', state: "Team.members = ['A'], a.count = 1, Team.count = 0" },
      { line: 10, title: 'b 생성', state: "Team.members = ['A', 'B'], b.count = 1, Team.count = 0" },
      { line: 11, title: '클래스 변수 대입', state: 'Team.count = 10, a.count = 1, b.count = 1' },
      { line: 15, title: '인스턴스 변수 생성', state: "b.members = ['C'], Team.members = ['A', 'B']" },
      { line: 16, title: '마지막 출력', state: '2 1' },
    ],
    tags: ['클래스 변수', '인스턴스 변수'],
  },
  {
    ...common,
    id: 'prog-py-08',
    subcategory: 'python',
    difficulty: 2,
    title: '언패킹과 중첩 반복문',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`a, *b, c = [1, 2, 3, 4, 5]
a, c = c, a
total = 0

for i, j in zip(b, range(3)):
    for k in range(j, i):
        if k == 2:
            continue
        total += k

print(a, b, c)
print(total)`,
    },
    answers: ['5 [2, 3, 4] 1\n5'],
    hints: ['*b는 나머지를 리스트로 받음', 'zip이 만드는 (i, j) 쌍을 먼저 적고, 각 쌍에서 k의 범위를 구한다.'],
    explanation:
      'a는 1, b는 [2, 3, 4], c는 5를 받은 뒤 a와 c가 교환된다. zip은 (2, 0), (3, 1), (4, 2)를 만든다. k가 2일 때는 더하지 않으므로 첫 쌍에서 0 + 1, 둘째 쌍에서 1, 셋째 쌍에서 3을 더해 합은 5이다.',
    traceSteps: [
      { line: 1, title: '별표 언패킹', state: 'a = 1, b = [2, 3, 4], c = 5' },
      { line: 2, title: '값 교환', state: 'a = 5, c = 1', vars: { a: '5', c: '1' } },
      { line: 6, title: '첫 번째 쌍의 반복 완료', state: 'i = 2, j = 0, k = 0, 1 → total = 1', vars: { i: '2', j: '0', total: '1' } },
      { line: 6, title: '두 번째 쌍의 반복 완료', state: 'i = 3, j = 1, k = 1, 2(건너뜀) → total = 2', vars: { i: '3', j: '1', total: '2' } },
      { line: 6, title: '세 번째 쌍의 반복 완료', state: 'i = 4, j = 2, k = 2(건너뜀), 3 → total = 5', vars: { i: '4', j: '2', total: '5' } },
      { line: 11, title: '출력', state: '첫 줄 5 [2, 3, 4] 1, 둘째 줄 5' },
    ],
    tags: ['언패킹', 'zip', '중첩 반복문', 'continue'],
  },
  {
    ...common,
    id: 'prog-py-09',
    subcategory: 'python',
    difficulty: 3,
    title: '스택으로 괄호 짝 검사',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`from collections import deque

def check(text):
    pair = {")": "(", "]": "["}
    stack = []
    depth = 0
    for ch in text:
        if ch in "([":
            stack.append(ch)
            depth = max(depth, len(stack))
        elif not stack or stack.pop() != pair[ch]:
            return "NO", depth
    return "NO" if stack else "OK", depth

q = deque(["()[]", "([)]", "(("])
q.rotate(1)
q.append(q.popleft() + "))")
while q:
    print(*check(q.popleft()))`,
    },
    answers: ['OK 1\nNO 2\nOK 2'],
    hints: ['rotate(1)은 맨 뒤 원소를 맨 앞으로 옮긴다', '여는 괄호는 쌓고, 닫는 괄호를 만나면 맨 위에서 꺼내 짝을 비교한다. depth는 스택이 가장 높았을 때의 크기이다.'],
    explanation:
      'rotate(1) 뒤에 맨 앞으로 온 ((를 꺼내 ))를 붙여 맨 뒤에 넣는다. ()[]는 한 번에 하나씩만 쌓여 깊이가 1이다. ([)]는 )를 만났을 때 맨 위가 [라서 짝이 맞지 않아 NO이고 그때까지의 깊이는 2이다. (())는 짝이 모두 맞아 OK이고 깊이는 2이다.',
    traceSteps: [
      { line: 16, title: '오른쪽으로 한 칸 회전', state: "q = ['((', '()[]', '([)]']", vars: { 'q[0]': '((' } },
      { line: 17, title: '꺼내서 이어 붙인 뒤 다시 넣기', state: "q = ['()[]', '([)]', '(())']", vars: { 'q[0]': '()[]', 'q[-1]': '(())' } },
      { line: 13, title: '첫 번째 문자열 검사 끝', state: 'len(stack) = 0, depth = 1', note: 'OK 1 출력', vars: { depth: '1', 'len(stack)': '0' } },
      { line: 12, title: '두 번째 문자열 검사 중단', state: "꺼낸 값 '['와 pair[')'] = '('가 다름, len(stack) = 1, depth = 2", note: 'NO 2 출력', vars: { depth: '2', 'len(stack)': '1' } },
      { line: 13, title: '세 번째 문자열 검사 끝', state: 'len(stack) = 0, depth = 2', note: 'OK 2 출력', vars: { depth: '2', 'len(stack)': '0' } },
    ],
    tags: ['스택', 'Deque', '괄호 검사'],
  },
  {
    ...common,
    id: 'prog-py-10',
    subcategory: 'python',
    difficulty: 3,
    title: '제너레이터와 데코레이터',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`def trace(func):
    def wrapper(*args):
        result = func(*args)
        print("call", result)
        return result + 1
    return wrapper

def gen(n):
    total = 0
    while n > 0:
        total += n
        yield total
        n -= 2

@trace
def add(a, b):
    return a + b

g = gen(5)
x = next(g)
y = add(x, next(g))
print(x, y)
print(list(g))`,
    },
    answers: ['call 13\n5 14\n[9]'],
    hints: ['yield에서 멈췄다가 다음 next에서 이어진다', '@trace를 붙이면 add를 부를 때 wrapper가 실행된다. list(g)는 아직 꺼내지 않은 값만 모은다.'],
    explanation:
      'gen(5)는 5, 5 + 3 = 8, 8 + 1 = 9를 차례로 만들어 낸다. x는 5이고 두 번째 next는 8이므로 원래 add의 결과는 13이다. wrapper가 이 값을 출력하고 1을 더해 돌려주므로 y는 14이다. 이미 두 개를 꺼냈으므로 list(g)에는 마지막 값 9만 남는다.',
    traceSteps: [
      { line: 20, title: '첫 번째 next', state: 'n = 5, total = 5, x = 5', vars: { x: '5' } },
      { line: 12, title: '두 번째 next', state: 'n = 3, total = 5 + 3 = 8', note: '멈춘 yield 다음 줄부터 이어서 실행한다', vars: { n: '3', total: '8' } },
      { line: 3, title: 'wrapper에서 원래 함수 호출', state: 'result = 5 + 8 = 13', note: 'call 13 출력', vars: { result: '13' } },
      { line: 21, title: '반환값 저장', state: 'y = 13 + 1 = 14', vars: { y: '14' } },
      { line: 12, title: '세 번째 yield', state: 'n = 1, total = 8 + 1 = 9', vars: { n: '1', total: '9' } },
      { line: 23, title: '남은 값 모으기', state: 'list(g) = [9]' },
    ],
    tags: ['제너레이터', '데코레이터', 'yield'],
  },
  {
    ...common,
    id: 'prog-py-11',
    subcategory: 'python',
    difficulty: 3,
    title: '클래스 상속과 super()',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`class Account:
    rate = 2

    def __init__(self, money):
        self.money = money

    def add(self, n):
        self.money += n * self.rate
        return self

    def show(self):
        return f"{self.name()}:{self.money}"

    def name(self):
        return "A"

class Vip(Account):
    rate = 3

    def __init__(self, money):
        super().__init__(money + 10)

    def add(self, n):
        super().add(n)
        self.money += 1
        return self

    def name(self):
        return "V" + super().name()

a = Account(10).add(5)
v = Vip(10).add(5).add(1)
print(a.show())
print(v.show())`,
    },
    answers: ['A:20\nVA:40'],
    hints: ['self는 실제 객체를 가리킨다', '부모의 add를 실행하더라도 self.rate는 실제 객체의 클래스부터 찾는다. show 안의 self.name()도 마찬가지이다.'],
    explanation:
      'a는 10 + 5 * 2 = 20이다. v는 생성할 때 10이 더해져 20에서 시작한다. 부모의 add 안에서도 self.rate는 Vip의 3이므로 add(5)는 15와 1을 더해 36, add(1)은 3과 1을 더해 40이 된다. show는 부모의 메서드이지만 self.name()은 Vip의 것이 실행되어 V 뒤에 부모의 A가 붙는다.',
    traceSteps: [
      { line: 31, title: 'a의 add(5) 완료', state: 'a.money = 10 + 5 * 2 = 20', vars: { 'a.money': '20' } },
      { line: 21, title: 'v 생성', state: 'v.money = 10 + 10 = 20', vars: { 'v.money': '20' } },
      { line: 24, title: 'v의 add(5): 부모 메서드 실행', state: 'v.money = 20 + 5 * 3 = 35', note: 'self.rate는 Vip.rate인 3', vars: { 'v.money': '35' } },
      { line: 25, title: 'v의 add(5): 나머지 실행', state: 'v.money = 36', vars: { 'v.money': '36' } },
      { line: 25, title: 'v의 add(1) 완료', state: 'v.money = 36 + 1 * 3 + 1 = 40', vars: { 'v.money': '40' } },
      { line: 29, title: 'name() 재정의', state: '"V" + "A" = VA', note: 'VA:40 출력' },
    ],
    tags: ['상속', 'super', '오버라이딩'],
  },
  {
    ...common,
    id: 'prog-py-12',
    subcategory: 'python',
    difficulty: 3,
    title: '중첩 리스트의 얕은 복사와 깊은 복사',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`import copy

a = [[1, 2], [3, 4]]
b = a[:]
c = a.copy()
d = copy.deepcopy(a)

a[0][0] = 9
b[1].append(5)
c[0] = [7]
d[1][1] = 0
a.append([6])

print(a)
print(b)
print(c, len(d))
print(a[1] is c[1], a[1] is d[1])`,
    },
    answers: ['[[9, 2], [3, 4, 5], [6]]\n[[9, 2], [3, 4, 5]]\n[[7], [3, 4, 5]] 2\nTrue False'],
    hints: ['[:]와 copy()는 바깥 리스트만 새로 만든다', '안쪽 리스트를 고치는 문장(a[0][0], append)과 바깥 리스트의 칸을 바꾸는 문장(c[0] = )을 구분한다. 앞의 것은 함께 보이고 뒤의 것은 보이지 않는다.'],
    explanation:
      'b와 c는 바깥 리스트만 새것이고 안쪽 리스트는 a와 함께 쓴다. 그래서 a[0][0] = 9는 b에도, b[1].append(5)는 a와 c에도 보인다. c[0] = [7]은 c의 칸만 바꾸고, a.append([6])은 a의 바깥 리스트만 늘린다. deepcopy로 만든 d는 안쪽까지 새것이라 길이가 2이고 a[1]과 다른 객체이다.',
    traceSteps: [
      { line: 6, title: '복사 완료', state: 'b, c는 안쪽 리스트를 a와 공유, d는 모두 새로 만듦' },
      { line: 8, title: 'a의 안쪽 값 변경', state: 'a[0] = [9, 2], b[0] = [9, 2], d[0] = [1, 2]', vars: { 'b[0]': '[9, 2]', 'd[0]': '[1, 2]' } },
      { line: 9, title: 'b의 안쪽 리스트에 추가', state: 'a[1] = [3, 4, 5], b[1]과 c[1]도 같은 리스트', vars: { 'a[1]': '[3, 4, 5]' } },
      { line: 10, title: 'c의 칸 교체', state: 'c[0] = [7], a[0] = [9, 2]', vars: { 'c[0]': '[7]', 'a[0]': '[9, 2]' } },
      { line: 11, title: 'd의 안쪽 값 변경', state: 'd[1] = [3, 0], a[1] = [3, 4, 5]', vars: { 'd[1]': '[3, 0]' } },
      { line: 12, title: 'a에 행 추가', state: 'a의 길이 3, b의 길이 2', vars: { 'len(a)': '3', 'len(b)': '2' } },
    ],
    tags: ['얕은 복사', '깊은 복사', 'deepcopy', '2차원 리스트', '최신기출경향'],
  },
  {
    ...common,
    id: 'prog-py-13',
    subcategory: 'python',
    difficulty: 2,
    title: 'enumerate와 items(), 튜플 언패킹',
    prompt: `${PROMPT} (줄바꿈을 구분하여 작성)`,
    code: {
      language: 'python',
      content: String.raw`stock = {"pen": 3, "cup": 0, "bag": 5}
total = 0
names = []

for i, (name, qty) in enumerate(stock.items(), start=1):
    if not qty:
        continue
    total += i * qty
    names.append((qty, name))

first, *rest = sorted(names, reverse=True)
print(total)
print(first, len(rest))
qty, name = first
print(f"{name}:{qty}", i)`,
    },
    answers: ["18\n(5, 'bag') 1\nbag:5 3"],
    hints: ['start=1이면 번호가 1부터 시작한다', 'continue로 건너뛰어도 번호 i는 계속 늘어난다. 튜플은 첫 원소부터 비교하여 정렬하고, 출력하면 괄호와 따옴표가 함께 나온다.'],
    explanation:
      'items()는 (키, 값) 튜플을 넣은 순서대로 내주고 enumerate가 1부터 번호를 붙인다. cup은 수량이 0이라 건너뛰지만 번호 2는 사용되었으므로 total은 1 * 3 + 3 * 5 = 18이다. 튜플은 수량부터 비교하므로 내림차순의 첫 값은 수량이 5인 bag이고 나머지는 1개이다. 반복문이 끝나도 i에는 마지막 값 3이 남아 있다.',
    traceSteps: [
      { line: 8, title: '첫 번째 항목 (pen)', state: 'i = 1, qty = 3, total = 0 + 1 * 3 = 3', vars: { i: '1', total: '3' } },
      { line: 7, title: '두 번째 항목 (cup)', state: 'i = 2, qty = 0, total = 3', note: '0은 거짓이므로 건너뛴다', vars: { i: '2', total: '3' } },
      { line: 8, title: '세 번째 항목 (bag)', state: 'i = 3, qty = 5, total = 3 + 3 * 5 = 18', vars: { i: '3', total: '18' } },
      { line: 11, title: '내림차순 정렬과 언패킹', state: "first = (5, 'bag'), rest = [(3, 'pen')]", vars: { first: "(5, 'bag')" } },
      { line: 15, title: '마지막 출력', state: 'bag:5와 반복문에 남은 i = 3' },
    ],
    tags: ['enumerate', '딕셔너리', '언패킹', '튜플', '최신기출경향'],
  },
  {
    ...blank,
    id: 'prog-py-14',
    subcategory: 'python',
    title: '슬라이싱 간격과 문자열 결합의 빈칸',
    prompt: `글자와 숫자가 번갈아 나오는 문자열에서 글자만 뽑고, 그 순서를 뒤집어 숫자와 붙임표로 잇는다. ${BLANK_PROMPT}`,
    code: {
      language: 'python',
      content: String.raw`code = 'a1b2c3d4'

letters = code[::( ㉠ )]
digits = code[1::2]
backward = letters[::( ㉡ )]

print(letters)
print('-'.( ㉢ )([backward, digits]))`,
    },
    expectedOutput: 'abcd\ndcba-1234',
    answers: ['2, -1, join'],
    hints: ['두 칸씩, 거꾸로 한 칸씩, 리스트를 문자열로 잇는 메서드', '[시작:끝:간격]에서 시작과 끝을 비우면 전체를 훑는다. 간격이 음수이면 뒤에서 앞으로 간다. 구분자 문자열의 메서드로 리스트를 잇는다.'],
    explanation:
      '슬라이싱의 세 번째 값은 간격이다. 간격이 2이면 0, 2, 4, 6번 글자인 abcd를 뽑고, -1이면 끝에서부터 거꾸로 dcba를 만든다. join은 구분자 문자열의 메서드이며 리스트의 문자열 사이에 구분자를 넣어 하나로 잇는다.',
    traceSteps: [
      { line: 3, title: '짝수 번째 첨자', state: "letters = 'abcd'" },
      { line: 4, title: '홀수 번째 첨자', state: "digits = '1234'" },
      { line: 5, title: '뒤집기', state: "backward = 'dcba'" },
      { line: 8, title: '붙임표로 연결', state: 'dcba-1234 출력' },
    ],
    tags: ['슬라이싱', '문자열', 'join', '코드 빈칸'],
  },
  {
    ...blank,
    id: 'prog-py-15',
    subcategory: 'python',
    title: '컴프리헨션 조건과 정렬 기준의 빈칸',
    prompt: `점수가 60점 이상인 사람의 이름을 모으고, 점수가 높은 순서로 정렬한다. ${BLANK_PROMPT}`,
    code: {
      language: 'python',
      content: String.raw`scores = [('kim', 72), ('lee', 95), ('park', 58), ('choi', 84)]

passed = [name for name, score in scores ( ㉠ ) score >= 60]
ranked = sorted(scores, key=( ㉡ ) item: item[( ㉢ )], reverse=( ㉣ ))

print(passed)
print(ranked[0][0], ranked[-1][0])`,
    },
    expectedOutput: "['kim', 'lee', 'choi']\nlee park",
    answers: ['if, lambda, 1, True', 'if, lambda, 1|-1, True|1'],
    hints: ['조건 예약어, 이름 없는 함수, 점수의 첨자, 내림차순 여부', '컴프리헨션의 조건은 반복 대상 뒤에 쓴다. sorted는 기본이 오름차순이고, key에는 원소에서 비교할 값을 꺼내는 함수를 넘긴다.'],
    explanation:
      '리스트 컴프리헨션에서 걸러 낼 조건은 for절 뒤의 if에 쓴다. lambda item: item[1]은 튜플의 두 번째 값인 점수를 돌려주는 이름 없는 함수이다. reverse=True이면 내림차순이므로 첫 원소는 95점인 lee, 마지막 원소는 58점인 park이다.',
    traceSteps: [
      { line: 3, title: '60점 이상만 선택', state: 'park(58)만 빠지고 kim, lee, choi가 남음' },
      { line: 4, title: '점수의 내림차순 정렬', state: 'lee(95), choi(84), kim(72), park(58)' },
      { line: 7, title: '처음과 마지막 이름', state: 'lee park 출력' },
    ],
    tags: ['lambda', '리스트 컴프리헨션', 'sorted', '코드 빈칸'],
  },
  {
    ...blank,
    id: 'prog-py-16',
    subcategory: 'python',
    difficulty: 3,
    title: '깊은 복사와 부모 생성자의 빈칸',
    prompt: `원본의 안쪽 리스트를 바꿔도 board에 영향이 없도록 복사하고, 행마다 1부터 번호를 붙여 합을 출력한다. ${BLANK_PROMPT}`,
    code: {
      language: 'python',
      content: String.raw`import copy

class Board:
    def __init__(self, rows):
        self.rows = rows

class NamedBoard(Board):
    def __init__(self, name, rows):
        ( ㉠ )().__init__(rows)
        self.name = name

origin = [[1, 2], [3, 4]]
board = NamedBoard('A', copy.( ㉡ )(origin))
origin[0][0] = 9

print(board.name, board.rows[0][0])
for i, row in ( ㉢ )(board.rows, start=1):
    print(i, sum(row))`,
    },
    expectedOutput: 'A 1\n1 3\n2 7',
    answers: ['super, deepcopy, enumerate'],
    hints: ['부모 클래스에 접근하는 함수, 안쪽까지 새로 만드는 복사, 번호와 값을 함께 주는 함수', 'copy 모듈의 두 복사 함수 가운데 안쪽 리스트를 공유하지 않는 쪽을 고른다. ㉢은 start로 시작 번호를 정할 수 있다.'],
    explanation:
      'super().__init__(rows)로 부모의 생성자를 호출해야 rows가 저장된다. deepcopy는 안쪽 리스트까지 새로 만들므로 origin[0][0]을 9로 바꿔도 board의 값은 1이다. copy.copy를 쓰면 안쪽 리스트를 공유하여 9가 출력된다. enumerate는 start부터 번호를 붙여 (번호, 값)을 차례로 내준다.',
    traceSteps: [
      { line: 13, title: '깊은 복사 후 생성', state: 'board.rows = [[1, 2], [3, 4]], origin과 공유하지 않음' },
      { line: 9, title: '부모 생성자 호출', state: 'self.rows에 복사본을 저장' },
      { line: 14, title: '원본 변경', state: 'origin = [[9, 2], [3, 4]], board.rows[0][0] = 1' },
      { line: 18, title: '행마다 합 출력', state: '1 3, 2 7' },
    ],
    tags: ['deepcopy', '깊은 복사', 'super', 'enumerate', '상속', '코드 빈칸'],
  },
]

export const programmingQuestions: Question[] = [...cQuestions, ...javaQuestions, ...pythonQuestions]
