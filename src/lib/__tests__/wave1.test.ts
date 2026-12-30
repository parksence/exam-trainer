import { beforeEach, describe, expect, it } from 'vitest'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { QuestionProgress } from '../../types/exam.ts'
import { formatStamp, recoveryMessage } from '../format.ts'
import { DEFAULT_FILTERS } from '../practice.ts'
import {
  clearPracticeSession,
  loadPracticeSession,
  parsePracticeSession,
  PRACTICE_KEY,
  saveDraft,
  savePosition,
} from '../practiceSession.ts'
import { createRng, generateMockExam, recordAttempt, summarizeMockExam, undoAttempt } from '../srs.ts'
import {
  addCustomQuestion,
  type AppState,
  BACKUP_KEY,
  clearRecovery,
  emptyState,
  LAST_BACKUP_KEY,
  loadState,
  loadStateWithReport,
  mergeStates,
  parseExport,
  readLastBackupAt,
  REPORT_KEY,
  saveState,
  serializeState,
  STORAGE_KEY,
  type StorageLike,
  summarizeMerge,
  writeLastBackupAt,
} from '../storage.ts'
import { resolveDark } from '../theme.ts'

const T1 = new Date('2026-03-01T00:00:00.000Z')
const T2 = new Date('2026-03-02T00:00:00.000Z')
const T3 = new Date('2026-03-03T00:00:00.000Z')

class MemoryStorage implements StorageLike {
  data = new Map<string, string>()
  getItem = (key: string) => this.data.get(key) ?? null
  setItem = (key: string, value: string) => void this.data.set(key, value)
  removeItem = (key: string) => void this.data.delete(key)
}

const blocked: StorageLike = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
}

const exam = (id: string, at = T1) =>
  summarizeMockExam({
    id,
    startedAt: at,
    completedAt: at,
    questions: generateMockExam(QUESTIONS, createRng(1)),
    answers: [],
  })

function withCustom(state: AppState, title: string): AppState {
  return addCustomQuestion(
    state,
    {
      category: 'sw-engineering',
      subcategory: 'testing',
      type: 'short-answer',
      difficulty: 1,
      title,
      prompt: '지문',
      answers: ['정답'],
      matchMode: 'normalized-text',
      hints: ['힌트 1', '힌트 2'],
      explanation: '해설',
      tags: [],
    },
    T1,
  ).state
}

const attempt = (id: string, result: 'correct' | 'wrong', at: Date, extra: Partial<QuestionProgress> = {}) => ({
  ...recordAttempt(undefined, id, result, at),
  ...extra,
})

const only = (p: QuestionProgress): AppState => ({ ...emptyState(), progress: { [p.questionId]: p } })

describe('손상 데이터 부분 복구', () => {
  let storage: MemoryStorage
  const good: AppState = {
    ...withCustom(withCustom(emptyState(), '가'), '나'),
    progress: { 'sql-01': attempt('sql-01', 'correct', T1), 'net-01': attempt('net-01', 'wrong', T1) },
    mockExams: [exam('e1'), exam('e2')],
  }
  const corrupt = (change: (file: any) => void): string => {
    const file = JSON.parse(serializeState(good, T1))
    change(file)
    const raw = JSON.stringify(file)
    storage.setItem(STORAGE_KEY, raw)
    return raw
  }
  beforeEach(() => {
    storage = new MemoryStorage()
  })

  it('정상 데이터면 보고할 것이 없다', () => {
    saveState(good, storage)
    expect(loadStateWithReport(storage)).toEqual({ state: good, report: null })
    expect(storage.getItem(BACKUP_KEY)).toBeNull()
  })

  it.each<[string, (file: any) => void, (s: AppState) => AppState]>([
    [
      '진도',
      (f) => (f.progress['net-01'].box = 9),
      (s) => ({ ...s, progress: { 'sql-01': s.progress['sql-01']! } }),
    ],
    [
      '나만의 문제',
      (f) => (f.customQuestions[0].answers = []),
      (s) => ({ ...s, customQuestions: s.customQuestions.slice(1) }),
    ],
    [
      '모의고사',
      (f) => (f.mockExams[1].score = 'x'),
      (s) => ({ ...s, mockExams: s.mockExams.slice(0, 1) }),
    ],
  ])('%s 1건이 깨지면 그것만 격리한다', (_name, change, expected) => {
    const raw = corrupt(change)
    const { state, report } = loadStateWithReport(storage)
    expect(state).toEqual(expected(good))
    expect(report).toMatchObject({ recovered: 5, quarantined: 1, unreadable: false, original: raw, kept: true })
    expect(report!.errors.length).toBeGreaterThan(0)
    expect(storage.getItem(BACKUP_KEY)).toBe(raw)
  })

  it('목록 하나가 통째로 깨져도 나머지를 살린다', () => {
    corrupt((f) => (f.progress = 'x'))
    const { state, report } = loadStateWithReport(storage)
    expect(state).toEqual({ ...good, progress: {} })
    expect(report).toMatchObject({ recovered: 4, quarantined: 1 })
  })

  it('오류가 여러 개인 항목도 1건으로 세고, 중복 id는 하나만 남긴다', () => {
    corrupt((f) => {
      Object.assign(f.progress['net-01'], { box: 9, lastResult: '?', bookmarked: 1 })
      f.customQuestions[1].id = f.customQuestions[0].id
    })
    const { state, report } = loadStateWithReport(storage)
    expect(report).toMatchObject({ recovered: 4, quarantined: 2 })
    expect(state.customQuestions).toEqual([good.customQuestions[0]])
  })

  it('JSON이 깨졌거나 버전이 다르면 원본만 보관한다', () => {
    storage.setItem(STORAGE_KEY, '{broken')
    expect(loadStateWithReport(storage)).toMatchObject({
      state: emptyState(),
      report: { recovered: 0, unreadable: true, original: '{broken' },
    })
    const raw = corrupt((f) => (f.version = 99))
    expect(loadStateWithReport(storage)).toMatchObject({
      state: emptyState(),
      report: { unreadable: true, original: raw },
    })
  })

  it('되살린 상태를 저장한 뒤에도 지울 때까지 계속 안내한다', () => {
    const raw = corrupt((f) => (f.progress['net-01'].box = 9))
    const first = loadStateWithReport(storage)
    saveState(first.state, storage)
    expect(loadStateWithReport(storage)).toEqual(first)
    expect(first.report!.original).toBe(raw)
    clearRecovery(storage)
    expect(loadStateWithReport(storage)).toEqual({ state: first.state, report: null })
    expect(storage.getItem(REPORT_KEY)).toBeNull()
  })

  it('요약이 없는 예전 백업도 원본을 안내한다', () => {
    saveState(good, storage)
    storage.setItem(BACKUP_KEY, '{old')
    expect(loadStateWithReport(storage)).toMatchObject({
      state: good,
      report: { unreadable: true, original: '{old', kept: true },
    })
  })

  it('원본을 보관할 공간이 없어도 복구하고 그 사실을 알린다', () => {
    const raw = corrupt((f) => (f.progress['net-01'].box = 9))
    const full: StorageLike = { ...blocked, getItem: storage.getItem }
    const { state, report } = loadStateWithReport(full)
    expect(Object.keys(state.progress)).toEqual(['sql-01'])
    expect(report).toMatchObject({ kept: false, original: raw })
  })

  it('저장소가 막혀 있으면 빈 상태로 시작한다', () => {
    expect(loadStateWithReport(blocked)).toEqual({ state: emptyState(), report: null })
    expect(() => clearRecovery(blocked)).not.toThrow()
  })

  it('안내 문구에 복구와 격리 건수를 쓴다', () => {
    expect(recoveryMessage({ recovered: 5, quarantined: 2, unreadable: false })).toBe(
      '일부 저장 데이터가 손상되어 5건을 복구하고 2건을 격리했습니다.',
    )
    expect(recoveryMessage({ recovered: 0, quarantined: 1, unreadable: true })).toContain('원본')
  })
})

describe('마지막 백업 시각', () => {
  it('저장한 시각을 읽고, 없거나 잘못된 값이면 null이다', () => {
    const storage = new MemoryStorage()
    expect(readLastBackupAt(storage)).toBeNull()
    writeLastBackupAt(T1, storage)
    expect(readLastBackupAt(storage)).toBe(T1.toISOString())
    storage.setItem(LAST_BACKUP_KEY, '어제')
    expect(readLastBackupAt(storage)).toBeNull()
    expect(readLastBackupAt(blocked)).toBeNull()
    expect(writeLastBackupAt(T1, blocked)).toBe(T1.toISOString())
  })

  it('자릿수를 맞춘 현지 시각으로 쓴다', () => {
    expect(formatStamp(new Date(2026, 0, 5, 9, 7).toISOString())).toBe('2026-01-05 09:07')
  })
})

describe('메모와 북마크 병합', () => {
  const mergeOne = (a: QuestionProgress, b: QuestionProgress) =>
    mergeStates(only(a), only(b)).progress[a.questionId]!

  it('상대가 더 최근에 풀었어도 메모와 북마크를 잃지 않는다', () => {
    const mine = attempt('q', 'correct', T1, { bookmarked: true, note: '메모' })
    const theirs = attempt('q', 'wrong', T2)
    const expected = { ...theirs, bookmarked: true, note: '메모' }
    expect(mergeOne(mine, theirs)).toEqual(expected)
    expect(mergeOne(theirs, mine)).toEqual(expected)
  })

  it('북마크는 양쪽에 변경 시각이 있으면 최근 쪽, 한쪽이라도 없으면 남긴다', () => {
    const on = attempt('q', 'correct', T3, { bookmarked: true, bookmarkUpdatedAt: T1.toISOString() })
    const off = attempt('q', 'correct', T1, { bookmarked: false, bookmarkUpdatedAt: T2.toISOString() })
    expect(mergeOne(on, off)).toMatchObject({ bookmarked: false, lastAttemptAt: T3.toISOString() })
    expect(mergeOne(off, on).bookmarkUpdatedAt).toBe(T2.toISOString())
    const legacy = attempt('q', 'correct', T1, { bookmarked: true })
    expect(mergeOne(legacy, off).bookmarked).toBe(true)
    expect(mergeOne(off, legacy).bookmarked).toBe(true)
  })

  it('서로 다른 메모는 이어 붙이고, 같은 백업을 다시 합쳐도 늘어나지 않는다', () => {
    const a = attempt('q', 'correct', T1, { note: '가' })
    const b = attempt('q', 'correct', T2, { note: '나' })
    const once = mergeOne(a, b)
    expect(once.note).toBe('가\n---\n나')
    expect(mergeOne(once, b).note).toBe('가\n---\n나')
    expect(mergeOne(once, a).note).toBe('가\n---\n나')
    expect(mergeOne(a, { ...b, note: '가' }).note).toBe('가')
  })

  it('metaUpdatedAt을 내보내고 다시 읽을 수 있고, 잘못된 값은 거부한다', () => {
    const state = only(attempt('sql-01', 'correct', T1, { metaUpdatedAt: T2.toISOString() }))
    expect(parseExport(serializeState(state))).toEqual({ ok: true, state })
    const bad = only(attempt('sql-01', 'correct', T1, { metaUpdatedAt: '오늘' }))
    expect(parseExport(serializeState(bad)).ok).toBe(false)
  })
})

describe('summarizeMerge', () => {
  it('병합으로 바뀔 항목을 종류별로 센다', () => {
    const base = withCustom(emptyState(), '원래 제목')
    const current: AppState = {
      ...base,
      progress: {
        older: attempt('older', 'wrong', T1, { note: '유지' }),
        newer: attempt('newer', 'wrong', T3, { note: '내 메모' }),
      },
      mockExams: [exam('e1')],
    }
    const edited = { ...base.customQuestions[0]!, title: '바꾼 제목' }
    const incoming: AppState = {
      ...withCustom({ ...base, customQuestions: [edited] }, '새 문제'),
      progress: {
        older: attempt('older', 'correct', T2),
        newer: attempt('newer', 'correct', T1, { note: '다른 메모' }),
        added: attempt('added', 'correct', T1, { note: '새 메모', bookmarked: true }),
      },
      mockExams: [exam('e1'), exam('e2')],
    }
    expect(summarizeMerge(current, incoming)).toEqual({
      progressAdded: 1,
      progressUpdated: 1,
      bookmarksAdded: 1,
      bookmarksRemoved: 0,
      notesKept: 1,
      notesAdded: 1,
      notesCombined: 1,
      questionsAdded: 1,
      questionsUpdated: 1,
      examsAdded: 1,
      examsUpdated: 0,
      cardsAdded: 0,
      cardsUpdated: 0,
      planImported: false,
      activityDaysChanged: 0,
      pinsAdded: 0,
    })
  })

  it('이미 합친 백업을 다시 고르면 유지되는 메모 외에는 모두 0이다', () => {
    const incoming = only(attempt('q', 'correct', T1, { note: '메모' }))
    const merged = mergeStates(emptyState(), incoming)
    const { notesKept, ...changes } = summarizeMerge(merged, incoming)
    expect(notesKept).toBe(1)
    expect(Object.values(changes).every((n) => !n)).toBe(true)
  })
})

describe('undoAttempt', () => {
  it('시도 전 진도를 그대로 돌려주고, 처음 푼 문제면 기록을 없앤다', () => {
    const before = attempt('q', 'correct', T1, { bookmarked: true, note: '메모' })
    expect(undoAttempt(recordAttempt(before, 'q', 'wrong', T2), before)).toEqual(before)
    expect(undoAttempt(recordAttempt(undefined, 'q', 'wrong', T2), undefined)).toBeUndefined()
  })

  it('시도 뒤에 바꾼 북마크와 메모는 남긴다', () => {
    const meta = { bookmarked: true, note: '새 메모', metaUpdatedAt: T3.toISOString() }
    const first = { ...recordAttempt(undefined, 'q', 'wrong', T2), ...meta }
    expect(undoAttempt(first, undefined)).toMatchObject({ ...meta, attempts: 0 })
    const before = attempt('q', 'correct', T1, { note: '지운 메모' })
    const { note: _note, ...cleared } = recordAttempt(before, 'q', 'wrong', T2)
    const undone = undoAttempt({ ...cleared, metaUpdatedAt: T3.toISOString() }, before)!
    expect(undone).toMatchObject({ attempts: 1, box: before.box })
    expect(undone).not.toHaveProperty('note')
  })

  it('그사이 다른 시도가 기록되었으면 되돌리지 않는다', () => {
    const wrong = recordAttempt(undefined, 'q', 'wrong', T1)
    const later = recordAttempt(wrong, 'q', 'correct', T2)
    expect(undoAttempt(later, undefined)).toBe(later)
  })
})

describe('연습 임시 저장', () => {
  it('답안과 위치를 따로 저장하고 빈 답안은 지운다', () => {
    const storage = new MemoryStorage()
    const filters = { ...DEFAULT_FILTERS, mode: 'all' as const, category: 'sql-db' as const }
    saveDraft('sql-01', '답\n둘째 줄', storage)
    savePosition(filters, 'sql-01', storage)
    saveDraft('sql-02', 'x', storage)
    expect(loadPracticeSession(storage)).toEqual({
      drafts: { 'sql-01': '답\n둘째 줄', 'sql-02': 'x' },
      filters,
      questionId: 'sql-01',
    })
    saveDraft('sql-01', '', storage)
    savePosition(filters, undefined, storage)
    expect(loadPracticeSession(storage)).toEqual({ drafts: { 'sql-02': 'x' }, filters })
    clearPracticeSession(storage)
    expect(storage.getItem(PRACTICE_KEY)).toBeNull()
  })

  it('잘못된 값은 기본값으로 바꾼다', () => {
    const fallback = { drafts: {}, filters: DEFAULT_FILTERS }
    for (const raw of [null, '{x', '1', '[]', '{}', '{"drafts":null}']) {
      expect(parsePracticeSession(raw), String(raw)).toEqual(fallback)
    }
    const mismatched = { ...DEFAULT_FILTERS, category: 'programming', subcategory: 'sql' }
    const raw = JSON.stringify({ drafts: { a: 1, b: 'ok' }, filters: mismatched, questionId: 3 })
    expect(parsePracticeSession(raw)).toEqual({ drafts: { b: 'ok' }, filters: DEFAULT_FILTERS })
  })

  it('저장소가 막혀 있어도 멈추지 않는다', () => {
    expect(() => saveDraft('a', 'b', blocked)).not.toThrow()
    expect(() => clearPracticeSession(blocked)).not.toThrow()
    expect(loadPracticeSession(blocked).drafts).toEqual({})
  })
})

describe('resolveDark', () => {
  it('직접 고른 테마가 기기 설정보다 우선한다', () => {
    expect([null, 'dark', 'light', '?'].map((s) => resolveDark(s, true))).toEqual([true, true, false, true])
    expect([null, 'dark', 'light', '?'].map((s) => resolveDark(s, false))).toEqual([false, true, false, false])
  })
})

it('loadState는 되살린 상태만 돌려준다', () => {
  const storage = new MemoryStorage()
  storage.setItem(STORAGE_KEY, '{broken')
  expect(loadState(storage)).toEqual(emptyState())
})
