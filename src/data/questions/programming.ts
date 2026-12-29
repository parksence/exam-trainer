import type { Question } from '../../types/exam.ts'

const common = {
  category: 'programming',
  type: 'code-trace',
  matchMode: 'exact-multiline',
  source: 'builtin',
} as const

const PROMPT = '다음 코드의 실행 결과를 쓰시오.'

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
      { line: 17, title: 'p->next는 c', state: 'c.value = 35' },
      { line: 19, title: '1회전: a 방문', state: 'sum = 0 * 2 + 10 = 10' },
      { line: 19, title: '2회전: c 방문', state: 'sum = 10 * 2 + 35 = 55' },
      { line: 19, title: '3회전: b 방문', state: 'sum = 55 * 2 + 20 = 130' },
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
      { line: 14, title: 'counter(1)', state: 'total = 11, local = 11, 반환 22, result = 22' },
      { line: 14, title: 'counter(2)', state: 'total = 13, local = 12, 반환 25, result = 47' },
      { line: 14, title: 'counter(3)', state: 'total = 16, local = 13, 반환 29, result = 76' },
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
      { line: 19, title: '값에 의한 호출', state: 'x = 3, y = 7', note: '복사본만 바뀐다' },
      { line: 20, title: '첫 번째 출력', state: '3 7' },
      { line: 21, title: '포인터 교환', state: 'p → y, q → x' },
      { line: 22, title: '*p에 10 더하기', state: 'y = 17, x = 3' },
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
      { line: 18, title: 'a 생성', state: 'total = 1, a.id = 1' },
      { line: 19, title: 'b 생성', state: 'total = 2, b.id = 2' },
      { line: 20, title: 'a.add(3)', state: 'total = 5, a.id = 4' },
      { line: 21, title: 'c 생성', state: 'total = 6, c.id = 6' },
      { line: 22, title: 'b.add(6)', state: 'total = 12, b.id = 8' },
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
      { line: 5, title: '3 > 3은 거짓', state: 'a = 4, b = 5, c = 0', note: 'b++는 실행되지 않는다' },
      { line: 6, title: '4 > 3은 참', state: 'a = 4, b = 5, c = 1', note: '++b는 실행되지 않는다' },
      { line: 7, title: '참 & 거짓', state: 'a = 5, b = 6, c = 1', note: '양쪽 증감이 모두 실행된다' },
      { line: 8, title: 'a++ + ++b', state: 'd = 5 + 7 = 12, a = 6, b = 7' },
      { line: 10, title: '출력', state: '6 7 1 12' },
    ],
    tags: ['증감연산자', '단락평가', '논리연산자'],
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
      { line: 5, title: 'add(1)', state: '기본 리스트 = [1], a → 기본 리스트' },
      { line: 6, title: 'add(2, [])', state: 'b = [2]', note: '기본 리스트와 무관' },
      { line: 7, title: 'add(3)', state: '기본 리스트 = [1, 3], c → 기본 리스트', note: 'a도 [1, 3]으로 보인다' },
      { line: 8, title: '슬라이싱 복사', state: 'd = [1, 3] (새 리스트)' },
      { line: 9, title: 'd에만 추가', state: 'd = [1, 3, 9], c = [1, 3]' },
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
      { line: 2, title: '값 교환', state: 'a = 5, c = 1' },
      { line: 6, title: 'i = 2, j = 0', state: 'k = 0, 1 → total = 1' },
      { line: 6, title: 'i = 3, j = 1', state: 'k = 1, 2(건너뜀) → total = 2' },
      { line: 6, title: 'i = 4, j = 2', state: 'k = 2(건너뜀), 3 → total = 5' },
      { line: 11, title: '출력', state: '첫 줄 5 [2, 3, 4] 1, 둘째 줄 5' },
    ],
    tags: ['언패킹', 'zip', '중첩 반복문', 'continue'],
  },
]

export const programmingQuestions: Question[] = [...cQuestions, ...javaQuestions, ...pythonQuestions]
