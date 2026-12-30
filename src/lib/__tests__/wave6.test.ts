import { describe, expect, it } from 'vitest'
import { FLASHCARDS } from '../../data/flashcards.ts'
import { MOCK_SET_COUNTS, MOCK_SETS } from '../../data/mockSets.ts'
import { NCS_DOMAINS, ncsDomainOf } from '../../data/ncsDomains.ts'
import { CATEGORIES } from '../../data/categories.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { MockExamRecord, Question } from '../../types/exam.ts'
import { blankLabels, fillBlanks, joinBlanks, splitBlanks, splitCodeBlanks } from '../blanks.ts'
import { EMPTY_FORM, toDraft, toForm, validateDraft } from '../customForm.ts'
import { checkDrill, DRILL_KINDS, type DrillKind, type DrillProblem, generateDrill, schedule } from '../drill.ts'
import { gradeAnswer } from '../grading.ts'
import { highlight } from '../highlight.ts'
import { gradeSession, type MockSession, parseSession, setStats, toggleSelfOverride } from '../mock.ts'
import { analyzeNcsCoverage } from '../ncs.ts'
import { buildPracticeList, DEFAULT_FILTERS } from '../practice.ts'
import { parsePracticeSession } from '../practiceSession.ts'
import {
  addColumn,
  addRow,
  emptyScratch,
  isScratchEmpty,
  loadScratch,
  removeColumn,
  removeRow,
  saveScratch,
  setCell,
} from '../scratch.ts'
import { createRng, recordAttempt } from '../srs.ts'
import { emptyState, mergeStates, parseExport, serializeState, validateQuestion } from '../storage.ts'

const find = (id: string): Question => QUESTIONS.find((q) => q.id === id)!
const ok = (id: string, ...cells: string[]) => gradeAnswer(joinBlanks(cells), find(id)).isCorrect
const blanks = QUESTIONS.filter((q) => q.type === 'code-blank')

describe('코드 빈칸', () => {
  it('언어마다 3문항이고 정답 수가 빈칸 수와 같다', () => {
    expect(blanks).toHaveLength(9)
    for (const s of ['c', 'java', 'python']) expect(blanks.filter((q) => q.subcategory === s)).toHaveLength(3)
    for (const q of blanks) {
      const cells = q.answers[0]!.split(',').map((a) => a.trim())
      expect(blankLabels(q.code!.content), q.id).toHaveLength(cells.length)
      expect(ok(q.id, ...cells), q.id).toBe(true)
      expect(blankLabels(fillBlanks(q.code!.content, cells))).toEqual([])
    }
  })

  it('코드를 나눠도 원래 글자와 구문 강조가 그대로이다', () => {
    for (const q of blanks) {
      const tokens = highlight(q.code!.content, q.code!.language)
      const parts = tokens.map((line) => line.flatMap((t) => splitCodeBlanks(t.text)))
      expect(parts.map((line) => line.map((p) => p.text).join('')).join('\n')).toBe(q.code!.content)
      const shown = parts.flat().flatMap((p) => p.blank ?? [])
      expect([...new Set(shown)].sort()).toEqual(blankLabels(q.code!.content))
    }
    expect(splitCodeBlanks('f(a) + (㉠)')).toEqual([{ text: 'f(a) + ' }, { text: '(㉠)', blank: '㉠' }])
  })

  it('기호 정답도 칸의 위치대로 채점한다', () => {
    expect(ok('prog-c-14', '->', ' * a ', '& x')).toBe(true)
    expect(ok('prog-c-14', '->', 'a[0]', '&x')).toBe(true)
    expect(ok('prog-c-14', '>', '*a', '&x')).toBe(false)
    expect(ok('prog-c-14', '->', '&x', '*a')).toBe(false)
    expect(ok('prog-c-15', 'malloc', 'sizeof', 'n>i', 'free')).toBe(true)
    expect(ok('prog-c-15', 'malloc', 'sizeof', 'i <= n', 'free')).toBe(false)
    expect(ok('prog-c-16', '0', '&', '>>', 'e-1')).toBe(true)
    expect(ok('prog-c-16', '0', '&&', '>>', 'e-1')).toBe(false)
    expect(ok('prog-py-14', '2', '-1', 'join')).toBe(true)
    expect(ok('prog-py-14', '2', '1', 'join')).toBe(false)
  })

  it('대소문자가 다르거나 일부만 맞으면 이유를 알려 준다', () => {
    expect(gradeAnswer('Extends, implements, super', find('prog-java-14')).hint).toBe('letter-case')
    const partial = gradeAnswer('extends, , this', find('prog-java-14'))
    expect(partial).toMatchObject({ isCorrect: false, hint: 'missing-keyword' })
    expect(partial.feedback).toContain('3개 중 1개')
    expect(gradeAnswer(joinBlanks(['', ' ', '']), find('prog-java-14')).hint).toBe('empty')
  })

  it('한 줄로 쓴 답도 채점한다', () => {
    const q = find('prog-java-14')
    for (const answer of ['extends implements super', 'extends,implements,super', '㉠ extends ㉡ implements ㉢ super', '(㉠) extends, (㉡) implements, (㉢) super']) {
      expect(gradeAnswer(answer, q).isCorrect, answer).toBe(true)
    }
    expect(gradeAnswer('super extends implements', q).isCorrect).toBe(false)
  })

  it('칸 안의 쉼표와 띄어쓰기를 잃지 않고 되돌린다', () => {
    for (const cells of [['a', '', 'c'], ['f(x, y)', 'b ', ''], ['', '', 'new Foo'], [',', 'b', 'c']]) {
      expect(splitBlanks(joinBlanks(cells), 3)).toEqual(cells)
    }
    expect(splitBlanks('a, b, c', 2)).toEqual(['a', 'b, c'])
  })

  it('빈칸이 없거나 정답 수가 다르면 저장하지 않는다', () => {
    const q = find('prog-c-14')
    expect(validateQuestion(q)).toEqual([])
    expect(validateQuestion({ ...q, code: { language: 'c', content: 'int x;' } })).not.toEqual([])
    expect(validateQuestion({ ...q, answers: ['->, *a'] })).not.toEqual([])
    expect(validateQuestion({ ...q, matchMode: 'normalized-text' })).not.toEqual([])
  })

  it('편집 화면을 거쳐도 내용이 바뀌지 않는다', () => {
    for (const q of blanks) {
      const { id: _i, source: _s, ...draft } = q
      expect(toDraft(toForm(q))).toEqual({ ...draft, rubricKeywords: undefined })
      expect(validateDraft(toDraft(toForm(q)))).toEqual([])
    }
    const errors = validateDraft(toDraft({ ...EMPTY_FORM, type: 'code-blank', matchMode: 'keyword-all', ordered: true, title: 't', prompt: 'p', answer: 'a', hint1: 'h', hint2: 'h', explanation: 'e' }))
    expect(errors.join()).toContain('㉠')
  })
})

describe('고정 모의고사', () => {
  it('5세트 100문항이 겹치지 않고 8:3:4:5이다', () => {
    expect(MOCK_SETS.map((s) => s.id)).toEqual(['set-1', 'set-2', 'set-3', 'set-4', 'set-5'])
    const all = MOCK_SETS.flatMap((s) => s.questionIds)
    expect(all).toHaveLength(100)
    expect(new Set(all).size).toBe(100)
    for (const set of MOCK_SETS) {
      const questions = set.questionIds.map(find)
      for (const c of CATEGORIES) {
        expect(questions.filter((q) => q?.category === c.id).length, `${set.id} ${c.id}`).toBe(c.examCount)
        expect(MOCK_SET_COUNTS[c.id]).toBe(c.examCount)
      }
    }
  })

  const session: MockSession = {
    id: 'exam-1',
    startedAt: '2026-12-30T00:00:00.000Z',
    limitSec: null,
    questionIds: [...MOCK_SETS[0]!.questionIds],
    answers: Object.fromEntries(MOCK_SETS[0]!.questionIds.slice(0, 12).map((id) => [id, find(id).answers[0]!])),
    flags: [],
    current: 0,
    setId: 'set-1',
  }
  const byId = new Map(QUESTIONS.map((q) => [q.id, q]))
  const { record } = gradeSession(session, byId, {}, new Date('2026-12-30T01:00:00.000Z'))

  it('회차를 세션과 기록, 백업에 남긴다', () => {
    expect(parseSession(JSON.stringify(session))).toEqual(session)
    expect(record).toMatchObject({ setId: 'set-1', score: 60, passed: true })
    const wrongId = session.questionIds[15]!
    expect(toggleSelfOverride(record, wrongId, find(wrongId).category).setId).toBe('set-1')
    const state = { ...emptyState(), mockExams: [record] }
    const parsed = parseExport(serializeState(state))
    expect(parsed.ok && parsed.state.mockExams).toEqual([record])
    expect(mergeStates(emptyState(), state).mockExams[0]!.setId).toBe('set-1')
  })

  it('회차가 없는 예전 기록과 세션도 그대로 읽는다', () => {
    const { setId: _s, ...old } = session
    expect(parseSession(JSON.stringify(old))).toEqual(old)
    expect(parseSession(JSON.stringify({ ...old, setId: 3 }))).toEqual(old)
    const { record: random } = gradeSession(old, byId, {})
    expect('setId' in random).toBe(false)
    expect(parseExport(serializeState({ ...emptyState(), mockExams: [random] })).ok).toBe(true)
    const broken = { ...random, setId: '' }
    expect(parseExport(serializeState({ ...emptyState(), mockExams: [broken] })).ok).toBe(false)
  })

  it('회차마다 최고 점수와 응시 횟수를 모은다', () => {
    const again = (score: number, setId?: string): MockExamRecord => ({ ...record, score, passed: score >= 60, setId })
    const stats = setStats([again(45, 'set-1'), again(70, 'set-1'), again(55, 'set-1'), again(40, 'set-2'), again(90)])
    expect(stats.get('set-1')).toEqual({ attempts: 3, best: 70, passed: true })
    expect(stats.get('set-2')).toEqual({ attempts: 1, best: 40, passed: false })
    expect(stats.size).toBe(2)
  })
})

describe('계산 드릴', () => {
  const RUNS = 400
  const problems = (kind: DrillKind): DrillProblem[] =>
    Array.from({ length: RUNS }, (_, seed) => generateDrill(kind, createRng(seed)))
  const tableOf = (prompt: string) =>
    prompt.split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
  const ipToInt = (ip: string) => ip.split('.').reduce((n, part) => n * 256 + Number(part), 0)

  it('같은 시드는 같은 문제를 만들고, 모든 문제에 풀이가 있다', () => {
    for (const { value } of DRILL_KINDS) {
      expect(generateDrill(value, createRng(7))).toEqual(generateDrill(value, createRng(7)))
      for (const p of problems(value)) {
        expect(p.kind).toBe(value)
        expect(p.traceSteps.length).toBeGreaterThanOrEqual(3)
        expect(checkDrill(p.answer, p), p.answer).toBe(true)
        expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/)
      }
      expect(new Set(problems(value).map((p) => p.prompt)).size).toBeGreaterThan(RUNS / 2)
    }
    const kinds = new Set(Array.from({ length: 100 }, (_, seed) => generateDrill('all', createRng(seed)).kind))
    expect(kinds.size).toBe(DRILL_KINDS.length)
  })

  it('서브넷팅: 주소를 하나씩 훑어 구한 범위와 같다', () => {
    const seen = new Set<string>()
    for (const p of problems('subnet')) {
      const [, ip, prefixText] = /(\d+\.\d+\.\d+\.\d+)\/(\d+)/.exec(p.prompt)!
      const address = ipToInt(ip!)
      const flsm = /서브넷 (\d+)개로.*?(\d+)번째/.exec(p.prompt)
      const nth = /가운데 (\d+)번째/.exec(p.prompt)
      seen.add(flsm ? 'flsm' : nth ? 'host' : 'range')
      const values = p.answer.split(', ')
      const block = flsm ? 256 / Number(flsm[1]) : 2 ** (32 - Number(prefixText))
      // 같은 구간에 드는 주소를 모두 모은다.
      const key = flsm ? Number(flsm[2]) - 1 : Math.floor((address % 256) / block)
      const members = Array.from({ length: 256 }, (_, i) => address - (address % 256) + i).filter(
        (a) => Math.floor((a % 256) / block) === key,
      )
      if (nth) expect(ipToInt(values[0]!)).toBe(members.slice(1, -1)[Number(nth[1]) - 1])
      else {
        expect(values.slice(0, 2).map(ipToInt)).toEqual([members[0], members.at(-1)])
        if (!flsm) expect(Number(values[2])).toBe(members.length - 2)
      }
    }
    expect(seen.size).toBe(3)
  })

  it('순환복잡도: 분기 수에 1을 더한 값과 같고 모든 노드가 이어진다', () => {
    for (const p of problems('cyclomatic')) {
      const next = new Map(tableOf(p.prompt).map(([n, to]) => [n!, to === '없음' ? [] : to!.split(', ')]))
      expect(Number(p.answer)).toBe([...next.values()].filter((to) => to.length === 2).length + 1)
      const reached = new Set(['1'])
      for (const n of reached) for (const to of next.get(n)!) reached.add(to)
      expect(reached.size).toBe(next.size)
      for (const [n, to] of next) {
        expect(new Set(to).size).toBe(to.length)
        expect(to).not.toContain(n)
      }
    }
  })

  it('파일 권한: 비트로 바꿔 계산한 값과 같다', () => {
    const toOctal = (s: string) =>
      Number.parseInt([...s].map((c) => (c === '-' ? '0' : '1')).join(''), 2).toString(8).padStart(3, '0')
    let reverse = 0
    for (const p of problems('chmod')) {
      const given = /`(?:chmod )?([rwx-]{9}|\d{3})/.exec(p.prompt)![1]!
      if (/^\d/.test(given)) {
        reverse += 1
        expect(p.answer).toMatch(/^([r-][w-][x-]){3}$/)
        expect(toOctal(p.answer)).toBe(given)
      } else expect(p.answer).toBe(toOctal(given))
    }
    expect(reverse).toBeGreaterThan(100)
    expect(reverse).toBeLessThan(300)
  })

  it('페이지 교체: 다른 방법으로 센 부재 횟수와 같다', () => {
    const algorithms = new Set<string>()
    for (const p of problems('paging')) {
      const frames = Number(/프레임이 (\d)개/.exec(p.prompt)![1])
      const refs = p.prompt.split('\n').at(-1)!.split(', ').map(Number)
      expect(refs.length).toBeGreaterThanOrEqual(10)
      expect(refs.length).toBeLessThanOrEqual(12)
      const lru = p.title.startsWith('LRU')
      algorithms.add(p.title)
      let faults = 0
      if (lru) {
        // 직전 참조 뒤로 서로 다른 페이지가 프레임 수 이상 나왔으면 이미 밀려났다.
        refs.forEach((page, i) => {
          const last = refs.lastIndexOf(page, i - 1)
          if (i === 0 || last < 0 || new Set(refs.slice(last + 1, i)).size >= frames) faults += 1
        })
      } else {
        // FIFO에서는 가장 최근에 들어온 프레임 수만큼의 페이지만 남는다.
        const loaded: number[] = []
        for (const page of refs) {
          if (loaded.slice(-frames).includes(page)) continue
          loaded.push(page)
          faults += 1
        }
      }
      expect(Number(p.answer), p.prompt).toBe(faults)
    }
    expect(algorithms.size).toBe(2)
  })

  /** 1단위 시간마다 누가 실행되는지 정하는 별도 구현. */
  function simulate(algorithm: string, rows: number[][], quantum: number): number[] {
    const left = rows.map(([, burst]) => burst!)
    const finish = rows.map(() => 0)
    const queue: number[] = []
    let current = -1
    let used = 0
    for (let t = 0; left.some((l) => l > 0); t++) {
      const arrived = rows.flatMap(([at], i) => (at === t ? [i] : []))
      queue.push(...arrived)
      const done = current >= 0 && left[current] === 0
      if (done) current = -1
      if (algorithm === 'RR' && current >= 0 && used === quantum) {
        queue.push(current)
        current = -1
      }
      if (algorithm === 'SRT' && current >= 0) {
        queue.push(current)
        current = -1
      }
      if (current < 0) {
        const ids = [...queue]
        if (algorithm !== 'RR') {
          const score = (i: number) =>
            algorithm === 'HRN' ? -(t - rows[i]![0]!) / rows[i]![1]! : left[i]!
          ids.sort((a, b) => score(a) - score(b) || a - b)
        }
        if (ids.length === 0) continue
        current = ids[0]!
        queue.splice(queue.indexOf(current), 1)
        used = 0
      }
      left[current]! -= 1
      used += 1
      if (left[current] === 0) finish[current] = t + 1
    }
    return finish
  }

  it('스케줄링: 1단위씩 진행한 결과와 같다', () => {
    const titles = new Set<string>()
    for (const p of problems('scheduling')) {
      const algorithm = p.title.split(' ')[0]!
      const quantum = Number(/할당량이 (\d)/.exec(p.prompt)?.[1] ?? 0)
      const rows = tableOf(p.prompt).map(([, at, burst]) => [Number(at), Number(burst)])
      const finish = simulate(algorithm, rows, quantum)
      titles.add(p.title)
      if (p.match === 'list') {
        const order = finish.map((f, i) => [f, `P${i + 1}`] as const).sort((a, b) => a[0] - b[0])
        expect(p.answer, p.prompt).toBe(order.map(([, name]) => name).join(', '))
      } else {
        const wait = finish.reduce((sum, f, i) => sum + f - rows[i]![0]! - rows[i]![1]!, 0)
        expect(Number(p.answer), p.prompt).toBe(wait / 4)
      }
    }
    expect(titles.size).toBe(8)
  })

  it('스케줄링 결과를 손으로 푼 예와 비교한다', () => {
    const jobs = [[0, 8], [1, 4], [2, 9], [3, 5]].map(([arrival, burst], i) => ({ name: `P${i + 1}`, arrival: arrival!, burst: burst! }))
    expect(schedule('SJF', jobs).finish).toEqual({ P1: 8, P2: 12, P4: 17, P3: 26 })
    expect(schedule('SRT', jobs).finish).toEqual({ P2: 5, P4: 10, P1: 17, P3: 26 })
    // 도착하는 프로세스가 없는 동안에는 쉰다.
    expect(schedule('RR', [{ name: 'A', arrival: 0, burst: 1 }, { name: 'B', arrival: 5, burst: 2 }]).slices).toEqual([
      { name: 'A', start: 0, end: 1 },
      { name: 'B', start: 5, end: 7 },
    ])
  })

  it('표기가 달라도 값이 같으면 정답이다', () => {
    expect(checkDrill('7.0', { answer: '7', match: 'number' })).toBe(true)
    expect(checkDrill(' 6.250ms', { answer: '6.25', match: 'number' })).toBe(true)
    expect(checkDrill('1 2', { answer: '12', match: 'number' })).toBe(false)
    expect(checkDrill('p1 → P3 → P2, p4', { answer: 'P1, P3, P2, P4', match: 'list' })).toBe(true)
    expect(checkDrill('P1, P2, P3, P4', { answer: 'P1, P3, P2, P4', match: 'list' })).toBe(false)
    expect(checkDrill('10.0.0.0 / 10.0.0.63 / 62개', { answer: '10.0.0.0, 10.0.0.63, 62', match: 'list' })).toBe(true)
    expect(checkDrill('10.0.0.1', { answer: '10.0.0.11', match: 'list' })).toBe(false)
    expect(checkDrill('RWXR-X--X', { answer: 'rwxr-x--x', match: 'symbol' })).toBe(true)
    expect(checkDrill('rwxrx-x', { answer: 'rwxr-x--x', match: 'symbol' })).toBe(false)
  })
})

describe('12개 주요항목', () => {
  it('모든 문제와 카드가 한 항목에만 들어 있다', () => {
    expect(NCS_DOMAINS).toHaveLength(12)
    for (const [items, key] of [[QUESTIONS, 'questionIds'], [FLASHCARDS, 'cardIds']] as const) {
      const listed = NCS_DOMAINS.flatMap((d) => [...d[key]])
      expect([...listed].sort()).toEqual(items.map((i) => i.id).sort())
    }
    for (const d of NCS_DOMAINS) expect(d.questionIds.length, d.label).toBeGreaterThan(0)
    expect(ncsDomainOf('sw-24')).toBe('ncs-12')
    expect(ncsDomainOf('custom-1')).toBeUndefined()
  })

  it('항목을 고르면 그 항목의 문제만 나오고, 저장한 필터를 되살린다', () => {
    const filters = { ...DEFAULT_FILTERS, mode: 'all' as const, ncsDomain: 'ncs-05' }
    expect(buildPracticeList(QUESTIONS, {}, filters).map((q) => q.id).sort()).toEqual(['sec-06', 'sw-23'])
    expect(parsePracticeSession(JSON.stringify({ filters })).filters).toEqual(filters)
    expect(parsePracticeSession(JSON.stringify({ filters: { ...filters, ncsDomain: 'ncs-99' } })).filters).toEqual(DEFAULT_FILTERS)
  })

  it('항목별 풀이 수와 숙련도를 센다', () => {
    const now = new Date('2026-12-30T00:00:00.000Z')
    const progress = {
      'sw-23': recordAttempt(undefined, 'sw-23', 'correct', now),
      'sw-22': recordAttempt(undefined, 'sw-22', 'wrong', now),
    }
    const coverage = new Map(analyzeNcsCoverage(progress, now).map((c) => [c.domain.id, c]))
    expect(coverage.get('ncs-05')).toMatchObject({ attempted: 1, total: 2, level: 'good' })
    expect(coverage.get('ncs-06')).toMatchObject({ attempted: 1, total: 1, level: 'weak' })
    expect(coverage.get('ncs-01')).toMatchObject({ attempted: 0, rate: 0, level: 'none' })
  })

  it('추가한 SW공학 문제는 표기가 달라도 정답이다', () => {
    const answer = (id: string, text: string) => gradeAnswer(text, find(id)).isCorrect
    expect(answer('sw-22', 'nui, 직관성, 유효성, 학습성')).toBe(true)
    expect(answer('sw-22', 'nui, 유효성, 직관성, 학습성')).toBe(false)
    expect(answer('sw-23', 'json xml restful ssl/tls')).toBe(true)
    expect(answer('sw-23', 'xml, json, rest, tls')).toBe(false)
    expect(answer('sw-24', 'packager, 클리어링하우스, drm controller, 릴리즈 노트')).toBe(true)
    expect(answer('sw-25', '도출, 분석, 명세, 검증')).toBe(true)
    expect(answer('sw-25', '분석, 도출, 명세, 확인')).toBe(false)
  })
})

describe('변수표·메모장', () => {
  it('열과 행을 더하고 빼도 표의 모양이 맞는다', () => {
    let s = setCell(emptyScratch(), 1, 2, '5')
    s = addColumn(addRow(s))
    expect(s.rows.every((row) => row.length === s.columns.length)).toBe(true)
    s = removeRow(removeColumn(s, 0), 0)
    expect(s.rows[0]).toEqual(['', '5', ''])
    for (let i = 0; i < 50; i++) s = removeRow(removeColumn(s, 0), 0)
    expect([s.columns.length, s.rows.length]).toEqual([1, 1])
    for (let i = 0; i < 50; i++) s = addColumn(addRow(s))
    expect([s.columns.length, s.rows.length]).toEqual([8, 30])
  })

  it('문제마다 따로 기억하고, 비우면 지운다', () => {
    saveScratch('practice:a', { ...emptyScratch(), memo: '1010' })
    expect(loadScratch('practice:a').memo).toBe('1010')
    expect(isScratchEmpty(loadScratch('practice:b'))).toBe(true)
    saveScratch('practice:a', emptyScratch())
    expect(isScratchEmpty(loadScratch('practice:a'))).toBe(true)
  })
})
