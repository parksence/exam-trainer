import { describe, expect, it } from 'vitest'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { MatchMode } from '../../types/exam.ts'
import { gradeAnswer, normalizeText, similarity } from '../grading.ts'

const q = (matchMode: MatchMode, answers: string[], ordered?: boolean) => ({
  matchMode,
  answers,
  ordered,
})
const ok = (input: string, question: ReturnType<typeof q>) => gradeAnswer(input, question).isCorrect

describe('exact-multiline', () => {
  const question = q('exact-multiline', ['Ab 1\n[2, 3]'])

  it('줄 끝 공백, 연속 공백, CRLF, 앞뒤 빈 줄을 무시한다', () => {
    expect(ok('\nAb  1  \r\n[2, 3]\r\n\n', question)).toBe(true)
  })

  it('줄바꿈, 대소문자, 띄어쓰기 차이는 오답이지만 이유를 알려 준다', () => {
    expect(gradeAnswer('Ab 1 [2, 3]', question)).toMatchObject({ isCorrect: false, hint: 'line-break' })
    expect(gradeAnswer('AB 1\n[2, 3]', question)).toMatchObject({ isCorrect: false, hint: 'letter-case' })
    expect(gradeAnswer('Ab 1\n[2,3]', question)).toMatchObject({ isCorrect: false, hint: 'spacing' })
  })

  it('맞은 줄 수를 알려 준다', () => {
    const result = gradeAnswer('Ab 1\n[9]', question)
    expect(result.hint).toBe('partial-lines')
    expect(result.feedback).toContain('2줄 중 1줄')
  })

  it('중간의 빈 줄은 의미 있는 출력으로 본다', () => {
    expect(ok('1\n2', q('exact-multiline', ['1\n\n2']))).toBe(false)
  })
})

describe('case-insensitive', () => {
  it('대소문자와 공백 개수를 무시하지만 띄어쓰기 유무는 구분한다', () => {
    const question = q('case-insensitive', ['Hello World'])
    expect(ok(' hello   WORLD ', question)).toBe(true)
    expect(ok('helloworld', question)).toBe(false)
  })
})

describe('normalized-text', () => {
  it('띄어쓰기, 구두점, 전각 문자, 동의어를 처리한다', () => {
    const question = q('normalized-text', ['제3정규형', '3NF'])
    for (const input of ['제 3 정규형', '제3정규형.', '3nf', '３ＮＦ', '3-NF']) {
      expect(ok(input, question), input).toBe(true)
    }
    expect(ok('제2정규형', question)).toBe(false)
  })

  it('SHA-256의 붙임표는 무시하고 음수 부호는 유지한다', () => {
    expect(ok('sha256', q('normalized-text', ['SHA-256']))).toBe(true)
    expect(ok('1', q('normalized-text', ['-1']))).toBe(false)
    expect(ok('10, 5', q('normalized-text', ['10, -5']))).toBe(false)
  })

  it('숫자의 경계와 소수점을 지우지 않는다', () => {
    expect(normalizeText('192.168.1.10')).not.toBe(normalizeText('192.168.11.0'))
    expect(ok('910', q('normalized-text', ['9, 10']))).toBe(false)
    expect(ok('9 10', q('normalized-text', ['9, 10']))).toBe(true)
    expect(ok('9\n10', q('normalized-text', ['9, 10']))).toBe(true)
    expect(ok('65', q('normalized-text', ['6.5']))).toBe(false)
  })

  it('괄호로 병기한 답은 안팎이 모두 맞아야 정답이다', () => {
    const question = q('normalized-text', ['합성 관계', '합성', 'Composition'])
    expect(ok('합성(Composition)', question)).toBe(true)
    expect(ok('합성(Aggregation)', question)).toBe(false)
    expect(ok('집합(Composition)', question)).toBe(false)
  })

  it('구두점만 입력하면 오답이다', () => {
    expect(ok('...', q('normalized-text', ['스텁']))).toBe(false)
  })

  it('오타에는 유사도 힌트를 주고 숫자 답에는 주지 않는다', () => {
    expect(gradeAnswer('세션 하이제킹', q('normalized-text', ['세션 하이재킹'])).hint).toBe('near-miss')
    expect(gradeAnswer('200.1.1.67', q('normalized-text', ['200.1.1.68'])).hint).toBe('none')
  })
})

describe('keyword-all', () => {
  const keys = q('keyword-all', ['원자성, 지속성', '원자성|atomicity, 지속성|durability'])

  it('순서와 구분자에 관계없이 모든 키워드를 찾는다', () => {
    expect(ok('지속성 / 원자성', keys)).toBe(true)
    expect(ok('Atomicity(원자성)과 Durability', keys)).toBe(true)
  })

  it('일부만 맞으면 개수를 알려 준다', () => {
    const result = gradeAnswer('원자성, 일관성', keys)
    expect(result).toMatchObject({ isCorrect: false, hint: 'missing-keyword', similarity: 0.5 })
  })

  it('대칭키가 비대칭키 안에 포함된 것으로 처리하지 않는다', () => {
    const question = q('keyword-all', ['대칭키, 비대칭키', '대칭키, 비대칭키|공개키'])
    expect(ok('비대칭키', question)).toBe(false)
    expect(ok('비대칭키, 비대칭키', question)).toBe(false)
    expect(ok('공개키, 비대칭키', question)).toBe(false)
    expect(ok('비대칭키, 대칭키', question)).toBe(true)
  })

  it('영문 약어는 단어 경계를 지킨다', () => {
    const question = q('keyword-all', ['ARP, ICMP'])
    expect(ok('RARP, ICMP', question)).toBe(false)
    expect(ok('arp와 icmp', question)).toBe(true)
  })

  it('ordered이면 칸의 순서가 바뀐 답을 구분한다', () => {
    const question = q('keyword-all', ['스텁, 드라이버'], true)
    expect(ok('㉠ 스텁 ㉡ 드라이버', question)).toBe(true)
    expect(gradeAnswer('드라이버, 스텁', question)).toMatchObject({ isCorrect: false, hint: 'order' })
  })
})

describe('공통', () => {
  it('빈 답은 모든 방식에서 오답이다', () => {
    for (const mode of ['exact-multiline', 'case-insensitive', 'normalized-text', 'keyword-all'] as const) {
      expect(gradeAnswer(' \n ', q(mode, ['a']))).toMatchObject({ isCorrect: false, hint: 'empty' })
    }
  })

  it('유사도는 0과 1 사이이다', () => {
    expect(similarity('abc', 'abc')).toBe(1)
    expect(similarity('abc', 'xyz')).toBe(0)
    expect(similarity('', '')).toBe(0)
  })

  it('내장 문제의 대표 정답은 정답, 엉뚱한 답은 오답으로 채점한다', () => {
    for (const question of QUESTIONS) {
      expect(gradeAnswer(question.answers[0]!, question).isCorrect, question.id).toBe(true)
      expect(gradeAnswer('모르겠음', question).isCorrect, question.id).toBe(false)
    }
  })
})
