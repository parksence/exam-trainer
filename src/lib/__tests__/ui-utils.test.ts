import { describe, expect, it } from 'vitest'
import { CHEATSHEETS } from '../../data/cheatsheets.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import type { Question } from '../../types/exam.ts'
import { searchCheatsheets } from '../cheatsearch.ts'
import { EMPTY_FORM, toDraft, toForm, validateDraft } from '../customForm.ts'
import { backupFileName, formatClock, formatDuration } from '../format.ts'
import { highlight } from '../highlight.ts'
import {
  gradeSession,
  type MockSession,
  parseSession,
  reviseLastAttempt,
  toggleSelfOverride,
} from '../mock.ts'
import { buildPracticeList, DEFAULT_FILTERS } from '../practice.ts'
import { parseInline, parsePrompt } from '../prompt.ts'
import { createRng, generateMockExam, recordAttempt } from '../srs.ts'
import { emptyState, parseExport, serializeState } from '../storage.ts'

const byId = new Map(QUESTIONS.map((q) => [q.id, q]))
const get = (id: string): Question => byId.get(id)!
const NOW = new Date('2026-03-01T01:00:00.000Z')

describe('parsePrompt', () => {
  it('표 제목과 표, 문단을 나눈다', () => {
    const blocks = parsePrompt(get('sql-02').prompt)
    expect(blocks.map((b) => b.type)).toEqual(['paragraph', 'table', 'table'])
    expect(blocks[2]).toEqual({
      type: 'table',
      caption: 'ORDERS',
      headers: ['OID', 'CID', 'AMOUNT'],
      rows: [
        ['11', '1', '100'],
        ['12', '1', '200'],
        ['13', '3', 'NULL'],
      ],
    })
  })

  it('번호 목록의 들여쓴 줄을 같은 항목에 붙인다', () => {
    const list = parsePrompt(get('sql-06').prompt)[1]
    expect(list).toMatchObject({ type: 'list', ordered: true })
    expect(list?.type === 'list' && list.items[0]).toHaveLength(2)
  })

  it('열 수가 모자란 행을 채우고 \\|는 구분자로 보지 않는다', () => {
    expect(parsePrompt('| a | b |\n|---|---|\n| x \\| y |')).toEqual([
      { type: 'table', headers: ['a', 'b'], rows: [['x | y', '']] },
    ])
  })

  it('내장 지문에 해석하지 못한 표 줄이 남지 않는다', () => {
    for (const q of QUESTIONS) {
      for (const block of parsePrompt(q.prompt)) {
        if (block.type === 'paragraph') expect(block.lines.join('\n'), q.id).not.toMatch(/^\|/m)
      }
    }
  })

  it('굵게 기호를 없애되 거듭제곱 연산자는 남긴다', () => {
    expect(parseInline('a **중요** b')[1]).toEqual({ type: 'strong', text: '중요' })
    expect(parseInline('x ** y ** z')).toEqual([{ type: 'text', text: 'x ** y ** z' }])
  })
})

describe('highlight', () => {
  it('토큰을 이어 붙이면 원래 코드와 같다', () => {
    for (const q of QUESTIONS) {
      if (!q.code) continue
      const lines = highlight(q.code.content, q.code.language)
      expect(lines.map((l) => l.map((t) => t.text).join('')).join('\n'), q.id).toBe(q.code.content)
    }
  })

  it('문자열 안의 주석 기호와 여러 줄 주석을 구분한다', () => {
    expect(highlight('s = "# no" # yes', 'python')[0]!.map((t) => t.type)).toEqual([
      'plain',
      'string',
      'plain',
      'comment',
    ])
    expect(highlight('/* a\nb */ int x;', 'c')[1]![0]).toEqual({ type: 'comment', text: 'b */' })
    expect(highlight('select 1', 'sql')[0]![0]!.type).toBe('keyword')
  })
})

describe('buildPracticeList', () => {
  const progress = {
    'sql-01': recordAttempt(undefined, 'sql-01', 'wrong', NOW),
    'sql-02': { ...recordAttempt(undefined, 'sql-02', 'correct', NOW), bookmarked: true },
    // 북마크만 하고 아직 풀지 않은 문제는 오답이 아니다.
    'net-01': {
      ...recordAttempt(undefined, 'net-01', 'wrong', NOW),
      attempts: 0,
      bookmarked: true,
    },
  }
  const ids = (filters: Partial<typeof DEFAULT_FILTERS>) =>
    buildPracticeList(QUESTIONS, progress, { ...DEFAULT_FILTERS, ...filters }, NOW).map((q) => q.id)

  it('모드와 필터를 적용한다', () => {
    expect(ids({ mode: 'wrong' })).toEqual(['sql-01'])
    expect(ids({ mode: 'bookmark' })).toEqual(['sql-02', 'net-01'])
    expect(ids({ mode: 'custom' })).toEqual([])
    expect(ids({ mode: 'all', category: 'sql-db', subcategory: 'sql' })).toHaveLength(16)
    expect(ids({ mode: 'srs' })[0]).toBe('sql-01')
    expect(ids({ mode: 'srs' })).not.toContain('sql-02')
  })
})

describe('모의고사 채점', () => {
  const questions = generateMockExam(QUESTIONS, createRng(3))
  const session: MockSession = {
    id: 'exam-1',
    startedAt: '2026-03-01T00:00:00.000Z',
    limitSec: 2400,
    questionIds: questions.map((q) => q.id),
    answers: Object.fromEntries(questions.slice(0, 11).map((q) => [q.id, q.answers[0]!])),
    flags: [],
    current: 0,
  }
  const { record, progress } = gradeSession(session, byId, {}, NOW)

  it('채점 결과를 기록과 진도에 반영하고 마감 시각을 넘기지 않는다', () => {
    expect(record).toMatchObject({ score: 55, passed: false, durationSec: 2400 })
    expect(Object.keys(progress)).toHaveLength(20)
    expect(progress[questions[0]!.id]!.lastResult).toBe('correct')
    expect(progress[questions[19]!.id]!.lastResult).toBe('wrong')
  })

  it('자가 정답을 켜고 끄면 점수와 영역 점수가 함께 바뀐다', () => {
    const target = questions[15]!
    const on = toggleSelfOverride(record, target.id, target.category)
    expect(on).toMatchObject({ score: 60, passed: true })
    expect(on.categoryScores[target.category].correct).toBe(
      record.categoryScores[target.category].correct + 1,
    )
    const off = toggleSelfOverride(on, target.id, target.category)
    expect(off).toMatchObject({ score: 55, passed: false, categoryScores: record.categoryScores })
    expect(toggleSelfOverride(record, questions[0]!.id, questions[0]!.category)).toBe(record)
  })

  it('마지막 시도의 판정을 고쳐도 시도 횟수는 그대로이고 저장 형식에 맞는다', () => {
    const p = progress[questions[15]!.id]!
    const revised = reviseLastAttempt(p, 'self-correct')
    expect(revised).toMatchObject({ attempts: 1, correctCount: 1, streak: 1, box: 1 })
    expect(reviseLastAttempt(revised, 'wrong')).toEqual(p)
    const state = { ...emptyState(), progress: { [p.questionId]: revised }, mockExams: [record] }
    expect(parseExport(serializeState(state)).ok).toBe(true)
  })

  it('저장된 응시 상태를 검증한다', () => {
    const known = new Set(byId.keys())
    expect(parseSession(JSON.stringify(session), known)).toEqual(session)
    expect(parseSession('{', known)).toBeNull()
    expect(parseSession('null', known)).toBeNull()
    expect(parseSession(JSON.stringify({ ...session, current: 20 }), known)).toBeNull()
    expect(parseSession(JSON.stringify(session), new Set())).toBeNull()
  })
})

describe('문제 편집 폼', () => {
  const filled = {
    ...EMPTY_FORM,
    title: '제목',
    prompt: '지문',
    answer: '정답',
    hint1: 'a',
    hint2: 'b',
    explanation: '해설',
  }

  it('내장 문제를 폼으로 바꿨다가 되돌려도 내용이 같다', () => {
    for (const q of QUESTIONS) {
      const { id: _id, source: _source, ...rest } = q
      expect(toDraft(toForm(q)), q.id).toEqual(rest)
      expect(validateDraft(toDraft(toForm(q))), q.id).toEqual([])
    }
  })

  it('빈 폼의 오류를 한국어로 알려 준다', () => {
    const errors = validateDraft(toDraft(EMPTY_FORM))
    expect(errors).toContain('제목을 입력하세요')
    expect(errors.join()).not.toMatch(/title|prompt|answers|hints/)
  })

  it('채점할 수 없는 대표 정답을 막는다', () => {
    expect(validateDraft(toDraft(filled))).toEqual([])
    expect(validateDraft(toDraft({ ...filled, answer: '...' }))).toHaveLength(1)
    expect(
      validateDraft(toDraft({ ...filled, answer: 'a|b', matchMode: 'keyword-all' }))[0],
    ).toContain('|')
  })
})

describe('기타', () => {
  it('치트시트 검색은 맞는 행만 남긴다', () => {
    expect(searchCheatsheets(CHEATSHEETS, '  ')).toHaveLength(CHEATSHEETS.length)
    const [sheet, ...rest] = searchCheatsheets(CHEATSHEETS, 'https')
    expect(rest).toHaveLength(0)
    expect(sheet!.sections[0]!.table!.rows).toEqual([['HTTPS', '443', 'TCP']])
    expect(searchCheatsheets(CHEATSHEETS, '없는단어')).toEqual([])
  })

  it('시간과 파일 이름을 표시한다', () => {
    expect(formatClock(9000)).toBe('2:30:00')
    expect(formatClock(61)).toBe('01:01')
    expect(formatDuration(3900)).toBe('1시간 5분')
    expect(backupFileName(new Date(2026, 0, 5))).toBe('exam-trainer-backup-20260105.json')
  })
})
