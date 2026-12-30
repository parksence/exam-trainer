import { beforeEach, describe, expect, it } from 'vitest'
import { FLASHCARDS } from '../../data/flashcards.ts'
import { CATEGORIES } from '../../data/categories.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { Question, QuestionProgress } from '../../types/exam.ts'
import { isCardDue, migrateLegacyCards, rateFlashcard } from '../flashcards.ts'
import { swipeDirection } from '../gestures.ts'
import {
  addTimeSpent,
  crossedAlert,
  elapsedTick,
  gradeSession,
  type MockSession,
  parseSession,
  pruneSession,
} from '../mock.ts'
import {
  buildDailySession,
  buildReviewQueue,
  createRng,
  generateMockExam,
  nextReviewTime,
  recentExamQuestionIds,
  recordAttempt,
  summarizeMockExam,
  undoAttempt,
} from '../srs.ts'
import {
  type AppState,
  BACKUP_KEY,
  emptyState,
  LEGACY_FLASHCARD_KEY,
  loadState,
  loadStateWithReport,
  mergeStates,
  parseExport,
  serializeState,
  STORAGE_KEY,
  type StorageLike,
  summarizeMerge,
} from '../storage.ts'
import { daysUntil, formatDday, parseLocalDate, toLocalDate } from '../studyPlan.ts'
import { findRelatedFlashcards, normalizeTag } from '../tags.ts'

// 날짜 계산은 현지 시각 기준이므로 시간대와 관계없이 같은 결과가 나오도록 현지 시각으로 만든다.
const NOW = new Date(2026, 2, 1, 10, 0)
const at = (day: number, hour = 0) => new Date(2026, 2, day, hour)
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

class MemoryStorage implements StorageLike {
  data = new Map<string, string>()
  getItem = (key: string) => this.data.get(key) ?? null
  setItem = (key: string, value: string) => void this.data.set(key, value)
  removeItem = (key: string) => void this.data.delete(key)
}

const byId = new Map(QUESTIONS.map((q) => [q.id, q]))
const get = (id: string): Question => byId.get(id)!

describe('시험일', () => {
  it('실제로 있는 날짜만 읽는다', () => {
    expect(parseLocalDate('2026-03-01')).toEqual(at(1))
    for (const bad of ['2026-02-30', '2026-3-1', '2026-13-01', '', '내일']) {
      expect(parseLocalDate(bad), bad).toBeNull()
    }
    expect(toLocalDate(NOW)).toBe('2026-03-01')
  })

  it('시각과 관계없이 날짜로만 남은 날을 센다', () => {
    expect(daysUntil('2026-03-25', new Date(2026, 2, 1, 23, 59))).toBe(24)
    expect(formatDday('2026-03-25', NOW)).toBe('시험 D-24')
    expect(formatDday('2026-03-01', NOW)).toBe('시험 D-DAY')
    expect(formatDday('2026-02-28', NOW)).toContain('지났')
    expect(formatDday(undefined, NOW)).toBe('시험일 설정')
  })

  it('다음 복습이 시험 전날 0시를 넘지 않는다', () => {
    const exam = '2026-03-10'
    expect(nextReviewTime(5, NOW, exam)).toBe(at(9).toISOString())
    expect(nextReviewTime(1, NOW, exam)).toBe(new Date(NOW.getTime() + DAY).toISOString())
  })

  it('시험이 코앞이면 10분을 띄우고, 지났거나 당일이면 압축하지 않는다', () => {
    const min = new Date(NOW.getTime() + 10 * MINUTE).toISOString()
    expect(nextReviewTime(3, NOW, '2026-03-02')).toBe(min)
    const plain = nextReviewTime(3, NOW)
    for (const exam of ['2026-03-01', '2026-02-01', '잘못된 값']) {
      expect(nextReviewTime(3, NOW, exam), exam).toBe(plain)
    }
  })

  it('recordAttempt에 시험일을 넘기면 간격만 줄고 박스는 그대로 오른다', () => {
    const before = { ...recordAttempt(undefined, 'q', 'correct', NOW), box: 4 }
    const p = recordAttempt(before, 'q', 'correct', NOW, '2026-03-05')
    expect(p).toMatchObject({ box: 5, nextReviewAt: at(4).toISOString() })
  })
})

describe('새 문제 영역 균형', () => {
  it('네 영역을 번갈아 놓고 빠지는 문제가 없다', () => {
    const queue = buildReviewQueue(QUESTIONS, {}, { now: NOW })
    const order = CATEGORIES.map((c) => c.id)
    expect(queue.slice(0, 8).map((q) => q.category)).toEqual([...order, ...order])
    expect(new Set(queue)).toEqual(new Set(QUESTIONS))
    expect(queue).toHaveLength(QUESTIONS.length)
  })
})

describe('buildDailySession', () => {
  const plan = { dailyLimit: 5 }
  const solve = (ids: string[], when: Date, result: 'correct' | 'wrong' = 'correct') =>
    Object.fromEntries(ids.map((id) => [id, recordAttempt(undefined, id, result, when)]))
  const ids = QUESTIONS.slice(0, 5).map((q) => q.id)

  it('계획이 없으면 하루 15문항이다', () => {
    const s = buildDailySession(QUESTIONS, {}, undefined, NOW)
    expect(s).toMatchObject({ done: 0, goal: 15, completed: false })
    expect(s.today).toHaveLength(15)
    expect(s.queue).toHaveLength(QUESTIONS.length)
  })

  it('오늘 푼 문제만 세고 남은 만큼만 고른다', () => {
    const progress = { ...solve(ids.slice(0, 2), NOW), ...solve(ids.slice(2, 3), at(1, -5)) }
    const s = buildDailySession(QUESTIONS, progress, plan, NOW)
    expect(s.done).toBe(2)
    expect(s.today).toHaveLength(3)
  })

  it('오늘 틀린 문제는 복습 시점이 되어야 다시 나오고 남은 목표를 줄이지 않는다', () => {
    const progress = solve(ids.slice(0, 1), NOW, 'wrong')
    const soon = buildDailySession(QUESTIONS, progress, plan, new Date(NOW.getTime() + MINUTE))
    expect(soon.today.map((q) => q.id)).not.toContain(ids[0])
    const later = buildDailySession(QUESTIONS, progress, plan, new Date(NOW.getTime() + 11 * MINUTE))
    expect(later.today[0]!.id).toBe(ids[0])
    expect(later.today).toHaveLength(5)
  })

  it('목표를 채우면 빈 목록과 함께 완료로 알리고, 다음 날 다시 시작한다', () => {
    const progress = solve(ids, NOW)
    const s = buildDailySession(QUESTIONS, progress, plan, NOW)
    expect(s).toMatchObject({ done: 5, completed: true, today: [] })
    expect(s.queue.length).toBeGreaterThan(0)
    expect(buildDailySession(QUESTIONS, progress, plan, at(2, 9))).toMatchObject({ done: 0, completed: false })
  })

  it('0이면 제한이 없다', () => {
    const s = buildDailySession(QUESTIONS, solve(ids, NOW), { dailyLimit: 0 }, NOW)
    expect(s).toMatchObject({ done: 5, completed: false })
    expect(s.today).toEqual(s.queue)
  })
})

describe('암기 카드 복습', () => {
  it('평가에 따라 박스와 다음 복습 시각을 정한다', () => {
    const known = rateFlashcard(undefined, 'known', NOW)
    expect(known).toMatchObject({ box: 1, nextReviewAt: new Date(NOW.getTime() + DAY).toISOString() })
    expect(rateFlashcard(known, 'known', NOW).box).toBe(2)
    expect(rateFlashcard({ ...known, box: 5 }, 'known', NOW).box).toBe(5)
    expect(rateFlashcard({ ...known, box: 4 }, 'unsure', NOW)).toMatchObject({
      box: 1,
      nextReviewAt: new Date(NOW.getTime() + DAY).toISOString(),
    })
    const unknown = rateFlashcard({ ...known, box: 4 }, 'unknown', NOW)
    expect(unknown).toMatchObject({
      box: 0,
      nextReviewAt: new Date(NOW.getTime() + 10 * MINUTE).toISOString(),
    })
    expect(isCardDue(unknown, NOW)).toBe(false)
    expect(isCardDue(unknown, new Date(NOW.getTime() + 10 * MINUTE))).toBe(true)
    expect(isCardDue(undefined, NOW)).toBe(false)
  })

  it('예전 상태 값만 옮기고 잘못된 값은 버린다', () => {
    const cards = migrateLegacyCards('{"a":"known","b":"unsure","c":"unknown","d":"?","e":1}', NOW)
    expect(Object.entries(cards).map(([id, p]) => [id, p.status, p.box])).toEqual([
      ['a', 'known', 1],
      ['b', 'unsure', 1],
      ['c', 'unknown', 0],
    ])
    for (const raw of [null, '{x', '3', 'null']) expect(migrateLegacyCards(raw, NOW)).toEqual({})
  })
})

describe('백업 스키마 v2', () => {
  let storage: MemoryStorage
  beforeEach(() => {
    storage = new MemoryStorage()
  })
  const progress = { 'sql-01': recordAttempt(undefined, 'sql-01', 'correct', NOW) }
  const exam = summarizeMockExam({
    id: 'e1',
    startedAt: NOW,
    completedAt: NOW,
    questions: generateMockExam(QUESTIONS, createRng(1)),
    answers: [],
  })
  const v1 = JSON.stringify({
    app: 'exam-trainer',
    version: 1,
    exportedAt: NOW.toISOString(),
    progress,
    customQuestions: [],
    mockExams: [exam],
  })
  const full: AppState = {
    ...emptyState(),
    progress,
    mockExams: [exam],
    flashcards: { 'card-db-01': rateFlashcard(undefined, 'known', NOW) },
    studyPlan: { examDate: '2026-04-18', dailyLimit: 10 },
  }

  it('v1 파일을 손실 없이 읽는다', () => {
    expect(parseExport(v1)).toEqual({ ok: true, state: { ...emptyState(), progress, mockExams: [exam] } })
  })

  it('저장된 v1 상태와 예전 카드 키를 한 번에 옮기고 예전 키를 지운다', () => {
    storage.setItem(STORAGE_KEY, v1)
    storage.setItem(LEGACY_FLASHCARD_KEY, '{"card-db-01":"known"}')
    const { state, report } = loadStateWithReport(storage)
    expect(report).toBeNull()
    expect(state.progress).toEqual(progress)
    expect(state.mockExams).toEqual([exam])
    expect(state.flashcards['card-db-01']).toMatchObject({ status: 'known', box: 1 })
    expect(storage.getItem(LEGACY_FLASHCARD_KEY)).toBeNull()
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).version).toBe(2)
    expect(loadState(storage)).toEqual(state)
  })

  it('문제를 풀지 않고 카드만 본 사용자의 상태도 옮긴다', () => {
    storage.setItem(LEGACY_FLASHCARD_KEY, '{"card-db-01":"unsure"}')
    expect(loadState(storage).flashcards['card-db-01']!.status).toBe('unsure')
  })

  it('저장하지 못하면 예전 카드 키를 남겨 둔다', () => {
    storage.setItem(LEGACY_FLASHCARD_KEY, '{"card-db-01":"known"}')
    const full: StorageLike = {
      ...storage,
      getItem: storage.getItem,
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: storage.removeItem,
    }
    expect(loadState(full).flashcards['card-db-01']!.status).toBe('known')
    expect(storage.getItem(LEGACY_FLASHCARD_KEY)).not.toBeNull()
  })

  it('이미 새 형식으로 평가한 카드를 예전 상태로 덮지 않는다', () => {
    storage.setItem(STORAGE_KEY, serializeState(full))
    storage.setItem(LEGACY_FLASHCARD_KEY, '{"card-db-01":"unknown","card-db-02":"known"}')
    const { flashcards } = loadState(storage)
    expect(flashcards['card-db-01']).toEqual(full.flashcards['card-db-01'])
    expect(flashcards['card-db-02']!.status).toBe('known')
  })

  it('손상된 v1도 유효한 항목을 살린다', () => {
    const file = JSON.parse(v1)
    file.progress['sql-02'] = { broken: true }
    storage.setItem(STORAGE_KEY, JSON.stringify(file))
    const { state, report } = loadStateWithReport(storage)
    expect(state.progress).toEqual(progress)
    expect(report).toMatchObject({ recovered: 2, quarantined: 1, unreadable: false })
    expect(storage.getItem(BACKUP_KEY)).toBe(JSON.stringify(file))
  })

  it('카드와 학습 계획을 왕복 변환하고, 잘못된 값만 격리한다', () => {
    expect(parseExport(serializeState(full))).toEqual({ ok: true, state: full })
    const file = JSON.parse(serializeState(full))
    file.flashcards['card-db-02'] = { ...file.flashcards['card-db-01'], box: 6 }
    file.studyPlan.examDate = '2026-02-30'
    expect(parseExport(JSON.stringify(file)).ok).toBe(false)
    storage.setItem(STORAGE_KEY, JSON.stringify(file))
    const { state, report } = loadStateWithReport(storage)
    expect(state).toEqual({ ...full, studyPlan: undefined })
    expect(report).toMatchObject({ recovered: 3, quarantined: 2 })
  })

  it('카드는 최근 평가를, 학습 계획은 이 기기의 값을 우선한다', () => {
    const newer = rateFlashcard(undefined, 'unknown', at(2))
    const incoming: AppState = {
      ...emptyState(),
      flashcards: { 'card-db-01': newer, 'card-db-02': newer },
      studyPlan: { dailyLimit: 20 },
    }
    const merged = mergeStates(full, incoming)
    expect(merged.flashcards).toEqual(incoming.flashcards)
    expect(merged.studyPlan).toEqual(full.studyPlan)
    expect(summarizeMerge(full, incoming)).toMatchObject({ cardsAdded: 1, cardsUpdated: 1, planImported: false })
    expect(mergeStates(incoming, full).flashcards['card-db-01']).toEqual(newer)
    expect(mergeStates(emptyState(), incoming).studyPlan).toEqual({ dailyLimit: 20 })
    expect(summarizeMerge(emptyState(), incoming).planImported).toBe(true)
  })

  it('옮겨 온 예전 카드 상태는 실제 평가 기록을 이기지 못한다', () => {
    const legacy = { ...emptyState(), flashcards: migrateLegacyCards('{"card-db-01":"unknown"}', at(9)) }
    expect(mergeStates(legacy, full).flashcards).toEqual(full.flashcards)
    expect(mergeStates(full, legacy).flashcards).toEqual(full.flashcards)
  })
})

describe('bookmarkUpdatedAt 분리', () => {
  const only = (p: QuestionProgress): AppState => ({ ...emptyState(), progress: { q: p } })
  const base = recordAttempt(undefined, 'q', 'correct', NOW)

  it('다른 기기에서 나중에 메모만 써도 북마크가 풀리지 않는다', () => {
    const marked = { ...base, bookmarked: true, bookmarkUpdatedAt: at(2).toISOString() }
    const noted = { ...base, note: '메모', metaUpdatedAt: at(5).toISOString() }
    for (const merged of [mergeStates(only(marked), only(noted)), mergeStates(only(noted), only(marked))]) {
      expect(merged.progress.q).toMatchObject({
        bookmarked: true,
        note: '메모',
        bookmarkUpdatedAt: at(2).toISOString(),
        metaUpdatedAt: at(5).toISOString(),
      })
    }
  })

  it('시도를 취소해도 그 뒤에 바꾼 북마크는 남는다', () => {
    const tried = {
      ...recordAttempt(base, 'q', 'wrong', at(2)),
      bookmarked: true,
      bookmarkUpdatedAt: at(3).toISOString(),
    }
    expect(undoAttempt(tried, base)).toEqual({
      ...base,
      bookmarked: true,
      bookmarkUpdatedAt: at(3).toISOString(),
    })
  })

  it('잘못된 시각은 거부한다', () => {
    const bad = only({ ...base, questionId: 'q', bookmarkUpdatedAt: '오늘' })
    expect(parseExport(serializeState(bad)).ok).toBe(false)
  })
})

describe('모의고사 중복 줄이기', () => {
  const overlap = (a: Question[], b: Question[]) => a.filter((q) => b.includes(q)).length
  const record = (id: string, questions: Question[], when: Date) =>
    summarizeMockExam({ id, startedAt: when, completedAt: when, questions, answers: [] })

  it('연속으로 응시해도 직전 시험과 겹치지 않고 영역 비율을 지킨다', () => {
    for (let seed = 0; seed < 30; seed++) {
      const rng = createRng(seed)
      const exams: ReturnType<typeof record>[] = []
      let previous: Question[] = []
      for (let n = 1; n <= 5; n++) {
        const exam = generateMockExam(QUESTIONS, { rng, recentQuestionIds: recentExamQuestionIds(exams) })
        expect(overlap(exam, previous)).toBe(0)
        expect(new Set(exam).size).toBe(20)
        for (const c of CATEGORIES) {
          expect(exam.filter((q) => q.category === c.id)).toHaveLength(c.examCount)
        }
        exams.push(record(`e${n}`, exam, at(n)))
        previous = exam
      }
    }
  })

  it('최근 두 번의 시험만 최근 순서로 모은다', () => {
    const [a, b, c] = [QUESTIONS.slice(0, 1), QUESTIONS.slice(1, 2), QUESTIONS.slice(2, 3)] as const
    const exams = [record('b', b, at(2)), record('c', c, at(3)), record('a', a, at(1))]
    expect(recentExamQuestionIds(exams)).toEqual([c[0]!.id, b[0]!.id])
  })

  it('난수 함수를 직접 넘기는 예전 호출도 같은 결과를 낸다', () => {
    expect(generateMockExam(QUESTIONS, createRng(7))).toEqual(
      generateMockExam(QUESTIONS, { rng: createRng(7) }),
    )
  })
})

describe('문항별 시간과 응시 상태', () => {
  const session: MockSession = {
    id: 'exam-1',
    startedAt: NOW.toISOString(),
    limitSec: null,
    questionIds: ['net-01', 'net-02', 'net-03'],
    answers: {},
    flags: ['net-01'],
    current: 2,
  }

  it('화면이 가려졌거나 멈췄던 시간은 더하지 않는다', () => {
    expect(elapsedTick(0, 1000, true)).toBe(1)
    expect(elapsedTick(0, 1000, false)).toBe(0)
    expect(elapsedTick(0, 3_600_000, true)).toBe(2)
    expect(elapsedTick(1000, 0, true)).toBe(0)
  })

  it('누적한 시간을 반올림해 기록에 남기고, 재지 않은 문항은 비워 둔다', () => {
    const timed = addTimeSpent(addTimeSpent(session, 'net-01', 1.4), 'net-01', 1.4)
    const { record } = gradeSession(timed, byId, {}, NOW)
    expect(record.answers.map((a) => a.timeSpentSec)).toEqual([3, undefined, undefined])
    const state = { ...emptyState(), mockExams: [record] }
    expect(parseExport(serializeState(state)).ok).toBe(true)
  })

  it('저장된 시간 중 잘못된 값만 버린다', () => {
    const raw = JSON.stringify({ ...session, timeSpentSec: { 'net-01': 3.5, 'net-02': -1, 'net-03': 'x' } })
    expect(parseSession(raw)).toEqual({ ...session, timeSpentSec: { 'net-01': 3.5 } })
    expect(parseSession(JSON.stringify(session))).toEqual(session)
  })

  it('응시 중에 지운 문제를 빼고 보던 위치를 지킨다', () => {
    expect(pruneSession(session, byId)).toBe(session)
    expect(pruneSession(session, new Set(['net-02', 'net-03']))).toMatchObject({
      questionIds: ['net-02', 'net-03'],
      flags: [],
      current: 1,
    })
    expect(pruneSession(session, new Set(['net-01', 'net-02']))!.current).toBe(1)
    expect(pruneSession(session, new Set())).toBeNull()
  })

  it('10분과 5분을 지날 때만 한 번씩 알린다', () => {
    expect(crossedAlert(601, 600)).toBe(600)
    expect(crossedAlert(600, 599)).toBeUndefined()
    expect(crossedAlert(300.5, 299.5)).toBe(300)
    expect(crossedAlert(900, 200)).toBe(300)
    expect(crossedAlert(900, -1)).toBeUndefined()
  })
})

describe('관련 암기 카드', () => {
  const related = (id: string, limit?: number) =>
    findRelatedFlashcards(get(id), FLASHCARDS, limit).map((c) => c.id)

  it('표기가 다른 태그를 같은 주제로 본다', () => {
    expect(normalizeTag('격리 수준')).toBe(normalizeTag('격리수준'))
    expect(normalizeTag('SYN Flooding')).toBe(normalizeTag('dos'))
    expect(normalizeTag('Group By')).toBe(normalizeTag('SELECT'))
  })

  it('같은 주제의 카드를 찾고 개수를 제한한다', () => {
    expect(related('sql-01')).toEqual(['card-db-01'])
    expect(related('prog-c-07')).toEqual(['card-prog-02', 'card-prog-03'])
    expect(related('sec-02')).toEqual(['card-net-09'])
    expect(related('db-03')).toEqual(['card-db-07', 'card-db-08', 'card-db-13'])
    expect(related('prog-c-06', 1)).toHaveLength(1)
  })

  it('언어가 다르거나 맞는 태그가 없으면 보여 주지 않는다', () => {
    expect(related('prog-py-05')).toEqual([])
    expect(related('sw-11')).toEqual([])
  })
})

describe('swipeDirection', () => {
  it('가로로 60px 넘게, 세로로 40px 미만 움직였을 때만 인정한다', () => {
    expect(swipeDirection(-61, 0)).toBe('left')
    expect(swipeDirection(61, -39)).toBe('right')
    expect(swipeDirection(60, 0)).toBeNull()
    expect(swipeDirection(-200, 40)).toBeNull()
  })
})
