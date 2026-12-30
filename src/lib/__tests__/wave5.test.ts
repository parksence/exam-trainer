import { describe, expect, it } from 'vitest'
import { CHEATSHEETS } from '../../data/cheatsheets.ts'
import { FLASHCARDS } from '../../data/flashcards.ts'
import { CATEGORIES } from '../../data/categories.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import { gradeAnswer } from '../grading.ts'
import { buildPracticeList, DEFAULT_FILTERS } from '../practice.ts'
import { createRng, EXAM_PRESETS, EXAM_TOTAL, generateMockExam, recordAttempt } from '../srs.ts'
import { daysUntil, formatDday, NEXT_EXAM, parseLocalDate } from '../studyPlan.ts'
import { analyzeWeakTags, findRelatedFlashcards, TREND_TAG } from '../tags.ts'
import { varSteps } from '../trace.ts'

const find = (id: string) => QUESTIONS.find((q) => q.id === id)!
const ok = (id: string, answer: string) => gradeAnswer(answer, find(id)).isCorrect
const trend = QUESTIONS.filter((q) => q.tags.includes(TREND_TAG))
const countBy = (questions: typeof QUESTIONS) =>
  CATEGORIES.map((c) => questions.filter((q) => q.category === c.id).length)

describe('시험일 프리셋', () => {
  it('2027년 1회 실기 필답시험일은 일요일인 4월 18일이다', () => {
    expect(NEXT_EXAM.date).toBe('2027-04-18')
    expect(parseLocalDate(NEXT_EXAM.date)!.getDay()).toBe(0)
    expect(formatDday(NEXT_EXAM.date, new Date(2027, 3, 11))).toBe('시험 D-7')
    expect(daysUntil(NEXT_EXAM.date, new Date(2027, 3, 19))).toBe(-1)
  })
})

describe('문제 은행 보강', () => {
  it('영역별 수와 최신 경향 문제 수가 맞는다', () => {
    expect(countBy(QUESTIONS)).toEqual([48, 25, 20, 25])
    expect(countBy(trend)).toEqual([6, 5, 4, 3])
    expect(FLASHCARDS).toHaveLength(76)
    expect(CHEATSHEETS).toHaveLength(10)
    expect(CHEATSHEETS.at(-1)!.id).toBe('sheet-2027-trend')
  })

  it('새 코드 문제는 모두 직접 추적할 수 있다', () => {
    for (const q of trend.filter((t) => t.type === 'code-trace')) expect(varSteps(q).length, q.id).toBeGreaterThanOrEqual(3)
  })

  it('최신 경향만 고르면 진도와 관계없이 18문항이 모두 나온다', () => {
    const progress = { 'sql-13': recordAttempt(undefined, 'sql-13', 'correct') }
    const list = buildPracticeList(QUESTIONS, progress, { ...DEFAULT_FILTERS, mode: 'all', tag: TREND_TAG })
    expect(list).toEqual(trend)
    expect(list).toHaveLength(18)
  })

  it('분류용 태그는 약점 개념에 나오지 않는다', () => {
    const progress = Object.fromEntries(trend.map((q) => [q.id, recordAttempt(undefined, q.id, 'wrong')]))
    const labels = analyzeWeakTags(QUESTIONS, progress, 1000).map((t) => t.label)
    expect(labels).toContain('트리')
    expect(labels).not.toContain(TREND_TAG)
  })

  it('새 문제에 주제가 같은 카드가 이어진다', () => {
    for (const id of ['prog-py-12', 'prog-java-13', 'sql-13', 'db-09', 'sec-10', 'sec-11', 'net-09', 'sw-19', 'sw-20']) {
      expect(findRelatedFlashcards(find(id), FLASHCARDS).length, id).toBeGreaterThan(0)
    }
  })

  it('표기가 달라도 정답이고 순서가 바뀌면 오답이다', () => {
    expect(ok('sql-16', 'domain constraint check foreign key references')).toBe(true)
    expect(ok('sql-16', 'DOMAIN, CHECK, CONSTRAINT, FOREIGN KEY, REFERENCES')).toBe(false)
    expect(ok('db-09', '물리, 개념, 논리')).toBe(true)
    expect(ok('db-09', '개념, 논리, 물리')).toBe(false)
    expect(ok('sec-10', '경쟁 상태, watering hole')).toBe(true)
    expect(ok('sec-11', 'sbom / 루트킷')).toBe(true)
    expect(ok('sec-12', 'idea, SKIPJACK, aes, aria')).toBe(true)
    expect(ok('sec-12', 'idea, skipjack, aria, aes')).toBe(false)
    expect(ok('net-09', '751 770 640')).toBe(true)
    expect(ok('net-09', '751, 770, 639')).toBe(false)
    expect(ok('sw-19', 'abdegcf dbgeacf dgebfca')).toBe(true)
    expect(ok('sw-20', '«import», «access», «merge»')).toBe(true)
    expect(ok('sw-21', '팩토리 메서드, 빌더, 추상 팩토리')).toBe(true)
    expect(ok('sw-21', 'Abstract Factory, Builder, Factory Method')).toBe(false)
  })
})

describe('모의고사 출제 비중', () => {
  it('모든 비중의 합이 20문항이고 표준은 8:3:4:5이다', () => {
    for (const { counts } of Object.values(EXAM_PRESETS)) {
      expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(EXAM_TOTAL)
    }
    expect(CATEGORIES.map((c) => EXAM_PRESETS.standard.counts[c.id])).toEqual([8, 3, 4, 5])
  })

  it('최신 경향은 여러 시드에서 9:4:3:4로 중복 없이 뽑는다', () => {
    const { counts } = EXAM_PRESETS.trend
    for (let seed = 0; seed < 50; seed++) {
      const exam = generateMockExam(QUESTIONS, { rng: createRng(seed), counts })
      expect(countBy(exam)).toEqual([9, 4, 3, 4])
      expect(new Set(exam).size).toBe(20)
    }
  })

  it('비중을 넘기지 않으면 표준과 같은 시험을 만든다', () => {
    expect(generateMockExam(QUESTIONS, createRng(3))).toEqual(
      generateMockExam(QUESTIONS, { rng: createRng(3), counts: EXAM_PRESETS.standard.counts }),
    )
  })

  it('최근에 나온 문제는 최신 경향에서도 뺀다', () => {
    const { counts } = EXAM_PRESETS.trend
    const first = generateMockExam(QUESTIONS, { rng: createRng(1), counts }).map((q) => q.id)
    const second = generateMockExam(QUESTIONS, { rng: createRng(2), counts, recentQuestionIds: first })
    expect(second.filter((q) => first.includes(q.id))).toEqual([])
  })
})
