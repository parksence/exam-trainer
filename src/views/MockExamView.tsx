import { Check, ChevronDown, ChevronLeft, ChevronRight, Download, Flag, Printer, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CategoryIcon } from '../components/category.tsx'
import { CkaWorkspace } from '../components/CkaWorkspace.tsx'
import { OpenBookBar, OpenBookLinks } from '../components/DocsAndLab.tsx'
import type { K8sCluster } from '../lib/k8sCluster.ts'
import { seedClusterForQuestion } from '../lib/k8sScenarios.ts'
import {
  AnswerCompare,
  AnswerInput,
  QuestionBadges,
  QuestionReview,
  QuestionSplit,
} from '../components/question.tsx'
import { Scratchpad } from '../components/Scratchpad.tsx'
import { Badge, Button, ConfirmDialog, cx, Panel, Segmented } from '../components/ui.tsx'
import { CATEGORIES, CATEGORY_BY_ID } from '../data/categories.ts'
import type { LoadedStore } from '../hooks/useExamStore.ts'
import { downloadText } from '../lib/download.ts'
import { type PrintExam, toPrintExam } from '../lib/examPrint.ts'
import type { MockSessionStore } from '../hooks/useMockSession.ts'
import { examSetLabel, formatClock, formatDateTime, formatDuration } from '../lib/format.ts'
import { deadlineOf, elapsedTick, examSections, isAnswered, type MockSession, setStats } from '../lib/mock.ts'
import { buildWrongNotesMarkdown, wrongEntriesFromRecord } from '../lib/wrongNotes.ts'
import {
  EXAM_PRESETS,
  type ExamPreset,
  fitCounts,
  generateMockExam,
  minCorrect,
  questionPoints,
  recentExamQuestionIds,
  scaleCounts,
} from '../lib/srs.ts'
import type { MockExamRecord } from '../types/exam.ts'
import { MockHistory } from './DashboardView.tsx'

export function MockExamView({
  store,
  mock,
  recordId,
  onSelectRecord,
  onReviewWrong,
  onPrint,
  onExit,
  theme,
}: {
  store: LoadedStore
  mock: MockSessionStore
  recordId: string | undefined
  onSelectRecord: (id: string | undefined) => void
  onReviewWrong: () => void
  onPrint: (exam: PrintExam | null) => void
  onExit?: () => void
  theme?: { dark: boolean; toggle: () => void }
}) {
  const record = store.state.mockExams.find((m) => m.id === recordId)
  if (record) {
    return (
      <ExamResult
        key={record.id}
        record={record}
        store={store}
        onBack={() => onSelectRecord(undefined)}
        onReviewWrong={onReviewWrong}
        onPrint={onPrint}
      />
    )
  }
  if (mock.session) {
    return <ExamRunner session={mock.session} mock={mock} store={store} onExit={onExit} theme={theme} />
  }
  return <ExamStart store={store} onStart={mock.start} onSelectRecord={onSelectRecord} onPrint={onPrint} />
}

// ---------- 시작 ----------

const PRESET_OPTIONS = (Object.keys(EXAM_PRESETS) as ExamPreset[]).map((value) => ({
  value,
  label: `${EXAM_PRESETS[value].label} (${CATEGORIES.map((c) => EXAM_PRESETS[value].counts[c.id]).join(':')})`,
}))

const PRESET_NOTES: Record<ExamPreset, string> = {
  standard: '네 영역을 고르게 점검하는 기본 비중입니다.',
  trend: '2025~2026년 경향에 맞춰 코드와 SQL·데이터베이스를 13문항(65%)으로 늘렸습니다.',
}

function ExamStart({
  store,
  onStart,
  onSelectRecord,
  onPrint,
}: {
  store: LoadedStore
  onStart: MockSessionStore['start']
  onSelectRecord: (id: string) => void
  onPrint: (exam: PrintExam | null) => void
}) {
  const { track, mockSets } = store
  const sizes = track.examSizes
  const [size, setSize] = useState(sizes?.[0])
  const [limit, setLimit] = useState('full')
  // 규모를 고르는 시험은 규모마다 시간이 정해져 있다.
  const fullMinutes = size?.minutes ?? track.examDurationMin
  const limits = [
    { value: 'full', label: `${fullMinutes}분 실전` },
    ...(sizes ? [] : [{ value: 'focus', label: `${track.focusDurationMin}분 집중` }]),
    { value: 'none', label: '제한 없음' },
  ]
  const [preset, setPreset] = useState<ExamPreset>('standard')
  const [includeCustom, setIncludeCustom] = useState(false)
  const customCount = store.state.customQuestions.length
  const pool = includeCustom ? store.questions : store.questions.filter((q) => q.source === 'builtin')
  // 출제 비중을 고르는 것은 실기뿐이고, 다른 시험은 정해진 비중을 쓴다.
  const presets = track.id === 'eip-practical'
  const wanted = presets
    ? EXAM_PRESETS[preset].counts
    : size
      ? (size.counts ?? scaleCounts(track.defaultExamCounts, size.total))
      : track.defaultExamCounts
  const counts = fitCounts(wanted, pool)
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  const total = sum(Object.values(counts))
  const fullTotal = sum(Object.values(wanted))
  const records = [...store.state.mockExams].reverse()
  const stats = setStats(store.state.mockExams)
  const limitSec = limit === 'none' ? null : (limit === 'full' ? fullMinutes : track.focusDurationMin) * 60
  const startRandom = () => {
    const recentQuestionIds = recentExamQuestionIds(store.state.mockExams)
    onStart(
      limitSec,
      generateMockExam(pool, { recentQuestionIds, counts, grouped: track.groupedExam }).map((q) => q.id),
    )
  }
  return (
    <div className="space-y-4">
      <Panel>
        <h1 className="text-lg font-bold">{track.groupedExam ? '과목별 모의고사' : `${total}문항 ${size === sizes?.[0] ? '실전 ' : ''}모의고사`}</h1>
        <p className="mt-1 text-sm text-sub">
          {total}문항이 나오고{' '}
          {track.categoryWeights ? '배점은 영역별 비중에 따라 다릅니다' : `문항당 ${Math.round(10000 / total) / 100}점입니다`}.{' '}
          {track.passScore}점 이상이면 합격입니다.
          {track.minCategoryScore !== undefined &&
            ` 한 과목이라도 ${track.minCategoryScore}점에 못 미치면 과락으로 불합격입니다.`}{' '}
          {size ? '규모와 ' : ''}시간 제한을 고른 뒤 {mockSets.length > 0 ? '고정 회차나 랜덤 출제로 ' : ''}시작하세요.
        </p>
        {total < fullTotal && (
          <p className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-sm">
            <strong className="text-warn">문제 준비 중</strong> 실전 구성은 {fullTotal}문항이지만 지금은 준비된 {total}
            문항만 출제합니다.
          </p>
        )}
        {sizes && (
          <div role="group" aria-label="응시 규모" className={cx('mt-3 grid gap-2', sizes.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3')}>
            {sizes.map((s) => {
              const perSubject = s.total / track.categories.length
              const split = s.counts ?? scaleCounts(track.defaultExamCounts, s.total)
              return (
                <button
                  key={s.total}
                  type="button"
                  aria-pressed={s === size}
                  onClick={() => setSize(s)}
                  className={cx(
                    'min-h-11 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                    s === size ? 'border-accent-fill bg-accent-soft' : 'border-control bg-surface hover:bg-sunken/70',
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2 text-[15px] font-bold tabular-nums">
                    {s.label}
                    <span className={cx('text-sm', s === size ? 'text-accent' : 'text-sub')}>{s.minutes}분</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-sub tabular-nums">
                    {track.minCategoryScore === undefined
                      ? `영역별 ${track.categories.map((c) => split[c.id]).join(':')} · ${track.passScore}점 이상 합격`
                      : `과목마다 ${perSubject}문항, ${minCorrect(perSubject, track.minCategoryScore)}문항 미만이면 과락`}
                  </span>
                </button>
              )
            })}
          </div>
        )}
        <Segmented
          label="시간 제한"
          className="mt-3 sm:max-w-sm"
          options={limits}
          value={limit}
          onChange={setLimit}
        />
        <p className="mt-2 text-xs text-muted">
          답안은 자동으로 저장됩니다. 다른 화면으로 가거나 창을 닫아도 시간은 계속 흐릅니다.
        </p>
        {track.features.openBookDocs && <OpenBookLinks docs={track.features.openBookDocs} className="mt-2" />}
      </Panel>

      {mockSets.length > 0 && (
        <section>
          <h2 className="px-1 text-[15px] font-bold">회차별 고정 모의고사 (1~{mockSets.length}회)</h2>
          <p className="mb-2 px-1 text-xs text-muted">
            {track.id === 'cka'
              ? '실제 CKA 시험과 같은 17문항(120분 · 비중 5:4:3:3:2)으로 구성했고 회차끼리 문항이 겹치지 않습니다.'
              : '회차마다 문항이 정해져 있고 서로 겹치지 않습니다. 출제 비중은 모두 8:3:4:5이며, 프린터 버튼으로 종이 시험지와 해설지를 뽑을 수 있습니다.'}
          </p>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {mockSets.map((set) => {
              const s = stats.get(set.id)
              return (
                <li
                  key={set.id}
                  className="flex items-center gap-2 rounded-2xl border bg-surface p-3.5 shadow-card"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="flex flex-wrap items-center gap-1.5 text-[15px] font-bold">
                      고정 {set.round}회
                      {s && <Badge tone={s.passed ? 'ok' : 'bad'}>{s.passed ? '합격' : '불합격'}</Badge>}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      {s ? `최고 ${s.best}점 · ${s.attempts}회 응시` : '아직 응시하지 않음'}
                    </p>
                  </div>
                  <Button
                    aria-label={`고정 ${set.round}회 시험지 인쇄`}
                    title="시험지 인쇄"
                    className="shrink-0 px-0"
                    onClick={() =>
                      onPrint(
                        toPrintExam(
                          `${track.name} 고정 모의고사 ${set.round}회`,
                          set.questionIds.flatMap((id) => store.byId.get(id) ?? []),
                        ),
                      )
                    }
                  >
                    <Printer size={18} aria-hidden />
                  </Button>
                  <Button
                    variant={s ? 'secondary' : 'primary'}
                    aria-label={`고정 ${set.round}회 ${s ? '재응시' : '시작'}`}
                    className="shrink-0"
                    onClick={() => onStart(limitSec, set.questionIds, set.id)}
                  >
                    {s ? '재응시' : '시작'}
                  </Button>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <Panel>
        <h2 className="text-[15px] font-bold">랜덤 모의고사</h2>
        <p className="mt-0.5 text-xs text-muted">
          {presets ? '고른 출제 비중으로' : track.groupedExam ? '과목 순서대로 같은 수만큼' : '실제 시험의 비중에 맞춰'} 매번 새로 뽑습니다. 최근 두 번의 시험에 나온 문제는 되도록 뺍니다.
        </p>
        {presets && (
          <>
            <Segmented
              label="출제 비중"
              className="mt-3 sm:max-w-sm"
              options={PRESET_OPTIONS}
              value={preset}
              onChange={setPreset}
            />
            <p className="mt-1.5 text-xs text-muted">{PRESET_NOTES[preset]}</p>
          </>
        )}
        <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {track.categories.map((c) => (
            <li key={c.id} className="flex items-center gap-2.5 rounded-xl bg-sunken px-2.5 py-2 text-sm">
              <CategoryIcon id={c.id} small />
              <span className="min-w-0">
                <span className="block text-xs text-muted">{c.label}</span>
                <span className="font-bold tabular-nums">
                  {counts[c.id] ?? 0}문항
                  {track.categoryWeights && ` · ${track.categoryWeights[c.id]}%`}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {customCount > 0 && (
          <label className="mt-1 flex min-h-11 items-center gap-2 text-sm md:min-h-9">
            <input
              type="checkbox"
              className="size-4 accent-accent-solid"
              checked={includeCustom}
              onChange={(e) => setIncludeCustom(e.target.checked)}
            />
            내 문제 포함하기
            <span className="text-xs text-muted">{customCount}개를 출제 후보에 넣습니다</span>
          </label>
        )}
        <Button variant="primary" className="mt-3 w-full sm:w-auto sm:px-6" onClick={startRandom}>
          {size ? `${size.label} 시작` : '랜덤 시험 시작'}
        </Button>
      </Panel>

      <section>
        <h2 className="mb-2 px-1 text-[15px] font-bold">응시 기록</h2>
        {records.length === 0 ? (
          <Panel>
            <p className="text-sm text-muted">아직 응시 기록이 없습니다.</p>
          </Panel>
        ) : (
          <MockHistory categories={track.categories} records={records} onSelect={onSelectRecord} />
        )}
      </section>
    </div>
  )
}

// ---------- 응시 ----------

function ExamClock({ session, compact = false }: { session: MockSession; compact?: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const deadline = deadlineOf(session)
  if (deadline === null) {
    const elapsed = Math.max(0, Math.floor((now - Date.parse(session.startedAt)) / 1000))
    return compact ? (
      <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-slate-200/90 bg-slate-50 px-2 font-mono text-xs font-semibold whitespace-nowrap text-slate-700 tabular-nums dark:border-white/[0.09] dark:bg-[#0B0E14] dark:text-slate-200 sm:px-2.5">
        <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
        {formatClock(elapsed)}
      </span>
    ) : (
      <span className="text-sm font-semibold tabular-nums">경과 {formatClock(elapsed)}</span>
    )
  }
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  if (compact) {
    return (
      <span
        role="timer"
        aria-label="남은 시간"
        className={cx(
          'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 font-mono text-[12px] font-bold tracking-wide whitespace-nowrap tabular-nums sm:px-2.5 sm:text-[13px]',
          left <= 300
            ? 'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300'
            : left <= 900
              ? 'border-amber-500/40 bg-amber-500/12 text-amber-600 dark:text-amber-300'
              : 'border-slate-200/90 bg-slate-50 text-slate-800 dark:border-white/[0.09] dark:bg-[#0B0E14] dark:text-slate-100',
        )}
      >
        <span
          className={cx(
            'size-1.5 shrink-0 rounded-full',
            left <= 300 ? 'bg-rose-500' : left <= 900 ? 'bg-amber-400' : 'bg-emerald-500',
          )}
          aria-hidden
        />
        {formatClock(left)}
      </span>
    )
  }
  return (
    <span
      role="timer"
      aria-label="남은 시간"
      className={cx('text-lg font-bold tracking-tight tabular-nums', left <= 300 && 'text-bad')}
    >
      {formatClock(left)}
    </span>
  )
}

function ExamRunner({
  session,
  mock,
  store,
  onExit,
  theme,
}: {
  session: MockSession
  mock: MockSessionStore
  store: LoadedStore
  onExit?: () => void
  theme?: { dark: boolean; toggle: () => void }
}) {
  const [showPlate, setShowPlate] = useState(false)
  const [dialog, setDialog] = useState<'submit' | 'discard' | null>(null)
  // CKA 17문항 각각의 인메모리 클러스터 상태를 문항 이동 시에도 독립적으로 보존한다.
  const clustersRef = useRef<Map<string, K8sCluster>>(new Map())
  const { questionIds, current } = session
  const total = questionIds.length
  const id = questionIds[current]!
  const question = store.byId.get(id)!
  const flagged = session.flags.includes(id)
  const answered = questionIds.filter((q) => isAnswered(session, q)).length
  const points = useMemo(
    () =>
      questionPoints(
        questionIds.flatMap((q) => store.byId.get(q)?.category ?? []),
        question.category,
        store.track,
      ),
    [questionIds, store.byId, store.track, question.category],
  )

  const sections = useMemo(
    () => (store.track.groupedExam ? examSections(questionIds, (q) => store.byId.get(q)?.category) : null),
    [questionIds, store.byId, store.track],
  )

  const { addTime } = mock
  useEffect(() => {
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      addTime(id, elapsedTick(last, now, document.visibilityState === 'visible'))
      last = now
    }
    const timer = setInterval(tick, 1000)
    // 화면이 다시 보일 때 가려져 있던 시간이 더해지지 않도록 기준 시각만 옮긴다.
    const onVisibility = () => {
      last = performance.now()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      tick()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [id, addTime])

  const move = (next: number) => {
    if (next < 0 || next >= total) return
    mock.update(() => ({ current: next }))
    window.scrollTo(0, 0)
  }

  const toggleFlag = () => {
    mock.update((s) => ({
      flags: flagged ? s.flags.filter((f) => f !== id) : [...s.flags, id],
    }))
  }

  // 모의고사 단축키: Alt+←/→ 문항 이동, Alt+F 다시 확인 토글
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (current > 0) move(current - 1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (current < total - 1) move(current + 1)
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        toggleFlag()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const plateButton = (qid: string, i: number) => {
    const done = isAnswered(session, qid)
    const flag = session.flags.includes(qid)
    return (
      <button
        key={qid}
        type="button"
        aria-current={i === current ? 'true' : undefined}
        aria-label={`${i + 1}번, ${done ? '작성됨' : '미작성'}${flag ? ', 다시 확인' : ''}`}
        onClick={() => {
          move(i)
          // 과목별 번호판은 휴대폰 화면을 거의 다 덮으므로 고르면 접는다.
          if (sections && !window.matchMedia('(min-width: 48rem)').matches) setShowPlate(false)
        }}
        className={cx(
          'relative rounded-xl border tabular-nums transition-colors md:min-h-9 md:text-sm',
          // 한 줄에 10개를 넣어 80문항도 한 화면에 보이게 한다.
          sections ? 'min-h-10 text-xs md:rounded-lg' : 'min-h-11 text-sm',
          flag
            ? 'border-warn-fill/50 bg-warn-soft text-warn'
            : done
              ? 'border-transparent bg-accent-soft text-accent'
              : 'border-control bg-surface text-sub',
          done && 'font-semibold',
          i === current && 'ring-2 ring-accent-fill',
        )}
      >
        {i + 1}
        {flag && <Flag size={sections ? 8 : 10} aria-hidden className="absolute top-0.5 right-0.5 fill-current" />}
      </button>
    )
  }

  // CKA 모의고사는 실제 PSI Bridge + XFCE처럼 100dvh 풀스크린 시험 셸로 실행한다.
  if (store.track.id === 'cka') {
    const clusterKey = `${session.id}:${id}`
    if (!clustersRef.current.has(clusterKey)) {
      clustersRef.current.set(clusterKey, seedClusterForQuestion(question, session.answers[id] ?? ''))
    }
    const activeCluster = clustersRef.current.get(clusterKey)!

    return (
      <>
        <CkaWorkspace
          key={id}
          question={question}
          value={session.answers[id] ?? ''}
          onChange={(value) => mock.update((s) => ({ answers: { ...s.answers, [id]: value } }))}
          mode="mock"
          externalCluster={activeCluster}
          onResetExternalCluster={() => {
            const fresh = seedClusterForQuestion(question, '')
            clustersRef.current.set(clusterKey, fresh)
            return fresh
          }}
          footerCenter={
            <button
              type="button"
              onClick={() => setDialog('discard')}
              className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
            >
              시험 중단
            </button>
          }
          topBar={{
            index: current,
            total,
            items: questionIds.map((qid) => ({
              id: qid,
              title: store.byId.get(qid)?.title ?? qid,
              solved: isAnswered(session, qid),
              flagged: session.flags.includes(qid),
            })),
            weightLabel: `Weight ${Math.round(points * 100) / 100}%`,
            flagged,
            flagLabel: 'Flag',
            onToggleFlag: toggleFlag,
            onSelectIndex: move,
            onPrev: () => move(current - 1),
            onNext: () => move(current + 1),
            canPrev: current > 0,
            canNext: current < total - 1,
            onExit: onExit ?? (() => setDialog('discard')),
            timerNode: <ExamClock session={session} compact />,
            primaryActionLabel: 'End Exam',
            onPrimaryAction: () => setDialog('submit'),
            themeToggle: theme,
          }}
        />
        <ConfirmDialog
          open={dialog === 'submit'}
          title="답안을 제출할까요?"
          confirmLabel="제출"
          onCancel={() => setDialog(null)}
          onConfirm={() => mock.submit()}
        >
          <p className="text-sm text-sub">
            {total}문항 중 {answered}문항을 작성했습니다.
            {answered < total && ` 남은 ${total - answered}문항은 오답으로 채점됩니다.`}
          </p>
        </ConfirmDialog>
        <ConfirmDialog
          open={dialog === 'discard'}
          title="시험을 그만둘까요?"
          confirmLabel="그만두기"
          danger
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null)
            mock.discard()
          }}
        >
          <p className="text-sm text-sub">지금까지 쓴 답안은 저장되지 않습니다.</p>
        </ConfirmDialog>
      </>
    )
  }

  return (
    <div className="space-y-3">
      <h1 className="sr-only">모의고사 응시</h1>
      <div className="sticky top-14 z-10 -mx-3 -mt-3 border-b bg-surface/85 px-3 backdrop-blur-md py-1.5 md:-mx-4 md:-mt-4 md:px-4">
        <div className="flex flex-wrap items-center gap-x-2">
          <ExamClock session={session} />
          {/* 휴대폰에서는 둘째 줄로 내려간다. */}
          {store.track.features.openBookDocs && (
            <OpenBookBar
              docs={store.track.features.openBookDocs}
              className="order-last w-full md:order-none md:ml-2 md:w-auto"
            />
          )}
          <Button
            variant="ghost"
            aria-expanded={showPlate}
            aria-controls="exam-plate"
            onClick={() => setShowPlate(!showPlate)}
            className="ml-auto"
          >
            <span className="tabular-nums">
              작성 {answered} / {total}
            </span>
            <ChevronDown
              size={16}
              aria-hidden
              className={cx('transition-transform', showPlate && 'rotate-180')}
            />
          </Button>
          <Button variant="primary" onClick={() => setDialog('submit')}>
            제출하기
          </Button>
        </div>
        {showPlate && (
          <div id="exam-plate" className="max-h-[calc(100dvh-11rem)] overflow-y-auto px-0.5 pt-1.5 pb-1">
            {sections ? (
              <div className="grid gap-x-5 gap-y-1.5 md:grid-cols-2">
                {sections.map((section, n) => (
                  <section key={section.category} aria-label={CATEGORY_BY_ID[section.category].label}>
                    <h2 className="mb-0.5 flex justify-between gap-2 text-xs font-semibold text-sub">
                      <span className="truncate">
                        {n + 1}과목 {CATEGORY_BY_ID[section.category].label}
                      </span>
                      <span className="shrink-0 font-medium text-muted tabular-nums">
                        {section.questionIds.filter((q) => isAnswered(session, q)).length} / {section.questionIds.length}
                      </span>
                    </h2>
                    <div className="grid grid-cols-10 gap-1">
                      {section.questionIds.map((qid, i) => plateButton(qid, section.start + i))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">{questionIds.map(plateButton)}</div>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge>미작성</Badge>
              <Badge tone="accent">작성됨</Badge>
              <Badge tone="warn">
                <Flag size={10} aria-hidden className="fill-current" />
                다시 확인
              </Badge>
              <Button variant="ghost" className="ml-auto" onClick={() => setDialog('discard')}>
                시험 그만두기
              </Button>
            </div>
          </div>
        )}
      </div>

      <Panel>
          <header className="mb-3 flex items-start justify-between gap-2">
            <div className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 md:min-h-9">
              {/* 제목과 세부 과목이 풀이의 힌트가 되므로 채점이 끝난 결과 화면에서만 보여 준다. */}
              <h2 className="text-lg leading-snug font-bold whitespace-nowrap tabular-nums">
                문제 {current + 1} / {total}
              </h2>
              {session.setId && <Badge tone="accent">{examSetLabel(session.setId)}</Badge>}
              <Badge>{Math.round(points * 100) / 100}점</Badge>
              {sections && <Badge>{CATEGORY_BY_ID[question.category].label}</Badge>}
            </div>
            <Button
              aria-pressed={flagged}
              variant={flagged ? 'warn' : 'secondary'}
              className="shrink-0"
              onClick={toggleFlag}
            >
              <Flag size={16} aria-hidden className={cx(flagged && 'fill-current')} />
              다시 확인
            </Button>
          </header>
          <QuestionSplit key={id} question={question}>
            <AnswerInput
              question={question}
              value={session.answers[id] ?? ''}
              onChange={(value) => mock.update((s) => ({ answers: { ...s.answers, [id]: value } }))}
              onSubmit={() => move(current + 1)}
              memoryKey={`${session.id}:${id}`}
            />
            <div className="flex justify-between gap-2">
              <Button disabled={current === 0} onClick={() => move(current - 1)}>
                <ChevronLeft size={16} aria-hidden />
                이전 문항
              </Button>
              {current === total - 1 ? (
                <Button variant="primary" onClick={() => setDialog('submit')}>
                  제출하기
                </Button>
              ) : (
                <Button onClick={() => move(current + 1)}>
                  다음 문항
                  <ChevronRight size={16} aria-hidden />
                </Button>
              )}
            </div>
            <Scratchpad
              storageKey={`${session.id}:${id}`}
              defaultTab={question.code && question.code.language !== 'yaml' ? 'table' : 'memo'}
            />
          </QuestionSplit>
        </Panel>

      <ConfirmDialog
        open={dialog === 'submit'}
        title="답안을 제출할까요?"
        confirmLabel="제출"
        onCancel={() => setDialog(null)}
        onConfirm={() => mock.submit()}
      >
        {answered < total ? (
          <p>
            아직 답을 쓰지 않은 문항이 <strong className="text-bad">{total - answered}개</strong>{' '}
            있습니다. 제출하면 오답으로 처리됩니다.
          </p>
        ) : (
          <p>모든 문항에 답을 썼습니다. 제출한 뒤에는 답을 고칠 수 없습니다.</p>
        )}
        {session.flags.length > 0 && <p className="mt-1">다시 확인 표시가 {session.flags.length}개 남았습니다.</p>}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'discard'}
        title="시험을 그만둘까요?"
        confirmLabel="그만두기"
        danger
        onCancel={() => setDialog(null)}
        onConfirm={mock.discard}
      >
        <p>작성한 답이 사라지고 기록도 남지 않습니다.</p>
      </ConfirmDialog>
    </div>
  )
}

// ---------- 결과 ----------

function ExamResult({
  record,
  store,
  onBack,
  onReviewWrong,
  onPrint,
}: {
  record: MockExamRecord
  store: LoadedStore
  onBack: () => void
  onReviewWrong: () => void
  onPrint: (exam: PrintExam | null) => void
}) {
  const [openId, setOpenId] = useState<string>()
  const wrongCount = record.answers.filter((a) => !a.isCorrect).length
  const slowest = record.answers
    .map((a, i) => ({ id: a.questionId, number: i + 1, seconds: a.timeSpentSec ?? 0 }))
    .filter((a) => a.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 3)

  return (
    <div className="space-y-3">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[13px] font-medium tracking-normal text-sub">모의고사 결과{record.setId && ` · ${examSetLabel(record.setId)}`} · {formatDateTime(record.completedAt)}</h1>
            <p className="flex items-center gap-2" aria-live="polite">
              <span className="text-4xl leading-tight font-extrabold tracking-tight tabular-nums">{record.score}점</span>
              <Badge tone={record.passed ? 'ok' : 'bad'}>{record.passed ? '합격' : '불합격'}</Badge>
              <span className="text-sm text-muted">{formatDuration(record.durationSec)}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={wrongCount === 0} onClick={onReviewWrong}>
              틀린 문제 복습하러 가기
            </Button>
            {wrongCount > 0 && (
              <Button
                onClick={() => {
                  const entries = wrongEntriesFromRecord(record, store.byId)
                  const md = buildWrongNotesMarkdown(
                    `${store.track.shortName} 모의고사 오답 노트`,
                    store.track,
                    entries,
                  )
                  downloadText(md, `nody-pass-${store.track.id}-wrong-notes.md`)
                }}
              >
                <Download size={16} aria-hidden />
                오답 노트 (.md)
              </Button>
            )}
            <Button
              onClick={() =>
                onPrint(
                  toPrintExam(
                    `${store.track.shortName} 모의고사 ${record.setId ? examSetLabel(record.setId) : '랜덤'} 시험지`,
                    record.answers.flatMap((a) => store.byId.get(a.questionId) ?? []),
                  ),
                )
              }
            >
              <Printer size={16} aria-hidden />
              시험지 인쇄
            </Button>
            <Button onClick={onBack}>목록으로</Button>
          </div>
        </div>
        {record.failedCategories && (
          <p className="mt-3 rounded-xl bg-bad-soft px-3 py-2 text-sm">
            <strong className="text-bad">과락</strong>{' '}
            {record.failedCategories.map((id) => CATEGORY_BY_ID[id].label).join(', ')} 과목이{' '}
            {store.track.minCategoryScore}점에 못 미쳤습니다.
            {record.score >= store.track.passScore && ` 평균은 ${record.score}점이지만 불합격입니다.`}
          </p>
        )}
        <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {store.track.categories.map((c) => {
            const s = record.categoryScores[c.id] ?? { correct: 0, total: 0 }
            const failed = record.failedCategories?.includes(c.id)
            return (
              <li
                key={c.id}
                className={cx(
                  'flex items-center gap-2.5 rounded-xl px-2.5 py-2',
                  failed ? 'bg-bad-soft ring-1 ring-bad-fill/60' : 'bg-sunken',
                )}
              >
                <CategoryIcon id={c.id} small />
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-xs', failed ? 'text-sub' : 'text-muted')}>{c.label}</span>
                  {store.track.minCategoryScore !== undefined && s.total > 0 ? (
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm tabular-nums">
                      <strong className={cx(failed && 'text-bad')}>{Math.round((s.correct / s.total) * 100)}점</strong>
                      <span className={cx('text-xs', failed ? 'text-sub' : 'text-muted')}>
                        {s.correct} / {s.total}
                      </span>
                      {failed && (
                        <span className="rounded-md bg-bad-fill px-1.5 py-0.5 text-xs font-bold text-white dark:text-canvas">
                          과락
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-sm font-bold tabular-nums">
                      {s.correct} / {s.total}
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
        {slowest.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold text-muted">오래 걸린 문항</h2>
            {slowest.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={`${s.number}번 문항으로 이동, ${formatDuration(s.seconds)}`}
                onClick={() =>
                  document.getElementById(`result-${s.number}`)?.scrollIntoView({ block: 'start' })
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-warn-soft px-3 text-sm font-semibold text-warn tabular-nums md:min-h-8"
              >
                {s.number}번 <span className="font-medium">{formatDuration(s.seconds)}</span>
              </button>
            ))}
          </div>
        )}
      </Panel>

      <ol className="space-y-2">
        {record.answers.map((a, i) => {
          const question = store.byId.get(a.questionId)
          const open = openId === a.questionId
          return (
            <li
              key={a.questionId}
              id={`result-${i + 1}`}
              className="scroll-mt-18 rounded-2xl border bg-surface p-3.5 shadow-card"
            >
              <div className="mb-2 flex items-center gap-2">
                {a.isCorrect ? (
                  <Check size={18} role="img" aria-label="정답" className="shrink-0 text-ok" />
                ) : (
                  <X size={18} role="img" aria-label="오답" className="shrink-0 text-bad" />
                )}
                <h2 className="min-w-0 flex-1 text-[15px] font-bold">
                  {i + 1}. {question?.title ?? '삭제된 문제'}
                </h2>
                {a.timeSpentSec !== undefined && (
                  <span className="shrink-0 text-xs text-muted tabular-nums">
                    <span className="sr-only">소요 시간 </span>
                    {formatDuration(a.timeSpentSec)}
                  </span>
                )}
                {a.selfOverridden && <Badge tone="warn">자가 정답</Badge>}
              </div>
              {question && (
                <>
                  <div className="mb-2 flex flex-wrap gap-1">
                    <QuestionBadges question={question} />
                  </div>
                  <AnswerCompare question={question} userAnswer={a.userAnswer} correct={a.isCorrect} />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? undefined : a.questionId)}
                    >
                      {open ? '해설 닫기' : '문제와 해설 보기'}
                    </Button>
                    {question.type !== 'multiple-choice' && (!a.isCorrect || a.selfOverridden) && (
                      <Button
                        aria-pressed={a.selfOverridden ?? false}
                        onClick={() => store.toggleExamOverride(record.id, question)}
                      >
                        {a.selfOverridden ? '자가 정답 취소' : '정답으로 인정'}
                      </Button>
                    )}
                  </div>
                  {open && (
                    <div className="mt-3 border-t pt-3">
                      <QuestionReview question={question} flashcards={store.flashcards} wrong={!a.isCorrect} />
                    </div>
                  )}
                </>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
