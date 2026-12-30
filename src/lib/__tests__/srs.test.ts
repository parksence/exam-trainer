import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../../data/categories.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { AttemptResult, ProgressMap } from '../../types/exam.ts'
import {
  BOX_INTERVALS_MS,
  buildReviewQueue,
  createRng,
  estimateScore,
  generateMockExam,
  isDue,
  recordAttempt,
  summarizeMockExam,
} from '../srs.ts'

const NOW = new Date('2026-03-01T00:00:00.000Z')
const later = (ms: number) => new Date(NOW.getTime() + ms)
const attempt = (id: string, result: AttemptResult, now = NOW) =>
  recordAttempt(undefined, id, result, now)

describe('recordAttempt', () => {
  it('정답이면 박스가 오르고 5에서 멈춘다', () => {
    let p = attempt('x', 'correct')
    expect(p).toMatchObject({ box: 1, attempts: 1, correctCount: 1, streak: 1 })
    expect(p.nextReviewAt).toBe(later(BOX_INTERVALS_MS[1]).toISOString())
    for (let i = 0; i < 6; i++) p = recordAttempt(p, 'x', 'correct', NOW)
    expect(p).toMatchObject({ box: 5, attempts: 7, streak: 7 })
    expect(p.nextReviewAt).toBe(later(BOX_INTERVALS_MS[5]).toISOString())
  })

  it('오답이면 0번 박스로 돌아가고 북마크와 메모는 남는다', () => {
    const before = { ...attempt('x', 'correct'), box: 4, bookmarked: true, note: '메모' }
    expect(recordAttempt(before, 'x', 'wrong', NOW)).toMatchObject({
      box: 0,
      streak: 0,
      attempts: 2,
      correctCount: 1,
      lastResult: 'wrong',
      bookmarked: true,
      note: '메모',
    })
    expect(before.box).toBe(4)
  })

  it('자가 정답은 정답으로 세지만 박스를 올리지 않는다', () => {
    expect(attempt('x', 'self-correct')).toMatchObject({ box: 1, correctCount: 1 })
    const p = { ...attempt('x', 'correct'), box: 3 }
    expect(recordAttempt(p, 'x', 'self-correct', NOW)).toMatchObject({ box: 3, streak: 2 })
  })

  it('복습 시점이 되면 due가 된다', () => {
    const p = attempt('x', 'correct')
    expect(isDue(p, later(BOX_INTERVALS_MS[1] - 1))).toBe(false)
    expect(isDue(p, later(BOX_INTERVALS_MS[1]))).toBe(true)
  })
})

describe('buildReviewQueue', () => {
  const [a, b, c, d] = QUESTIONS.slice(0, 4).map((q) => q.id) as [string, string, string, string]
  const pool = QUESTIONS.slice(0, 5)
  const progress: ProgressMap = {
    [a]: attempt(a, 'correct', later(-2 * BOX_INTERVALS_MS[1])), // 복습 시점 지남
    [b]: attempt(b, 'wrong'), // 방금 틀림
    [c]: attempt(c, 'correct'), // 아직 복습 전
    [d]: attempt(d, 'wrong', later(-BOX_INTERVALS_MS[1])), // 오래전에 틀림
  }

  it('오답, 복습 시점이 지난 문제, 새 문제 순서이며 복습 전 문제는 뺀다', () => {
    const ids = buildReviewQueue(pool, progress, { now: NOW }).map((q) => q.id)
    expect(ids).toEqual([d, b, a, pool[4]!.id])
  })

  it('limit, includeNew, category 옵션을 적용한다', () => {
    expect(buildReviewQueue(pool, progress, { now: NOW, limit: 1 })).toHaveLength(1)
    expect(buildReviewQueue(pool, progress, { now: NOW, includeNew: false })).toHaveLength(3)
    const sql = buildReviewQueue(QUESTIONS, {}, { category: 'sql-db' })
    expect(sql).toHaveLength(QUESTIONS.filter((q) => q.category === 'sql-db').length)
    expect(sql.every((q) => q.category === 'sql-db')).toBe(true)
  })
})

describe('estimateScore', () => {
  const all = (result: AttemptResult, ids = QUESTIONS.map((q) => q.id)): ProgressMap =>
    Object.fromEntries(ids.map((id) => [id, attempt(id, result)]))

  it('풀이 기록이 없으면 0점이다', () => {
    expect(estimateScore(QUESTIONS, {})).toMatchObject({ score: 0, passed: false, coverage: 0 })
  })

  it('모두 맞히면 100점, 모두 틀리면 0점이다', () => {
    expect(estimateScore(QUESTIONS, all('correct'), NOW)).toMatchObject({ score: 100, passed: true, coverage: 1 })
    expect(estimateScore(QUESTIONS, all('wrong'), NOW).score).toBe(0)
  })

  it('배점은 40, 15, 20, 25점이다', () => {
    const { categories } = estimateScore(QUESTIONS, {})
    expect(CATEGORIES.map((c) => categories[c.id].maxPoints)).toEqual([40, 15, 20, 25])
  })

  it('한 영역만 완벽하면 그 영역의 배점만 얻는다', () => {
    const ids = QUESTIONS.filter((q) => q.category === 'programming').map((q) => q.id)
    expect(estimateScore(QUESTIONS, all('correct', ids), NOW).score).toBe(40)
  })

  it('표본이 적으면 보수적으로 계산하고 많이 맞힐수록 오른다', () => {
    const ids = QUESTIONS.filter((q) => q.category === 'programming').map((q) => q.id)
    const rate = (n: number) =>
      estimateScore(QUESTIONS, all('correct', ids.slice(0, n)), NOW).categories.programming.rate
    expect(rate(1)).toBeLessThan(0.3)
    expect(rate(8)).toBeGreaterThan(rate(1))
    expect(rate(ids.length)).toBe(1)
  })
})

describe('generateMockExam', () => {
  it('여러 시드에서 8:3:4:5 비율, 중복 없음, 세부 과목 균형을 지킨다', () => {
    for (let seed = 0; seed < 50; seed++) {
      const exam = generateMockExam(QUESTIONS, createRng(seed))
      expect(exam).toHaveLength(20)
      expect(new Set(exam.map((q) => q.id)).size).toBe(20)
      expect(CATEGORIES.map((c) => exam.filter((q) => q.category === c.id).length)).toEqual([8, 3, 4, 5])
      const languages = ['c', 'java', 'python'].map(
        (s) => exam.filter((q) => q.subcategory === s).length,
      )
      expect(languages.sort()).toEqual([2, 3, 3])
    }
  })

  it('같은 시드는 같은 시험을, 다른 시드는 다른 시험을 만든다', () => {
    const ids = (seed: number) => generateMockExam(QUESTIONS, createRng(seed)).map((q) => q.id)
    expect(ids(7)).toEqual(ids(7))
    expect(ids(7)).not.toEqual(ids(8))
  })

  it('문제가 부족하면 오류를 낸다', () => {
    expect(() => generateMockExam(QUESTIONS.slice(0, 24))).toThrow(RangeError)
  })
})

describe('summarizeMockExam', () => {
  const questions = generateMockExam(QUESTIONS, createRng(1))
  const summarize = (correctCount: number) =>
    summarizeMockExam({
      id: 'exam-1',
      startedAt: NOW,
      completedAt: later(90_000),
      questions,
      answers: questions
        .slice(0, correctCount)
        .map((q) => ({ questionId: q.id, userAnswer: 'a', isCorrect: true })),
    })

  it('60점이 합격선이다', () => {
    expect(summarize(12)).toMatchObject({ score: 60, passed: true, durationSec: 90 })
    expect(summarize(11)).toMatchObject({ score: 55, passed: false })
  })

  it('빠진 문항을 오답으로 채우고 영역별로 집계한다', () => {
    const record = summarize(12)
    expect(record.answers).toHaveLength(20)
    const scores = Object.values(record.categoryScores)
    expect(scores.reduce((n, s) => n + s.total, 0)).toBe(20)
    expect(scores.reduce((n, s) => n + s.correct, 0)).toBe(12)
  })
})
