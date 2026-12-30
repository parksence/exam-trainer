import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QUESTIONS } from '../../data/questions/index.ts'
import { loadedQuestions, loadQuestions } from '../../data/questions/loader.ts'
import { QUESTION_META } from '../../data/questions/meta.ts'
import type { MockExamRecord } from '../../types/exam.ts'
import { activityLevel, addActivity, buildActivityDays, buildScoreTrend, computeStreak } from '../analytics.ts'
import { answerSpace, MAX_PRINT_QUESTIONS, practicePrintTitle, printedAnswer, toPrintExam } from '../examPrint.ts'
import { DEFAULT_FILTERS } from '../practice.ts'
import { createQr, MAX_QR_LENGTH } from '../qrSvg.ts'
import { decodeShareCode, encodeShareCode } from '../shareCode.ts'
import { estimateScore, generateMockExam, recordAttempt } from '../srs.ts'
import { type AppState, emptyState, mergeStates, parseExport, serializeState, summarizeMerge } from '../storage.ts'
import { analyzeWeakTags } from '../tags.ts'
import { playCard, speakable, type TtsPhase } from '../tts.ts'

const NOW = new Date(2027, 2, 2, 9, 0)
const at = (month: number, day: number, hour = 12) => new Date(2027, month - 1, day, hour)
const exam = (id: string, when: Date, score: number, patch: Partial<MockExamRecord> = {}): MockExamRecord => ({
  id,
  startedAt: when.toISOString(),
  completedAt: when.toISOString(),
  durationSec: 600,
  score,
  passed: score >= 60,
  categoryScores: { programming: { correct: 1, total: 1 }, 'sql-db': { correct: 0, total: 0 }, 'network-security': { correct: 0, total: 0 }, 'sw-engineering': { correct: 0, total: 0 } },
  answers: [{ questionId: QUESTIONS[0]!.id, userAnswer: '1', isCorrect: true }],
  ...patch,
})
const attempted = (id: string, when: Date) => recordAttempt(undefined, id, 'correct', when)

describe('30일 학습 기록', () => {
  it('오늘까지 30일을 달을 넘겨 빠짐없이 센다', () => {
    const days = buildActivityDays({ ...emptyState(), activityLog: { '2027-03-02': 4, '2027-02-28': 15 } }, 30, NOW)
    expect(days).toHaveLength(30)
    expect(days[0]!.date).toBe('2027-02-01')
    expect(days.at(-1)).toEqual({ date: '2027-03-02', count: 4, level: 1 })
    expect(days.at(-3)).toEqual({ date: '2027-02-28', count: 15, level: 3 })
    expect(new Set(days.map((d) => d.date)).size).toBe(30)
    expect([0, 1, 4, 5, 14, 15].map(activityLevel)).toEqual([0, 1, 1, 2, 2, 3])
  })

  it('횟수를 세기 전의 날은 풀이 시각과 모의고사로 짐작하되 센 날은 그대로 쓴다', () => {
    const [a, b] = [QUESTIONS[0]!.id, QUESTIONS[1]!.id]
    const state: AppState = {
      ...emptyState(),
      progress: { [a]: attempted(a, at(3, 1)), [b]: attempted(b, at(2, 27)) },
      // 3월 1일의 모의고사는 a와 같은 문제라 한 번만 센다.
      mockExams: [exam('m1', at(3, 1), 60), exam('m2', at(2, 28), 60)],
      activityLog: { '2027-02-27': 9 },
    }
    const count = Object.fromEntries(buildActivityDays(state, 30, NOW).map((d) => [d.date, d.count]))
    expect([count['2027-03-01'], count['2027-02-28'], count['2027-02-27']]).toEqual([1, 1, 9])
    // 그날 처음 세면 짐작한 수에서 이어 간다.
    expect(addActivity(state, at(3, 1, 20), 1)['2027-03-01']).toBe(2)
    expect(addActivity(state, at(3, 2), -1)['2027-03-02']).toBe(0)
  })

  it('오늘 아직 풀지 않았어도 어제까지의 연속 기록은 끊기지 않는다', () => {
    const log = (...days: string[]) => ({
      ...emptyState(),
      activityLog: Object.fromEntries(days.map((d) => [d, 1])),
    })
    expect(computeStreak(emptyState(), NOW)).toEqual({ current: 0, today: false, activeDays: 0 })
    expect(computeStreak(log('2027-03-02', '2027-03-01', '2027-02-28', '2027-02-26'), NOW)).toEqual({
      current: 3,
      today: true,
      activeDays: 4,
    })
    expect(computeStreak(log('2027-03-01', '2027-02-28'), NOW)).toMatchObject({ current: 2, today: false })
    expect(computeStreak(log('2027-02-28'), NOW).current).toBe(0)
    // 되돌려서 0이 된 날은 학습한 날이 아니다.
    expect(computeStreak({ ...emptyState(), activityLog: { '2027-03-02': 0 } }, NOW).activeDays).toBe(0)
  })

  it('점수 추이는 기록 순서와 상관없이 응시한 순서로 만든다', () => {
    const trend = buildScoreTrend([
      exam('late', at(3, 2), 80, { setId: 'set-2' }),
      exam('early', at(2, 1), 45),
    ])
    expect(trend.map((p) => [p.id, p.round, p.score, p.passed])).toEqual([
      ['early', 1, 45, false],
      ['late', 2, 80, true],
    ])
    expect(trend[0]!.label).toBe('랜덤')
    expect(trend[1]!.label).toMatch(/2회/)
    expect(buildScoreTrend([])).toEqual([])
  })

  it('백업에 남고, 병합하면 날짜마다 큰 값을 쓴다', () => {
    const mine = { ...emptyState(), activityLog: { '2027-03-01': 10, '2027-03-02': 3 } }
    const theirs = { ...emptyState(), activityLog: { '2027-03-01': 4, '2027-03-02': 7, '2027-02-01': 1 } }
    const parsed = parseExport(serializeState(mine, NOW))
    expect(parsed.ok && parsed.state.activityLog).toEqual(mine.activityLog)
    expect(mergeStates(mine, theirs).activityLog).toEqual({ '2027-03-01': 10, '2027-03-02': 7, '2027-02-01': 1 })
    expect(mergeStates(mine, emptyState()).activityLog).toEqual(mine.activityLog)
    expect(mergeStates(emptyState(), emptyState()).activityLog).toBeUndefined()
    expect(summarizeMerge(mine, theirs).activityDaysChanged).toBe(2)
  })

  it('날짜나 횟수가 잘못된 백업은 거절한다', () => {
    const broken = (activityLog: unknown) =>
      parseExport(JSON.stringify({ ...JSON.parse(serializeState(emptyState(), NOW)), activityLog })).ok
    expect(broken({ '2027-03-02': 3 })).toBe(true)
    for (const log of [[], { '2027-02-30': 1 }, { '2027-03-02': -1 }, { '2027-03-02': 1.5 }, { '2027-03-02': '3' }]) {
      expect(broken(log), JSON.stringify(log)).toBe(false)
    }
  })
})

describe('공유 코드', () => {
  const state: AppState = {
    ...emptyState(),
    progress: Object.fromEntries(
      QUESTIONS.slice(0, 40).map((q) => [q.id, { ...attempted(q.id, at(3, 1)), note: '한글 메모 🙂' }]),
    ),
    activityLog: { '2027-03-01': 40 },
  }
  afterEach(() => vi.unstubAllGlobals())

  it('압축해서 만들고 그대로 되돌린다', async () => {
    const code = await encodeShareCode(state, NOW)
    expect(code).toMatch(/^ET2Z:[\w-]+$/)
    expect(code.length).toBeLessThan(serializeState(state, NOW).length / 4)
    const result = await decodeShareCode(code)
    expect(result.ok && result.state).toEqual(state)
    // 메신저가 줄을 나눠도 읽는다.
    expect((await decodeShareCode(` ${code.replace(/(.{70})/g, '$1\n')}\n`)).ok).toBe(true)
  })

  it('압축을 지원하지 않으면 압축하지 않은 코드를 쓴다', async () => {
    const zipped = await encodeShareCode(state, NOW)
    vi.stubGlobal('CompressionStream', undefined)
    vi.stubGlobal('DecompressionStream', undefined)
    const code = await encodeShareCode(state, NOW)
    expect(code).toMatch(/^ET2R:[\w-]+$/)
    const result = await decodeShareCode(code)
    expect(result.ok && result.state).toEqual(state)
    const refused = await decodeShareCode(zipped)
    expect(!refused.ok && refused.errors[0]).toMatch(/JSON 파일/)
  })

  it('잘못된 코드는 이유를 알려 주고 거절한다', async () => {
    const code = await encodeShareCode(state, NOW)
    const error = async (raw: string) => {
      const r = await decodeShareCode(raw)
      return r.ok ? 'ok' : r.errors[0]
    }
    expect(await error('  ')).toMatch(/붙여 넣으세요/)
    expect(await error('hello')).toMatch(/공유 코드가 아닙니다/)
    expect(await error(code.slice(0, -40))).toMatch(/손상/)
    expect(await error('ET2Z:%%%')).toMatch(/손상/)
    expect(await error('ET2Z:')).toMatch(/손상/)
    // 형식은 맞지만 이 앱의 데이터가 아닌 경우는 백업 파일과 같은 검증이 막는다.
    expect(await error(`ET2R:${btoa('{"a":1}').replace(/=+$/, '')}`)).not.toBe('ok')
  })

  it('풀면 지나치게 커지는 코드는 중간에 멈춘다', async () => {
    const zeros = new Blob([new Uint8Array(21 * 1024 * 1024)]).stream()
    const zipped = await new Response(zeros.pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()
    const packed = btoa(String.fromCharCode(...new Uint8Array(zipped)))
    const result = await decodeShareCode(`ET2Z:${packed.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`)
    expect(!result.ok && result.errors[0]).toMatch(/손상/)
  })
})

describe('오프라인 QR', () => {
  const cells = (path: string) => {
    const dark = new Set<string>()
    for (const [, x, y, w] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      for (let i = 0; i < Number(w); i++) dark.add(`${Number(x) + i},${y}`)
    }
    return dark
  }

  it('세 모서리에 위치 찾기 무늬가 있고 둘레 4칸은 비어 있다', () => {
    const { size, path } = createQr('ET2Z:sample')!
    const dark = cells(path)
    const n = size - 8
    expect((n - 17) % 4).toBe(0)
    for (const [ox, oy] of [[4, 4], [4 + n - 7, 4], [4, 4 + n - 7]] as const) {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3))
          expect(dark.has(`${ox + x},${oy + y}`)).toBe(ring !== 2)
        }
      }
    }
    for (const cell of dark) {
      const [x, y] = cell.split(',').map(Number) as [number, number]
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(4)
      expect(Math.max(x, y)).toBeLessThan(size - 4)
    }
  })

  it('안정적으로 읽을 수 있는 길이까지만 만든다', () => {
    expect(createQr('')).toBeNull()
    expect(createQr('a'.repeat(MAX_QR_LENGTH))).not.toBeNull()
    expect(createQr('a'.repeat(MAX_QR_LENGTH + 1))).toBeNull()
  })
})

describe('시험지 인쇄 대상', () => {
  it('겹치는 문항을 빼고 40문항에서 자른다', () => {
    const exam = toPrintExam('  전체  ', [...QUESTIONS, ...QUESTIONS])!
    expect(exam.title).toBe('전체')
    expect(exam.questions.map((q) => q.id)).toEqual(QUESTIONS.slice(0, MAX_PRINT_QUESTIONS).map((q) => q.id))
    expect(exam.omitted).toBe(QUESTIONS.length - MAX_PRINT_QUESTIONS)
    expect(toPrintExam('없음', [])).toBeNull()
    expect(toPrintExam(' ', QUESTIONS.slice(0, 1))).toMatchObject({ title: '모의 시험지', omitted: 0 })
  })

  it('고른 조건을 제목으로 쓴다', () => {
    expect(practicePrintTitle({ ...DEFAULT_FILTERS, mode: 'wrong' })).toMatch(/^오답 문제/)
    expect(practicePrintTitle({ ...DEFAULT_FILTERS, mode: 'all', subcategory: 'java', difficulty: 2 })).toBe(
      '전체 문제 · Java · 난이도 2',
    )
  })

  it('모든 문항에 답란과 대표 정답이 있고, 출력 줄 수는 드러나지 않는다', () => {
    const multiline = new Set<string>()
    for (const q of QUESTIONS) {
      const space = answerSpace(q)
      expect(printedAnswer(q).trim(), q.id).not.toBe('')
      if (q.type === 'code-blank') {
        expect(space.kind === 'blanks' && space.labels.length, q.id).toBeGreaterThan(0)
        for (const label of space.kind === 'blanks' ? space.labels : []) expect(printedAnswer(q)).toContain(label)
      } else {
        expect(printedAnswer(q)).toBe(q.answers[0])
        if (q.matchMode === 'exact-multiline' && q.type !== 'essay') multiline.add(JSON.stringify(space))
      }
    }
    expect(multiline.size).toBe(1)
  })
})

describe('문제 인덱스', () => {
  it('전체 문제와 순서까지 같다', () => {
    expect(QUESTION_META).toEqual(
      QUESTIONS.map(({ id, category, subcategory, type, difficulty, title, tags, source }) => ({
        id, category, subcategory, type, difficulty, title, tags, source,
      })),
    )
  })

  it('인덱스만으로 계산한 예상 점수와 약점, 출제 구성이 전체 문제로 계산한 것과 같다', () => {
    const progress = Object.fromEntries(
      QUESTIONS.filter((_, i) => i % 3 === 0).map((q, i) => [q.id, recordAttempt(undefined, q.id, i % 2 === 0 ? 'correct' : 'wrong', NOW)]),
    )
    expect(estimateScore(QUESTION_META, progress, NOW)).toEqual(estimateScore(QUESTIONS, progress, NOW))
    expect(analyzeWeakTags(QUESTION_META, progress, 6, NOW)).toEqual(analyzeWeakTags(QUESTIONS, progress, 6, NOW))
    const seeded = () => {
      let n = 0
      return () => (n = (n * 16807 + 7) % 2147483647) / 2147483647
    }
    expect(generateMockExam(QUESTION_META, seeded()).map((q) => q.id)).toEqual(
      generateMockExam(QUESTIONS, seeded()).map((q) => q.id),
    )
  })

  it('전체 문제는 한 번만 받아 둔다', async () => {
    const first = loadQuestions()
    expect(loadQuestions()).toBe(first)
    expect(await first).toHaveLength(QUESTIONS.length)
    expect(loadedQuestions()).toHaveLength(QUESTIONS.length)
  })
})

describe('음성 암기 카드', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  const setup = () => {
    const log: string[] = []
    const spoken: SpeechSynthesisUtterance[] = []
    const cancel = vi.fn()
    const stop = playCard({
      card: { front: '정규화 1NF → 2NF', back: '부분 함수 종속 제거', mnemonic: '도부이결다조' },
      synth: { speak: (u) => void spoken.push(u), cancel },
      createUtterance: (text) => ({ text }) as SpeechSynthesisUtterance,
      getRate: () => 1.2,
      onPhase: (p: TtsPhase) => log.push(p.name === 'wait' ? `wait${p.seconds}` : p.name),
      onFlip: () => log.push('flip'),
      onDone: () => log.push('done'),
      onError: () => log.push('error'),
    })
    const end = (i: number) => spoken[i]!.onend!({} as SpeechSynthesisEvent)
    return { log, spoken, cancel, stop, end }
  }

  it('질문을 읽고 3초 뒤에 뒤집어 정답과 암기 요령을 읽고, 1.5초 뒤에 끝난다', () => {
    const { log, spoken, end } = setup()
    expect(spoken[0]).toMatchObject({ text: speakable('정규화 1NF → 2NF'), lang: 'ko-KR', rate: 1.2 })
    end(0)
    vi.advanceTimersByTime(2999)
    expect(log).toEqual(['question', 'wait3', 'wait2', 'wait1'])
    vi.advanceTimersByTime(1)
    expect(log.slice(-2)).toEqual(['flip', 'answer'])
    expect(spoken[1]!.text).toContain('도부이결다조')
    end(1)
    vi.advanceTimersByTime(1499)
    expect(log).not.toContain('done')
    vi.advanceTimersByTime(1)
    expect(log.slice(-2)).toEqual(['next', 'done'])
  })

  it('멈추면 소리를 끊고 예약한 동작이나 늦게 온 이벤트를 무시한다', () => {
    const { log, cancel, stop, end, spoken } = setup()
    end(0)
    cancel.mockClear()
    stop()
    stop()
    expect(cancel).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60_000)
    end(0)
    expect(log).toEqual(['question', 'wait3'])
    expect(spoken).toHaveLength(1)
  })

  it('끝 이벤트가 오지 않아도 다음으로 넘어가고, 오류가 나면 멈춘다', () => {
    const silent = setup()
    vi.advanceTimersByTime(20_000)
    expect(silent.log).toContain('flip')
    const failed = setup()
    failed.spoken[0]!.onerror!({} as SpeechSynthesisErrorEvent)
    vi.advanceTimersByTime(60_000)
    expect(failed.log).toEqual(['question', 'error'])
  })
})
