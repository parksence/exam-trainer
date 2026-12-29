import { beforeEach, describe, expect, it } from 'vitest'
import { QUESTIONS } from '../../data/questions/index.ts'
import { createRng, generateMockExam, recordAttempt, summarizeMockExam } from '../srs.ts'
import {
  addCustomQuestion,
  type AppState,
  BACKUP_KEY,
  type CustomQuestionDraft,
  deleteCustomQuestion,
  emptyState,
  loadState,
  mergeStates,
  parseExport,
  saveState,
  serializeState,
  STORAGE_KEY,
  type StorageLike,
  updateCustomQuestion,
  validateQuestion,
} from '../storage.ts'

const NOW = new Date('2026-03-01T00:00:00.000Z')

class MemoryStorage implements StorageLike {
  data = new Map<string, string>()
  getItem = (key: string) => this.data.get(key) ?? null
  setItem = (key: string, value: string) => void this.data.set(key, value)
  removeItem = (key: string) => void this.data.delete(key)
}

const draft: CustomQuestionDraft = {
  category: 'sw-engineering',
  subcategory: 'testing',
  type: 'short-answer',
  difficulty: 1,
  title: '내 문제',
  prompt: '지문',
  answers: ['정답'],
  matchMode: 'normalized-text',
  hints: ['힌트 1', '힌트 2'],
  explanation: '해설',
  tags: [],
}

function sampleState(): AppState {
  const { state, question } = addCustomQuestion(emptyState(), draft, NOW)
  const questions = generateMockExam(QUESTIONS, createRng(1))
  return {
    ...state,
    progress: {
      'sql-01': recordAttempt(undefined, 'sql-01', 'correct', NOW),
      [question.id]: recordAttempt(undefined, question.id, 'wrong', NOW),
    },
    mockExams: [
      summarizeMockExam({ id: 'exam-1', startedAt: NOW, completedAt: NOW, questions, answers: [] }),
    ],
  }
}

/** 내보낸 파일의 일부를 바꿔 다시 문자열로 만든다. */
function tamper(change: (file: any) => void): string {
  const file = JSON.parse(serializeState(sampleState(), NOW))
  change(file)
  return JSON.stringify(file)
}

const errorsOf = (json: string): string[] => {
  const result = parseExport(json)
  return result.ok ? [] : result.errors
}

describe('저장과 불러오기', () => {
  let storage: MemoryStorage
  beforeEach(() => {
    storage = new MemoryStorage()
  })

  it('저장한 상태를 그대로 불러온다', () => {
    const state = sampleState()
    expect(saveState(state, storage)).toBe(true)
    expect(loadState(storage)).toEqual(state)
  })

  it('저장된 값이 없으면 빈 상태이다', () => {
    expect(loadState(storage)).toEqual(emptyState())
  })

  it('손상된 데이터는 백업하고 빈 상태로 시작한다', () => {
    storage.setItem(STORAGE_KEY, '{broken')
    expect(loadState(storage)).toEqual(emptyState())
    expect(storage.getItem(BACKUP_KEY)).toBe('{broken')
  })

  it('저장소가 예외를 던져도 앱이 멈추지 않는다', () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {},
    }
    expect(loadState(blocked)).toEqual(emptyState())
    expect(saveState(emptyState(), blocked)).toBe(false)
  })
})

describe('parseExport', () => {
  it('정상 파일을 왕복 변환한다', () => {
    const state = sampleState()
    expect(parseExport(serializeState(state, NOW))).toEqual({ ok: true, state })
  })

  it('JSON이 아니거나 다른 앱의 파일이면 거부한다', () => {
    expect(errorsOf('hello')).toEqual(['JSON 형식이 아닙니다'])
    for (const json of ['null', '[]', '{}', '{"app":"other"}']) {
      expect(errorsOf(json), json).toEqual(['이 앱에서 내보낸 파일이 아닙니다'])
    }
  })

  it('지원하지 않는 버전을 거부한다', () => {
    expect(errorsOf(tamper((f) => (f.version = 99)))[0]).toContain('99')
    expect(errorsOf(tamper((f) => delete f.version))).toHaveLength(1)
  })

  it.each<[string, (file: any) => void]>([
    ['progress 누락', (f) => delete f.progress],
    ['mockExams 형식', (f) => (f.mockExams = {})],
    ['box 범위', (f) => (f.progress['sql-01'].box = 6)],
    ['정답 수가 시도 수보다 큼', (f) => (f.progress['sql-01'].correctCount = 9)],
    ['날짜 형식', (f) => (f.progress['sql-01'].nextReviewAt = '내일')],
    ['questionId와 키 불일치', (f) => (f.progress['sql-01'].questionId = 'sql-02')],
    ['커스텀 문제의 빈 정답', (f) => (f.customQuestions[0].answers = [])],
    ['커스텀 문제가 builtin으로 위장', (f) => (f.customQuestions[0].source = 'builtin')],
    ['커스텀 문제 id 중복', (f) => f.customQuestions.push(f.customQuestions[0])],
    ['점수 범위', (f) => (f.mockExams[0].score = 120)],
    ['영역 점수 누락', (f) => delete f.mockExams[0].categoryScores['sql-db']],
  ])('잘못된 값을 거부한다: %s', (_name, change) => {
    expect(errorsOf(tamper(change)).length).toBeGreaterThan(0)
  })

  it('__proto__ 키를 거부한다', () => {
    const json = serializeState(emptyState(), NOW).replace('"progress": {}', '"progress": {"__proto__": {}}')
    expect(errorsOf(json).length).toBeGreaterThan(0)
  })
})

describe('mergeStates', () => {
  it('진도는 최근 기록을 쓰고 목록은 id로 합친다', () => {
    const newer = new Date(NOW.getTime() + 1000)
    const base = emptyState()
    const current: AppState = {
      ...base,
      progress: {
        a: recordAttempt(undefined, 'a', 'correct', newer),
        b: recordAttempt(undefined, 'b', 'correct', NOW),
      },
    }
    const incoming: AppState = {
      ...sampleState(),
      progress: {
        a: recordAttempt(undefined, 'a', 'wrong', NOW),
        b: recordAttempt(undefined, 'b', 'wrong', newer),
        c: recordAttempt(undefined, 'c', 'wrong', NOW),
      },
    }
    const merged = mergeStates(current, incoming)
    expect(merged.progress.a!.lastResult).toBe('correct')
    expect(merged.progress.b!.lastResult).toBe('wrong')
    expect(Object.keys(merged.progress)).toEqual(['a', 'b', 'c'])
    expect(mergeStates(merged, incoming).mockExams).toHaveLength(1)
    expect(mergeStates(merged, incoming).customQuestions).toHaveLength(1)
  })
})

describe('커스텀 문제', () => {
  it('추가하면 id, source, createdAt을 채운다', () => {
    const { state, question } = addCustomQuestion(emptyState(), draft, NOW)
    expect(question).toMatchObject({ source: 'custom', createdAt: NOW.toISOString() })
    expect(question.id).toMatch(/^custom-/)
    expect(state.customQuestions).toEqual([question])
  })

  it('잘못된 문제는 추가하거나 수정할 수 없다', () => {
    expect(() => addCustomQuestion(emptyState(), { ...draft, answers: [' '] })).toThrow('answers')
    const { state, question } = addCustomQuestion(emptyState(), draft)
    expect(() => updateCustomQuestion(state, question.id, { title: '' })).toThrow('title')
    expect(() => updateCustomQuestion(state, 'custom-none', {})).toThrow('찾을 수 없습니다')
  })

  it('수정해도 id와 생성일은 그대로이다', () => {
    const { state, question } = addCustomQuestion(emptyState(), draft, NOW)
    const updated = updateCustomQuestion(state, question.id, { title: '새 제목' }).customQuestions[0]
    expect(updated).toEqual({ ...question, title: '새 제목' })
  })

  it('삭제하면 진도도 함께 지운다', () => {
    const state = sampleState()
    const id = state.customQuestions[0]!.id
    const next = deleteCustomQuestion(state, id)
    expect(next.customQuestions).toEqual([])
    expect(Object.keys(next.progress)).toEqual(['sql-01'])
    expect(state.progress[id]).toBeDefined()
  })
})

describe('validateQuestion', () => {
  const base = QUESTIONS[0]!

  it('내장 문제는 모두 유효하다', () => {
    for (const question of QUESTIONS) expect(validateQuestion(question), question.id).toEqual([])
  })

  it('영역과 맞지 않는 세부 과목, 코드 누락, 범위를 벗어난 줄 번호를 찾는다', () => {
    expect(validateQuestion({ ...base, subcategory: 'sql' })).toHaveLength(1)
    expect(validateQuestion({ ...base, code: undefined }).join()).toContain('code가 필요')
    const traceSteps = [{ line: 999, title: 't', state: 's' }]
    expect(validateQuestion({ ...base, traceSteps }).join()).toContain('traceSteps[0]')
  })
})
