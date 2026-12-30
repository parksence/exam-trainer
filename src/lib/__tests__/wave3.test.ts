import { describe, expect, it } from 'vitest'
import { CHEATSHEETS } from '../../data/cheatsheets.ts'
import { FLASHCARDS } from '../../data/flashcards.ts'
import { CATEGORIES } from '../../data/categories.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { AttemptResult, ProgressMap, Question } from '../../types/exam.ts'
import { notesToPrint, sheetsToPrint } from '../cheatprint.ts'
import { EMPTY_FORM, toDraft, toForm, validateDraft } from '../customForm.ts'
import { evaluateRubric, gradeAnswer } from '../grading.ts'
import { buildPracticeList, DEFAULT_FILTERS } from '../practice.ts'
import { parsePracticeSession } from '../practiceSession.ts'
import { estimateScore, generateMockExam, recordAttempt, retention } from '../srs.ts'
import {
  emptyState,
  loadStateWithReport,
  mergeStates,
  parseExport,
  serializeState,
  STORAGE_KEY,
  summarizeMerge,
  validateQuestion,
} from '../storage.ts'
import { analyzeWeakTags, findRelatedFlashcards, hasTag, normalizeTag } from '../tags.ts'
import { checkStep, matchesValue, revealsOutput, varSteps } from '../trace.ts'

const NOW = new Date('2026-06-10T00:00:00.000Z')
const DAY = 24 * 60 * 60_000
const later = (days: number) => new Date(NOW.getTime() + days * DAY)
const find = (id: string): Question => QUESTIONS.find((q) => q.id === id)!
const attempts = (results: Record<string, AttemptResult>): ProgressMap =>
  Object.fromEntries(Object.entries(results).map(([id, r]) => [id, recordAttempt(undefined, id, r, NOW)]))

describe('문제 은행 구성', () => {
  it('영역별 문제 수와 자료 수를 갖춘다', () => {
    const counts = CATEGORIES.map((c) => QUESTIONS.filter((q) => q.category === c.id).length)
    expect(counts).toEqual([48, 25, 20, 25])
    expect(QUESTIONS.filter((q) => q.type === 'essay')).toHaveLength(6)
    expect(FLASHCARDS.length).toBeGreaterThanOrEqual(56)
  })

  it('모의고사 비율은 8:3:4:5 그대로이다', () => {
    const exam = generateMockExam(QUESTIONS)
    expect(CATEGORIES.map((c) => exam.filter((q) => q.category === c.id).length)).toEqual([8, 3, 4, 5])
  })
})

describe('약술형 채점', () => {
  const essay = find('db-07')

  it('키워드마다 포함 여부를 이름과 함께 돌려준다', () => {
    const result = evaluateRubric('중복 때문에 삽입 이상과 수정 이상이 생긴다', essay)
    expect(result.map((r) => r.matched)).toEqual([true, true, false, true, false])
    expect(result[0]!.label).toBe('데이터 중복 최소화')
  })

  it('이름이 없으면 첫 동의어를, 키워드 목록이 없으면 모범 답안을 쓴다', () => {
    expect(evaluateRubric('스텁', { answers: ['모범', '스텁|stub, 드라이버|driver'] })).toEqual([
      { label: '스텁', matched: true },
      { label: '드라이버', matched: false },
    ])
    expect(evaluateRubric('알파', { answers: ['알파, 베타'] }).map((r) => r.matched)).toEqual([true, false])
  })

  it('모두 쓰면 정답, 빠지면 몇 개가 부족한지 알려 준다', () => {
    for (const q of QUESTIONS.filter((item) => item.type === 'essay')) {
      expect(gradeAnswer(q.answers[0]!, q).isCorrect, q.id).toBe(true)
      expect(gradeAnswer('잘 모르겠다', q).isCorrect, q.id).toBe(false)
    }
    const partial = gradeAnswer('데이터 중복을 줄인다', essay)
    expect(partial).toMatchObject({ isCorrect: false, hint: 'missing-keyword' })
    expect(partial.feedback).toContain('5개 중 1개')
  })

  it('비연결형만 쓴 답을 연결형까지 쓴 것으로 보지 않는다', () => {
    const flags = evaluateRubric('UDP는 비연결형이다', find('net-08')).map((r) => r.matched)
    expect(flags.slice(0, 2)).toEqual([false, true])
  })

  it('결합도와 응집도를 반대로 쓰면 정답이 아니다', () => {
    const text = '결합도는 모듈 사이의 의존, 응집도는 단일 기능의 정도이며 결합도는 높게 응집도는 낮게 하여 유지보수를 쉽게 한다'
    expect(gradeAnswer(text, find('sw-18')).isCorrect).toBe(false)
  })
})

describe('직접 추적 연습', () => {
  it('언어마다 4문항 이상에서 변수 값을 물을 수 있다', () => {
    for (const lang of ['c', 'java', 'python']) {
      const count = QUESTIONS.filter((q) => q.subcategory === lang && varSteps(q).length > 0).length
      expect(count, lang).toBeGreaterThanOrEqual(4)
    }
  })

  it('띄어쓰기, 따옴표, 괄호 모양은 따지지 않고 값은 구분한다', () => {
    expect(matchesValue('[1,3]', '[1, 3]')).toBe(true)
    expect(matchesValue('1, 3', '[1, 3]')).toBe(true)
    expect(matchesValue(' 35 ', '35')).toBe(true)
    expect(matchesValue('13', '[1, 3]')).toBe(false)
    expect(matchesValue('-1', '1')).toBe(false)
    expect(matchesValue('true', 'True')).toBe(false)
  })

  it('괄호뿐인 값은 그대로 비교한다', () => {
    expect(matchesValue('((', '((')).toBe(true)
    expect(matchesValue('()', '((')).toBe(false)
    expect(matchesValue('', '[]')).toBe(false)
  })

  it('빈칸과 틀린 변수를 나눠 알려 준다', () => {
    const step = { title: 's', state: 's', vars: { a: '1', b: '2', c: '3' } }
    expect(checkStep(step, { a: '1', b: '9' })).toEqual({ ok: false, empty: ['c'], wrong: ['b'] })
    expect(checkStep(step, { a: '1', b: '2', c: '3' }).ok).toBe(true)
  })

  it('최종 출력에 나오는 값과 마지막 단계는 제출 전에 보여 주지 않는다', () => {
    const q = find('prog-c-02') // 출력 35 130
    expect(varSteps(q).map((s) => revealsOutput(s, q))).toEqual([true, false, true, true])
  })

  it('vars의 형식을 검증한다', () => {
    const q = find('prog-c-02')
    const withVars = (vars: unknown) => ({ ...q, traceSteps: [{ line: 5, title: 't', state: 's', vars }] })
    expect(validateQuestion(withVars({ sum: '3' }))).toEqual([])
    for (const bad of [{}, { sum: '' }, { sum: 3 }, { '': '3' }, ['3'], null]) {
      expect(validateQuestion(withVars(bad)), JSON.stringify(bad)).toHaveLength(1)
    }
  })
})

describe('시간 경과에 따른 숙련도', () => {
  const p = recordAttempt(undefined, 'sql-01', 'correct', NOW) // 다음 복습은 1일 뒤

  it('복습할 때까지는 그대로이고 지나면 완만하게 내려간다', () => {
    expect(retention(p, NOW)).toBe(1)
    expect(retention(p, later(1))).toBe(1)
    expect(retention(p, later(2))).toBeCloseTo(0.95)
    expect(retention(p, later(11))).toBeCloseTo(0.95 ** 10)
    expect(retention(p, later(400))).toBe(0.35)
  })

  it('예상 점수에 반영한다', () => {
    const all = attempts(Object.fromEntries(QUESTIONS.map((q) => [q.id, 'correct' as const])))
    expect(estimateScore(QUESTIONS, all, later(1)).score).toBe(100)
    expect(estimateScore(QUESTIONS, all, later(2)).score).toBe(95)
    expect(estimateScore(QUESTIONS, all, later(400)).score).toBe(35)
  })
})

describe('세부 약점 개념', () => {
  const progress = attempts({ 'prog-c-01': 'wrong', 'prog-c-07': 'correct', 'sw-13': 'correct', 'db-06': 'wrong' })

  it('풀어 본 개념만 숙련도가 낮은 순서로 모은다', () => {
    const tags = analyzeWeakTags(QUESTIONS, progress, 50, NOW)
    const rates = tags.map((t) => t.rate)
    expect(rates).toEqual([...rates].sort((a, b) => a - b))
    // 배열 포인터와 이중 포인터는 포인터로 묶인다.
    const pointer = tags.find((t) => t.label === '포인터')!
    expect(pointer).toMatchObject({ attempted: 2, rate: 0.5 })
    expect(pointer.total).toBe(pointer.questionIds.length)
    expect(tags.some((t) => t.label === 'RAID')).toBe(false)
    expect(tags.find((t) => t.label === '스케줄링')).toMatchObject({ rate: 1, attempted: 1, total: 3 })
  })

  it('개수를 제한하고 시간 경과를 반영하며, 기록이 없으면 비어 있다', () => {
    expect(analyzeWeakTags(QUESTIONS, progress, 2, NOW)).toHaveLength(2)
    const old = analyzeWeakTags(QUESTIONS, progress, 50, later(400)).find((t) => t.label === '스케줄링')!
    expect(old.rate).toBeCloseTo(0.35)
    expect(analyzeWeakTags(QUESTIONS, {})).toEqual([])
  })

  it('모든 개념의 이름으로 걸러도 분석 결과와 같은 문제가 나온다', () => {
    const everything = attempts(Object.fromEntries(QUESTIONS.map((q) => [q.id, 'wrong' as const])))
    for (const t of analyzeWeakTags(QUESTIONS, everything, 999, NOW)) {
      const list = buildPracticeList(QUESTIONS, {}, { ...DEFAULT_FILTERS, mode: 'all', tag: t.label })
      expect(list.map((q) => q.id), t.label).toEqual(t.questionIds)
      expect(normalizeTag(t.tag), t.label).toBe(t.tag)
    }
  })

  it('개념 필터를 새로고침 뒤에도 유지하고 잘못된 값은 버린다', () => {
    const load = (tag: unknown) =>
      parsePracticeSession(JSON.stringify({ filters: { ...DEFAULT_FILTERS, mode: 'all', tag } })).filters
    expect(load('포인터').tag).toBe('포인터')
    expect(load(3)).toEqual(DEFAULT_FILTERS)
    expect(hasTag(find('prog-c-07'), '포인터')).toBe(true)
  })

  it('새 문제에도 관련 암기 카드가 이어진다', () => {
    const fresh = ['prog-c-09', 'prog-c-10', 'prog-c-11', 'prog-java-09', 'prog-java-11', 'prog-py-10', 'sql-07', 'sql-08', 'sql-09', 'db-07', 'net-07', 'sec-07', 'sec-08', 'sw-13', 'sw-14', 'sw-15', 'sw-16', 'sw-17', 'sw-18']
    for (const id of fresh) expect(findRelatedFlashcards(find(id), FLASHCARDS).length, id).toBeGreaterThan(0)
  })
})

describe('치트시트 고정과 인쇄', () => {
  const pinned = (...ids: string[]) => ({ ...emptyState(), pinnedSheets: ids })

  it('백업에 담기고, 없는 백업은 빈 목록으로 읽는다', () => {
    const parsed = parseExport(serializeState(pinned('sheet-os', 'sheet-sql')))
    expect(parsed.ok && parsed.state.pinnedSheets).toEqual(['sheet-os', 'sheet-sql'])
    const { pinnedSheets: _none, ...before } = JSON.parse(serializeState(emptyState()))
    const old = parseExport(JSON.stringify(before))
    expect(old.ok && old.state.pinnedSheets).toEqual([])
  })

  it('병합하면 양쪽의 고정을 중복 없이 모두 남긴다', () => {
    const current = pinned('sheet-os')
    const incoming = pinned('sheet-sql', 'sheet-os')
    expect(mergeStates(current, incoming).pinnedSheets).toEqual(['sheet-os', 'sheet-sql'])
    expect(summarizeMerge(current, incoming).pinsAdded).toBe(1)
    expect(summarizeMerge(current, current).pinsAdded).toBe(0)
  })

  it('형식이 깨진 고정 목록만 버리고 나머지 기록은 살린다', () => {
    const raw = JSON.stringify({
      ...JSON.parse(serializeState({ ...emptyState(), progress: attempts({ 'sql-01': 'correct' }) })),
      pinnedSheets: [1],
    })
    const data = new Map([[STORAGE_KEY, raw]])
    const { state, report } = loadStateWithReport({
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    })
    expect(Object.keys(state.progress)).toEqual(['sql-01'])
    expect(state.pinnedSheets).toEqual([])
    expect(report).toMatchObject({ quarantined: 1, unreadable: false })
  })

  it('고정한 것이 있으면 그것만, 없으면 보이는 것을 인쇄한다', () => {
    const shown = CHEATSHEETS.slice(0, 2)
    expect(sheetsToPrint(CHEATSHEETS, shown, ['sheet-os']).map((s) => s.id)).toEqual(['sheet-os'])
    expect(sheetsToPrint(CHEATSHEETS, shown, [])).toBe(shown)
    expect(sheetsToPrint(CHEATSHEETS, shown, ['없어진-시트'])).toBe(shown)
  })

  it('틀린 문제의 메모를 앞에 두고 긴 메모와 많은 메모를 줄인다', () => {
    const progress = attempts({ 'sql-01': 'correct', 'sql-02': 'wrong' })
    progress['sql-01']!.note = '맞힌\n문제'
    progress['sql-02']!.note = '가'.repeat(300)
    const { notes } = notesToPrint(QUESTIONS, progress)
    expect(notes.map((n) => n.id)).toEqual(['sql-02', 'sql-01'])
    expect(notes[0]!.note).toHaveLength(121)
    expect(notes[1]!.note).toBe('맞힌 문제')

    const many = attempts(Object.fromEntries(QUESTIONS.map((q) => [q.id, 'wrong' as const])))
    for (const p of Object.values(many)) p.note = '메모'
    expect(notesToPrint(QUESTIONS, many).omitted).toBe(QUESTIONS.length - 16)
  })
})

describe('편집 폼의 새 항목', () => {
  const form = {
    ...EMPTY_FORM,
    title: '제목',
    prompt: '지문',
    hint1: 'a',
    hint2: 'b',
    explanation: '해설',
    answer: '스텁과 드라이버를 쓴다.',
  }

  it('약술형의 필수 키워드와 표시 이름을 저장한다', () => {
    const draft = toDraft({
      ...form,
      type: 'essay',
      matchMode: 'keyword-all',
      extraAnswers: '스텁|stub, 드라이버',
      rubricLabels: '하향식, 상향식',
    })
    expect(validateDraft(draft)).toEqual([])
    expect(draft.rubricKeywords).toEqual(['하향식', '상향식'])
    expect(validateDraft({ ...draft, matchMode: 'normalized-text' })).toHaveLength(1)
  })

  it('쉼표가 든 변수 값도 그대로 저장하고, 형식이 틀리면 막는다', () => {
    const row = { line: '', title: '단계', state: '상태', note: '', vars: 'a = [1, 2]; b = 3' }
    const draft = toDraft({ ...form, answer: '정답', trace: [row] })
    expect(draft.traceSteps![0]!.vars).toEqual({ a: '[1, 2]', b: '3' })
    expect(validateDraft(draft)).toEqual([])
    expect(toForm({ ...draft, id: 'x', source: 'custom' }).trace[0]!.vars).toBe(row.vars)
    const broken = validateDraft(toDraft({ ...form, answer: '정답', trace: [{ ...row, vars: 'a' }] }))
    expect(broken).toEqual(['트레이스 1단계: 변수 값은 i = 1; sum = 3 형식으로 쓰세요'])
  })
})
