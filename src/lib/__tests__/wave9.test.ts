import { describe, expect, it } from 'vitest'
import { CATEGORY_BY_ID, WRITTEN_CATEGORIES } from '../../data/categories.ts'
import { CKA } from '../../data/tracks/cka/index.ts'
import { EIP_WRITTEN } from '../../data/tracks/eipWritten/index.ts'
import { TRACK_META } from '../../data/tracks/meta.ts'
import { TRACKS } from '../../data/tracks.ts'
import type { CategoryId } from '../../types/exam.ts'
import { gradeAnswer } from '../grading.ts'
import { examSections, gradeSession, type MockSession } from '../mock.ts'
import { createRng, fitCounts, generateMockExam, judge, minCorrect, scaleCounts } from '../srs.ts'
import { validateQuestion } from '../storage.ts'
import { findRelatedFlashcards } from '../tags.ts'

const NOW = new Date('2026-12-30T09:00:00.000Z')
const LATER = new Date('2026-12-30T10:00:00.000Z')
const track = TRACKS['eip-written']
const { questions, flashcards, cheatsheets } = EIP_WRITTEN
const byId = new Map(questions.map((q) => [q.id, q]))
const categoryOf = (id: string) => byId.get(id)?.category
const SUBJECTS = WRITTEN_CATEGORIES.map((c) => c.id)
const sizes = track.examSizes!

const generate = (total: number, seed = 1, recentQuestionIds: string[] = []) =>
  generateMockExam(questions, {
    rng: createRng(seed),
    counts: scaleCounts(track.defaultExamCounts, total),
    grouped: true,
    recentQuestionIds,
  })

/** 과목마다 앞에서부터 정해진 수만 맞힌 응시 결과 */
function sit(total: number, correct: number[]) {
  const picked = generate(total)
  const left = new Map(SUBJECTS.map((id, i) => [id as CategoryId, correct[i]!]))
  const answers = Object.fromEntries(
    picked.map((q) => {
      const n = left.get(q.category)!
      left.set(q.category, n - 1)
      return [q.id, n > 0 ? q.answers[0]! : String((Number(q.answers[0]) % 4) + 1)]
    }),
  )
  const session: MockSession = {
    id: 'exam-w',
    startedAt: NOW.toISOString(),
    limitSec: 7200,
    questionIds: picked.map((q) => q.id),
    answers,
    flags: [],
    current: 0,
  }
  return gradeSession(session, byId, {}, LATER, undefined, track).record
}

describe('필기 모의고사 규모', () => {
  it('80, 40, 20문항에 120, 60, 30분이고 과락 기준은 과목마다 8, 4, 2문항이다', () => {
    expect(sizes.map((s) => [s.total, s.minutes])).toEqual([[80, 120], [40, 60], [20, 30]])
    expect(sizes.map((s) => minCorrect(s.total / 4, track.minCategoryScore!))).toEqual([8, 4, 2])
    expect(sizes[0]!.minutes).toBe(track.examDurationMin)
    expect(minCorrect(7, 40)).toBe(3)
  })

  it.each(sizes.map((s) => s.total))('%i문항을 네 과목에 똑같이 나눠 과목 순서대로 낸다', (total) => {
    for (let seed = 0; seed < 20; seed++) {
      const picked = generate(total, seed)
      expect(new Set(picked.map((q) => q.id)).size).toBe(total)
      expect(picked.map((q) => q.category)).toEqual(SUBJECTS.flatMap((id) => Array(total / 4).fill(id)))
    }
  })

  it('과목 안의 순서는 섞고, 최근에 나온 문제는 되도록 뺀다', () => {
    const first = generate(80, 1).map((q) => q.id)
    expect(generate(80, 2).map((q) => q.id)).not.toEqual(first)
    expect([...first].sort()).toEqual(questions.map((q) => q.id).sort())
    const recent = generate(20, 3).map((q) => q.id)
    expect(generate(40, 4, recent).filter((q) => recent.includes(q.id))).toEqual([])
    // 다 나온 적이 있어도 80문항을 채우고 순서는 섞는다.
    const again = generate(80, 5, first).map((q) => q.id)
    expect(new Set(again).size).toBe(80)
    expect(again).not.toEqual(first)
  })

  it('비율대로 나눌 수 없는 규모는 거절하고, 모으지 않으면 예전처럼 영역을 섞는다', () => {
    expect(() => scaleCounts(track.defaultExamCounts, 30)).toThrow(RangeError)
    expect(scaleCounts(track.defaultExamCounts, 80)).toEqual(track.defaultExamCounts)
    expect(fitCounts(track.defaultExamCounts, questions)).toEqual(track.defaultExamCounts)
    const mixed = generateMockExam(questions, { rng: createRng(1), counts: track.defaultExamCounts })
    expect(examSections(mixed.map((q) => q.id), categoryOf)).toBeNull()
  })

  it('번호판을 1~20, 21~40, 41~60, 61~80의 과목 묶음으로 나눈다', () => {
    const ids = generate(80).map((q) => q.id)
    const sections = examSections(ids, categoryOf)!
    expect(sections.map((s) => [s.category, s.start, s.questionIds.length])).toEqual(
      SUBJECTS.map((id, i) => [id, i * 20, 20]),
    )
    expect(sections.flatMap((s) => s.questionIds)).toEqual(ids)
    // 응시 중에 직접 만든 문제가 지워져 수가 달라져도 묶음은 유지한다.
    expect(examSections(ids.slice(3), categoryOf)!.map((s) => s.start)).toEqual([0, 17, 37, 57])
    expect(examSections(ids.slice(0, 5), categoryOf)).toBeNull()
    expect(examSections(['없는 문제', ...ids], categoryOf)).toBeNull()
    expect(examSections([], categoryOf)).toBeNull()
  })
})

describe('필기 과락과 합격 판정', () => {
  it('평균이 70점이어도 한 과목이 35점이면 불합격이다', () => {
    expect(sit(80, [7, 17, 16, 16])).toMatchObject({ score: 70, passed: false, failedCategories: ['w-sw-dev'] })
    expect(sit(80, [16, 16, 17, 7])).toMatchObject({ score: 70, passed: false, failedCategories: ['w-sys-mgmt'] })
  })

  it('평균이 60점이고 모든 과목이 40점 이상이면 합격이다', () => {
    const record = sit(80, [8, 8, 16, 16])
    expect(record).toMatchObject({ score: 60, passed: true })
    expect(record).not.toHaveProperty('failedCategories')
    expect(sit(80, [8, 8, 16, 15])).toMatchObject({ passed: false })
    expect(sit(80, [8, 8, 16, 15])).not.toHaveProperty('failedCategories')
  })

  it.each([
    [40, [3, 9, 9, 9], [4, 8, 6, 6]],
    [20, [1, 5, 4, 4], [2, 4, 3, 3]],
  ])('%i문항에서도 같은 비율로 과락을 가린다', (total, failing, passing) => {
    expect(sit(total, failing)).toMatchObject({ passed: false, failedCategories: ['w-sw-dev'] })
    expect(sit(total, failing).score).toBeGreaterThanOrEqual(60)
    expect(sit(total, passing)).toMatchObject({ score: 60, passed: true })
  })

  it('과락인 과목이 여럿이면 모두 알린다', () => {
    const scores = Object.fromEntries(SUBJECTS.map((id, i) => [id, { correct: [20, 7, 20, 0][i]!, total: 20 }]))
    expect(judge(scores, track).failedCategories).toEqual(['w-db', 'w-sys-mgmt'])
  })
})

describe('필기 학습 자료', () => {
  it('과목마다 20문항이고 모두 4지선다이다', () => {
    expect(questions).toHaveLength(80)
    expect(SUBJECTS.map((id) => questions.filter((q) => q.category === id).length)).toEqual([20, 20, 20, 20])
    for (const q of questions) {
      expect(validateQuestion(q), q.id).toEqual([])
      expect([q.type, q.matchMode, q.track], q.id).toEqual(['multiple-choice', 'choice-index', 'eip-written'])
      expect([q.choices!.length, q.choiceExplanations!.length, q.hints.length], q.id).toEqual([4, 4, 2])
      expect(q.explanation.length, q.id).toBeGreaterThan(40)
      expect(q.tags.length, q.id).toBeGreaterThan(0)
      expect(CATEGORY_BY_ID[q.category].subcategories).toContain(q.subcategory)
      expect(['1', '2', '3', '4'].filter((n) => gradeAnswer(n, q).isCorrect), q.id).toEqual(q.answers)
    }
    expect(new Set([...questions, ...CKA.questions].map((q) => q.id)).size).toBe(140)
  })

  it('정답 번호가 과목마다, 전체에서 고르다', () => {
    const count = (list: typeof questions) => ['1', '2', '3', '4'].map((n) => list.filter((q) => q.answers[0] === n).length)
    for (const n of count(questions)) {
      expect(n).toBeGreaterThanOrEqual(16)
      expect(n).toBeLessThanOrEqual(24)
    }
    for (const id of SUBJECTS) expect(Math.max(...count(questions.filter((q) => q.category === id)))).toBeLessThanOrEqual(8)
  })

  it('정답 보기만 유난히 길어서 짐작할 수 있는 문제가 많지 않다', () => {
    const longest = questions.filter((q) => {
      const lengths = q.choices!.map((c) => c.length)
      const right = lengths[Number(q.answers[0]) - 1]!
      return lengths.filter((n) => n >= right).length === 1
    })
    expect(longest.length).toBeLessThanOrEqual(40)
  })

  it('과목마다 카드 10장과 치트시트 1개가 있다', () => {
    expect(flashcards).toHaveLength(40)
    expect(SUBJECTS.map((id) => flashcards.filter((c) => c.category === id).length)).toEqual([10, 10, 10, 10])
    expect(new Set(flashcards.map((c) => c.id)).size).toBe(40)
    expect(flashcards.every((c) => c.front && c.back && c.mnemonic && c.tags.length > 0)).toBe(true)
    expect(cheatsheets.map((s) => [s.id, s.category])).toEqual([
      ['sheet-w-sw-dev', 'w-sw-dev'],
      ['sheet-w-db', 'w-db'],
      ['sheet-w-prog', 'w-prog'],
      ['sheet-w-sys-mgmt', 'w-sys-mgmt'],
    ])
    for (const { heading, table } of cheatsheets.flatMap((s) => s.sections)) {
      if (!table) continue
      expect(new Set(table.rows.map((r) => r[0])).size, heading).toBe(table.rows.length)
      expect(table.rows.every((r) => r.length === table.headers.length), heading).toBe(true)
    }
  })

  it('모든 카드가 관련된 문제의 해설에 나온다', () => {
    const shown = new Set(questions.flatMap((q) => findRelatedFlashcards(q, flashcards).map((c) => c.id)))
    // 시험 범위를 넓히려고 문제 없이 카드로만 둔 주제
    const cardOnly = ['wr-card-sql-04', 'wr-card-db-06', 'wr-card-design-04']
    expect(flashcards.map((c) => c.id).filter((id) => !shown.has(id) && !cardOnly.includes(id))).toEqual([])
  })

  it('첫 화면용 목록 정보가 문제와 같다', () => {
    expect(TRACK_META['eip-written'].map(({ id, category, subcategory, title, tags }) => [id, category, subcategory, title, tags])).toEqual(
      questions.map(({ id, category, subcategory, title, tags }) => [id, category, subcategory, title, tags]),
    )
  })

  it('글에 굵게 표시, 로컬 경로가 없다', () => {
    const text = JSON.stringify([questions.map(({ code: _code, ...q }) => q), flashcards, cheatsheets])
    expect(text).not.toContain('**')
    expect(text).not.toMatch(/\/Users\/|\/home\//)
  })
})
