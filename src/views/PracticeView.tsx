import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Footprints,
  Lightbulb,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
  Undo2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CkaWorkspace } from '../components/CkaWorkspace.tsx'
import { EXTERNAL_LABS } from '../lib/ckaSim.ts'
import { AnswerCompare, AnswerInput, Explanation, QuestionBadges, QuestionSplit } from '../components/question.tsx'
import type { LineMark } from '../components/CodeBlock.tsx'
import { Scratchpad } from '../components/Scratchpad.tsx'
import { TracePractice } from '../components/TracePractice.tsx'
import { goalText } from '../components/StudyPlanBar.tsx'
import {
  Badge,
  Button,
  CONTROL_SIZE,
  cx,
  EmptyState,
  FIELD_CLASS,
  Panel,
  ProgressBar,
  Segmented,
  type SegmentOption,
  Select,
} from '../components/ui.tsx'
import { NCS_BY_ID } from '../data/ncsDomains.ts'
import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/categories.ts'
import { QUESTION_META } from '../data/questions/meta.ts'
import type { LoadedStore } from '../hooks/useExamStore.ts'
import { downloadText } from '../lib/download.ts'
import { MAX_PRINT_QUESTIONS, practicePrintTitle, type PrintExam, toPrintExam } from '../lib/examPrint.ts'
import { isBlankType } from '../lib/blanks.ts'
import { isShortcut } from '../lib/gestures.ts'
import { gradeAnswer, type GradeResult } from '../lib/grading.ts'
import { buildPracticeList, type PracticeFilters, type PracticeMode } from '../lib/practice.ts'
import { loadPracticeSession, saveDraft, savePosition } from '../lib/practiceSession.ts'
import { buildDailySession } from '../lib/srs.ts'
import { hasTag, TREND_TAG } from '../lib/tags.ts'
import { varSteps } from '../lib/trace.ts'
import { buildWrongNotesMarkdown, wrongEntriesFromProgress } from '../lib/wrongNotes.ts'
import type { Question, QuestionProgress } from '../types/exam.ts'

const MODES: ReadonlyArray<SegmentOption<PracticeMode>> = [
  { value: 'srs', label: '스마트 복습' },
  { value: 'all', label: '전체' },
  { value: 'wrong', label: '오답만' },
  { value: 'bookmark', label: '북마크' },
  { value: 'custom', label: '내 문제' },
]

const EMPTY_MESSAGES: Record<PracticeMode, string> = {
  srs: '지금 복습할 문제가 없습니다. 전체 목록에서 더 풀어 보세요.',
  all: '조건에 맞는 문제가 없습니다.',
  wrong: '틀린 문제가 없습니다.',
  bookmark: '북마크한 문제가 없습니다.',
  custom: '직접 만든 문제가 없습니다. 내 문제 화면에서 추가할 수 있습니다.',
}

/** 영역이나 난이도, 개념을 따로 고르지 않은 스마트 복습에만 하루 목표를 적용한다. */
const isDaily = (f: PracticeFilters) =>
  f.mode === 'srs' &&
  f.category === 'all' &&
  f.subcategory === 'all' &&
  f.difficulty === 0 &&
  f.tag === undefined &&
  f.ncsDomain === undefined

const TREND_COUNT = QUESTION_META.filter((q) => hasTag(q, TREND_TAG)).length

type Outcome = 'correct' | 'wrong' | 'self-correct'

export function PracticeView({
  store,
  active,
  initialFilters,
  focusId,
  onPrint,
  onExit,
  theme,
}: {
  store: LoadedStore
  /** 다른 화면에 있을 때도 입력 중인 답을 유지하려고 숨긴 채로 둔다. */
  active: boolean
  initialFilters: PracticeFilters
  focusId?: string
  onPrint: (exam: PrintExam | null) => void
  onExit?: () => void
  theme?: { dark: boolean; toggle: () => void }
}) {
  const { categories } = store.track
  const daily = buildDailySession(store.questions, store.state.progress, store.state.studyPlan)
  const makeIds = (filters: PracticeFilters, beyondGoal: boolean) =>
    (isDaily(filters) && !beyondGoal
      ? daily.today
      : buildPracticeList(store.questions, store.state.progress, filters)
    ).map((q) => q.id)

  const [filters, setFilters] = useState(initialFilters)
  // 목표를 넘겨 풀던 문제로 돌아왔으면 목표에서 끊지 않는다.
  const [beyondGoal, setBeyondGoal] = useState(
    () =>
      isDaily(initialFilters) &&
      daily.queue.some((q) => q.id === focusId) &&
      !daily.today.some((q) => q.id === focusId),
  )
  // 풀자마자 목록에서 사라지지 않도록 필터를 바꿀 때만 목록을 새로 만든다.
  const [ids, setIds] = useState(() => makeIds(initialFilters, beyondGoal))
  const [index, setIndex] = useState(() => Math.max(0, focusId ? ids.indexOf(focusId) : 0))
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [retry, setRetry] = useState(0)
  const [ckaFilterOpen, setCkaFilterOpen] = useState(false)
  /** Enter로 넘어왔으면 바로 답을 쓸 수 있게 입력란에 초점을 둔다. */
  const [focusInput, setFocusInput] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  const list = ids.flatMap((id) => store.byId.get(id) ?? [])
  const question = list[index]
  const finished = list.length > 0 && index >= list.length

  const trendOnly = filters.tag === TREND_TAG
  const goalReached = isDaily(filters) && !beyondGoal && daily.completed

  const rebuild = (next: PracticeFilters, beyond = false) => {
    setFilters(next)
    setBeyondGoal(beyond)
    setIds(makeIds(next, beyond))
    setFocusInput(false)
    setIndex(0)
    setOutcomes({})
  }
  const move = (next: number, viaKeyboard = false) => {
    setIndex(next)
    setFocusInput(viaKeyboard)
    if ((topRef.current?.getBoundingClientRect().top ?? 0) < 0) {
      topRef.current?.scrollIntoView({ block: 'start' })
    }
  }

  // 비었거나 다 푼 목록이면 화면에 돌아왔을 때 최신 진도로 다시 만든다.
  const wasActive = useRef(active)
  useEffect(() => {
    if (active && !wasActive.current && !question) rebuild(filters)
    wasActive.current = active
  })

  // 새로고침하거나 창을 닫아도 보던 목록과 문제로 돌아오게 한다.
  const currentId = question?.id
  const { local } = store
  useEffect(() => savePosition(filters, currentId, local), [filters, currentId, local])

  const mark = (q: Question) => {
    const o = outcomes[q.id]
    return o === undefined ? '' : o === 'wrong' ? ' (오답)' : ' (정답)'
  }
  const solved = Object.values(outcomes)
  const continueButton = (
    <Button variant="primary" onClick={() => rebuild(filters, true)}>
      오늘 목표 완료 · 계속 풀기
    </Button>
  )

  // CKA는 외곽 크롬·필터 바 없이 100dvh PSI 집중 셸로 실행한다.
  if (store.track.id === 'cka') {
    const activeFilterCount =
      (filters.mode !== 'srs' ? 1 : 0) +
      (filters.category !== 'all' ? 1 : 0) +
      (filters.subcategory !== 'all' ? 1 : 0) +
      (filters.difficulty !== 0 ? 1 : 0) +
      (filters.tag ? 1 : 0)

    const filterDrawer = ckaFilterOpen ? (
      <div className="absolute inset-0 z-30 flex justify-end bg-black/45 backdrop-blur-[1px]" onClick={() => setCkaFilterOpen(false)}>
        <aside
          aria-label="문제풀이 필터"
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-[min(300px,88vw)] flex-col gap-3.5 border-l border-slate-200 bg-white p-4 text-slate-800 shadow-2xl dark:border-white/[0.1] dark:bg-[#121722] dark:text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5 dark:border-white/[0.08]">
            <span className="text-sm font-bold">문제 필터 및 도구</span>
            <button
              type="button"
              onClick={() => setCkaFilterOpen(false)}
              aria-label="필터 닫기"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.08]"
            >
              <X size={15} />
            </button>
          </div>

          <div className="space-y-3 overflow-y-auto pr-0.5 text-xs">
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-500 dark:text-slate-400">풀이 모드</span>
              <select
                value={filters.mode}
                onChange={(e) => rebuild({ ...filters, mode: e.target.value as PracticeMode })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 dark:border-white/[0.1] dark:bg-[#0B0E14] dark:text-slate-100"
              >
                {MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-semibold text-slate-500 dark:text-slate-400">영역</span>
              <select
                value={filters.category}
                onChange={(e) =>
                  rebuild({
                    ...filters,
                    category: e.target.value as PracticeFilters['category'],
                    subcategory: 'all',
                  })
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 dark:border-white/[0.1] dark:bg-[#0B0E14] dark:text-slate-100"
              >
                <option value="all">모든 영역</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-semibold text-slate-500 dark:text-slate-400">세부 과목</span>
              <select
                value={filters.subcategory}
                onChange={(e) =>
                  rebuild({ ...filters, subcategory: e.target.value as PracticeFilters['subcategory'] })
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 dark:border-white/[0.1] dark:bg-[#0B0E14] dark:text-slate-100"
              >
                <option value="all">모든 과목</option>
                {(filters.category === 'all'
                  ? categories.flatMap((c) => c.subcategories)
                  : CATEGORY_BY_ID[filters.category].subcategories
                ).map((s) => (
                  <option key={s} value={s}>
                    {SUBCATEGORY_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-semibold text-slate-500 dark:text-slate-400">난이도</span>
              <select
                value={filters.difficulty}
                onChange={(e) =>
                  rebuild({ ...filters, difficulty: Number(e.target.value) as PracticeFilters['difficulty'] })
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 dark:border-white/[0.1] dark:bg-[#0B0E14] dark:text-slate-100"
              >
                <option value={0}>모든 난이도</option>
                {[1, 2, 3].map((d) => (
                  <option key={d} value={d}>
                    난이도 {d}
                  </option>
                ))}
              </select>
            </label>

            {isDaily(filters) && (
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
                  <span>{goalText(daily)}</span>
                </div>
                {daily.goal > 0 && (
                  <ProgressBar
                    value={Math.min(100, (daily.done / daily.goal) * 100)}
                    label="오늘 목표 진행률"
                    tone={daily.completed ? 'ok' : 'accent'}
                  />
                )}
              </div>
            )}

            <div className="space-y-1.5 border-t border-slate-200/80 pt-3 dark:border-white/[0.08]">
              <button
                type="button"
                disabled={list.length === 0}
                onClick={() => {
                  setCkaFilterOpen(false)
                  onPrint(toPrintExam(`${store.track.shortName} ${practicePrintTitle(filters)}`, list))
                }}
                className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium hover:bg-slate-50 disabled:opacity-40 dark:border-white/[0.1] dark:hover:bg-white/[0.06]"
              >
                <Printer size={14} />
                시험지 인쇄
              </button>
              {filters.mode === 'wrong' && list.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const entries = wrongEntriesFromProgress(store.questions, store.state.progress)
                    const md = buildWrongNotesMarkdown(`${store.track.shortName} 오답 노트`, store.track, entries)
                    downloadText(md, `nody-pass-${store.track.id}-wrong-notes.md`)
                  }}
                  className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium hover:bg-slate-50 dark:border-white/[0.1] dark:hover:bg-white/[0.06]"
                >
                  <Download size={14} />
                  오답 노트 (.md)
                </button>
              )}
            </div>

            <div className="space-y-1.5 border-t border-slate-200/80 pt-3 dark:border-white/[0.08]">
              <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                외부 클러스터 실습 (새 탭)
              </span>
              {EXTERNAL_LABS.map((lab) => (
                <a
                  key={lab.url}
                  href={lab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-8 items-center justify-between rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.06]"
                >
                  <span>{lab.label}</span>
                  <ExternalLink size={12} className="text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        </aside>
      </div>
    ) : null

    const filterTrigger = (
      <button
        type="button"
        onClick={() => setCkaFilterOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200/90 bg-slate-50/80 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
      >
        <SlidersHorizontal size={13} aria-hidden />
        <span>필터</span>
        {activeFilterCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
            {activeFilterCount}
          </span>
        )}
      </button>
    )

    if (!question) {
      return (
        <div className="relative flex h-dvh flex-col bg-[#FAFBFD] text-slate-900 dark:bg-[#0B0E14] dark:text-slate-100">
          <header className="flex h-11 shrink-0 items-center justify-between border-b border-slate-200/90 bg-white px-3 dark:border-white/[0.08] dark:bg-[#111620]">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]"
            >
              <ArrowLeft size={14} />
              나가기
            </button>
            {filterTrigger}
            <span className="w-12" />
          </header>
          <div className="relative flex flex-1 items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#121722]">
              {goalReached ? (
                <EmptyState title="오늘 목표를 채웠습니다">
                  <p className="text-sm text-muted">
                    오늘 {daily.done}문항을 풀었습니다. 더 풀거나 내일 이어서 할 수 있습니다.
                  </p>
                  {continueButton}
                </EmptyState>
              ) : finished ? (
                <EmptyState title="목록의 마지막입니다">
                  <p className="text-sm text-muted">
                    {solved.length > 0
                      ? `${solved.length}문항을 풀어 ${solved.filter((o) => o !== 'wrong').length}문항을 맞혔습니다.`
                      : '아직 푼 문제가 없습니다.'}
                  </p>
                  <Button variant="primary" onClick={() => rebuild(filters)}>
                    <RefreshCw size={16} aria-hidden />
                    목록 새로 만들기
                  </Button>
                </EmptyState>
              ) : (
                <EmptyState title={EMPTY_MESSAGES[filters.mode]}>
                  {filters.mode !== 'all' && (
                    <Button onClick={() => rebuild({ ...filters, mode: 'all' })}>전체 문제 보기</Button>
                  )}
                </EmptyState>
              )}
            </div>
            {filterDrawer}
          </div>
        </div>
      )
    }

    return (
      <CkaPracticeFocus
        key={`${question.id}:${retry}`}
        question={question}
        index={index}
        list={list}
        outcomes={outcomes}
        store={store}
        active={active}
        filterTrigger={filterTrigger}
        drawerOverlay={filterDrawer}
        onExit={onExit ?? (() => {})}
        theme={theme}
        onSelectIndex={(i) => move(i)}
        onOutcome={(o) =>
          setOutcomes(({ [question.id]: _old, ...others }) =>
            o === null ? others : { ...others, [question.id]: o },
          )
        }
        onRetry={() => setRetry(retry + 1)}
        onPrev={() => move(Math.max(0, index - 1))}
        onNext={(viaKeyboard) => move(index + 1, viaKeyboard)}
      />
    )
  }

  return (
    <div className="space-y-3">
      <h1 className="sr-only">문제풀이</h1>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border bg-surface p-2.5 shadow-card md:flex md:flex-wrap md:items-center">
        <Segmented
          label="문제 목록"
          options={MODES}
          value={filters.mode}
          onChange={(mode) => rebuild({ ...filters, mode })}
          className="hidden md:flex"
        />
        <Select
          label="문제 목록"
          className="md:hidden"
          value={filters.mode}
          onChange={(e) => rebuild({ ...filters, mode: e.target.value as PracticeMode })}
        >
          {MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>
        <Select
          label="영역"
          className="md:w-auto"
          value={filters.category}
          onChange={(e) =>
            rebuild({
              ...filters,
              category: e.target.value as PracticeFilters['category'],
              subcategory: 'all',
            })
          }
        >
          <option value="all">모든 영역</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
        <Select
          label="세부 과목"
          className="md:w-auto"
          value={filters.subcategory}
          onChange={(e) =>
            rebuild({ ...filters, subcategory: e.target.value as PracticeFilters['subcategory'] })
          }
        >
          <option value="all">모든 과목</option>
          {(filters.category === 'all'
            ? categories.flatMap((c) => c.subcategories)
            : CATEGORY_BY_ID[filters.category].subcategories
          ).map((s) => (
            <option key={s} value={s}>
              {SUBCATEGORY_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select
          label="난이도"
          className="md:w-auto"
          value={filters.difficulty}
          onChange={(e) =>
            rebuild({ ...filters, difficulty: Number(e.target.value) as PracticeFilters['difficulty'] })
          }
        >
          <option value={0}>모든 난이도</option>
          {[1, 2, 3].map((d) => (
            <option key={d} value={d}>
              난이도 {d}
            </option>
          ))}
        </Select>
        {store.track.id === 'eip-practical' && (
          <Button
            variant={trendOnly ? 'primary' : 'secondary'}
            aria-pressed={trendOnly}
            onClick={() =>
              rebuild(
                trendOnly
                  ? { ...filters, tag: undefined }
                  : { mode: 'all', category: 'all', subcategory: 'all', difficulty: 0, tag: TREND_TAG },
              )
            }
          >
            <TrendingUp size={16} aria-hidden />
            최신 경향만 ({TREND_COUNT})
          </Button>
        )}
        <Button
          disabled={list.length === 0}
          onClick={() => onPrint(toPrintExam(`${store.track.shortName} ${practicePrintTitle(filters)}`, list))}
        >
          <Printer size={16} aria-hidden />
          시험지 인쇄
        </Button>
        {filters.mode === 'wrong' && list.length > 0 && (
          <Button
            onClick={() => {
              const entries = wrongEntriesFromProgress(store.questions, store.state.progress)
              const md = buildWrongNotesMarkdown(`${store.track.shortName} 오답 노트`, store.track, entries)
              downloadText(md, `nody-pass-${store.track.id}-wrong-notes.md`)
            }}
          >
            <Download size={16} aria-hidden />
            오답 노트 (.md)
          </Button>
        )}
        {list.length > MAX_PRINT_QUESTIONS && (
          <p className="col-span-2 text-xs text-muted">
            시험지에는 이 목록의 앞 {MAX_PRINT_QUESTIONS}문항만 들어갑니다.
          </p>
        )}
        {filters.tag !== undefined && !trendOnly && (
          <button
            type="button"
            aria-label={`개념 필터 ${filters.tag} 해제`}
            onClick={() => rebuild({ ...filters, tag: undefined })}
            className={cx(
              'col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent-soft px-3 text-sm font-semibold text-accent',
              CONTROL_SIZE,
            )}
          >
            개념: {filters.tag}
            <X size={16} aria-hidden />
          </button>
        )}
        {filters.ncsDomain !== undefined && (
          <button
            type="button"
            aria-label={`주요항목 필터 ${NCS_BY_ID.get(filters.ncsDomain)?.label} 해제`}
            onClick={() => rebuild({ ...filters, ncsDomain: undefined })}
            className={cx(
              'col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent-soft px-3 text-sm font-semibold text-accent',
              CONTROL_SIZE,
            )}
          >
            주요항목: {NCS_BY_ID.get(filters.ncsDomain)?.label}
            <X size={16} aria-hidden />
          </button>
        )}
      </div>

      {isDaily(filters) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1">
          <span className="text-sm font-semibold tabular-nums">{goalText(daily)}</span>
          {daily.goal > 0 && (
            <span className="min-w-24 flex-1">
              <ProgressBar
                value={Math.min(100, (daily.done / daily.goal) * 100)}
                label="오늘 목표 진행률"
                tone={daily.completed ? 'ok' : 'accent'}
              />
            </span>
          )}
          {goalReached && question && continueButton}
        </div>
      )}

      {list.length > 0 && (
        <nav aria-label="문제 이동" ref={topRef} className="flex scroll-mt-16 items-center gap-2">
          <Button aria-label="이전 문제" disabled={index === 0} onClick={() => move(index - 1)}>
            <ChevronLeft size={18} aria-hidden />
          </Button>
          <Select label="문제 선택" className="flex-1" value={index} onChange={(e) => move(Number(e.target.value))}>
            {list.map((q, i) => (
              <option key={q.id} value={i}>
                {i + 1}. {q.title}
                {mark(q)}
              </option>
            ))}
            {finished && <option value={index}>목록 완료</option>}
          </Select>
          <span className="shrink-0 text-sm font-medium text-muted tabular-nums">
            {Math.min(index + 1, list.length)} / {list.length}
          </span>
          <Button aria-label="다음 문제로 이동" disabled={finished} onClick={() => move(index + 1)}>
            <ChevronRight size={18} aria-hidden />
          </Button>
        </nav>
      )}

      <Panel>
        {question ? (
          <PracticeCard
            key={`${question.id}:${retry}`}
            question={question}
            store={store}
            active={active}
            focusInput={focusInput}
            onOutcome={(o) =>
              setOutcomes(({ [question.id]: _old, ...others }) =>
                o === null ? others : { ...others, [question.id]: o },
              )
            }
            onRetry={() => setRetry(retry + 1)}
            onNext={(viaKeyboard) => move(index + 1, viaKeyboard)}
          />
        ) : goalReached ? (
          <EmptyState title="오늘 목표를 채웠습니다">
            <p className="text-sm text-muted">
              오늘 {daily.done}문항을 풀었습니다. 더 풀거나 내일 이어서 할 수 있습니다.
            </p>
            {continueButton}
          </EmptyState>
        ) : finished ? (
          <EmptyState title="목록의 마지막입니다">
            <p className="text-sm text-muted">
              {solved.length > 0
                ? `${solved.length}문항을 풀어 ${solved.filter((o) => o !== 'wrong').length}문항을 맞혔습니다.`
                : '아직 푼 문제가 없습니다.'}
            </p>
            <Button variant="primary" onClick={() => rebuild(filters)}>
              <RefreshCw size={16} aria-hidden />
              목록 새로 만들기
            </Button>
          </EmptyState>
        ) : (
          <EmptyState title={EMPTY_MESSAGES[filters.mode]}>
            {filters.mode !== 'all' && (
              <Button onClick={() => rebuild({ ...filters, mode: 'all' })}>전체 문제 보기</Button>
            )}
          </EmptyState>
        )}
      </Panel>
    </div>
  )
}

function PracticeCard({
  question,
  store,
  active,
  focusInput,
  onOutcome,
  onRetry,
  onNext,
}: {
  question: Question
  store: LoadedStore
  active: boolean
  focusInput: boolean
  /** null이면 기록을 취소한 것이다. */
  onOutcome: (outcome: Outcome | null) => void
  onRetry: () => void
  onNext: (viaKeyboard: boolean) => void
}) {
  const progress = store.state.progress[question.id]
  const [answer, setAnswer] = useState(() => loadPracticeSession(store.local).drafts[question.id] ?? '')
  const [hintCount, setHintCount] = useState(0)
  const [result, setResult] = useState<GradeResult | null>(null)
  const [emptyWarning, setEmptyWarning] = useState(false)
  const [accepted, setAccepted] = useState(false)
  /** '모르겠어요'로 기록해 아직 취소할 수 있는 상태 */
  const [undoable, setUndoable] = useState(false)
  const [undone, setUndone] = useState(false)
  const [before, setBefore] = useState<QuestionProgress>()
  const [mark, setMark] = useState<LineMark>()
  const [tracing, setTracing] = useState(false)
  // 빈칸 문제의 변수 값은 답을 짐작하게 하므로 채점한 뒤에만 추적한다.
  const canTrace = !isBlankType(question.type) && varSteps(question).length > 0
  const resultRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null)

  useEffect(() => {
    if (result) resultRef.current?.focus()
    else if (undone) inputRef.current?.focus()
  }, [result, undone])

  useEffect(() => {
    if (focusInput) inputRef.current?.focus()
    // 문제를 처음 보여 줄 때 한 번만 옮긴다.
  }, [])

  const graded = result !== null
  useEffect(() => {
    if (!active || !graded) return
    const onKey = (e: KeyboardEvent) => {
      // 제출할 때 누른 Enter를 계속 누르고 있어도 넘어가지 않게 한다.
      if (e.key !== 'Enter' || e.repeat || !isShortcut(e)) return
      if ((e.target as Element).closest('button, a, summary')) return
      e.preventDefault()
      onNext(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const finish = (graded: GradeResult) => {
    const outcome = graded.isCorrect ? 'correct' : 'wrong'
    setBefore(progress)
    setResult(graded)
    store.record(question.id, outcome)
    saveDraft(question.id, '', store.local)
    onOutcome(outcome)
  }
  const giveUp = () => {
    finish({
      ...gradeAnswer(answer, question),
      isCorrect: false,
      feedback: '모르는 문제로 표시했습니다. 해설을 확인하세요.',
    })
    setUndoable(true)
    setUndone(false)
  }
  const undo = () => {
    store.restoreProgress(question.id, before)
    saveDraft(question.id, answer, store.local)
    setResult(null)
    setUndoable(false)
    setUndone(true)
    onOutcome(null)
  }
  const submit = () => {
    const graded = gradeAnswer(answer, question)
    if (graded.hint === 'empty') setEmptyWarning(true)
    else finish(graded)
  }
  const accept = () => {
    store.acceptLastAttempt(question.id, before)
    setAccepted(true)
    setUndoable(false)
    onOutcome('self-correct')
  }

  const passed = result?.isCorrect || accepted

  return (
    <article>
      <header className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap gap-1">
            <QuestionBadges question={question} />
            <Badge>{progress && progress.attempts > 0 ? `Box ${progress.box}` : '새 문제'}</Badge>
          </div>
          <h2 className="text-lg leading-snug font-bold">{question.title}</h2>
        </div>
        <Button
          variant="ghost"
          aria-label="이 문제 북마크"
          aria-pressed={progress?.bookmarked ?? false}
          onClick={() => store.toggleBookmark(question.id)}
          className="shrink-0 px-2"
        >
          <Bookmark
            size={20}
            aria-hidden
            className={cx(progress?.bookmarked && 'fill-accent-fill text-accent-fill')}
          />
        </Button>
      </header>

      <QuestionSplit question={question} mark={mark}>
        {result === null ? (
          <>
            <AnswerInput
              inputRef={inputRef}
              question={question}
              value={answer}
              onChange={(v) => {
                setAnswer(v)
                saveDraft(question.id, v, store.local)
                setEmptyWarning(false)
              }}
              onSubmit={submit}
            />
            {emptyWarning && (
              <p role="alert" className="text-sm text-bad">
                {question.type === 'multiple-choice' ? '보기를 고르세요.' : '답을 입력하세요.'}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={submit} className="flex-1 md:flex-none md:px-6">
                제출
              </Button>
              {hintCount < 2 && (
                <Button onClick={() => setHintCount(hintCount + 1)}>
                  <Lightbulb size={16} aria-hidden />
                  힌트 {hintCount + 1} 보기
                </Button>
              )}
              {canTrace && (
                <Button aria-expanded={tracing} onClick={() => setTracing(!tracing)}>
                  <Footprints size={16} aria-hidden />
                  직접 추적 연습
                </Button>
              )}
              <Button variant="ghost" onClick={giveUp}>
                모르겠어요
              </Button>
            </div>
            <p role="status" className={cx('text-sm text-sub', !undone && 'sr-only')}>
              {undone && '기록을 취소했습니다. 이어서 답을 써 보세요.'}
            </p>
            {hintCount > 0 && (
              <ol className="space-y-1.5" aria-live="polite">
                {question.hints.slice(0, hintCount).map((hint, i) => (
                  <li key={i} className="rounded-xl bg-warn-soft px-3 py-2 text-sm">
                    <span className="mr-1.5 font-semibold text-warn">힌트 {i + 1}</span>
                    {hint}
                  </li>
                ))}
              </ol>
            )}
            {tracing && <TracePractice question={question} beforeSubmit onMarkChange={setMark} />}
            <Scratchpad
              storageKey={`practice:${question.id}`}
              defaultTab={question.code && question.code.language !== 'yaml' ? 'table' : 'memo'}
            />
          </>
        ) : (
          <>
            <div
              ref={resultRef}
              tabIndex={-1}
              role="status"
              className={cx(
                'flex scroll-mt-18 flex-wrap items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm outline-none',
                passed ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad',
              )}
            >
              <span
                className={cx(
                  'inline-flex size-6 items-center justify-center rounded-full text-white dark:text-canvas',
                  passed ? 'bg-ok-fill' : 'bg-bad-fill',
                )}
              >
                {passed ? (
                  <Check size={15} strokeWidth={3} aria-hidden />
                ) : (
                  <X size={15} strokeWidth={3} aria-hidden />
                )}
              </span>
              <span className="text-[15px] font-bold">{accepted ? '자가 정답' : passed ? '정답' : '오답'}</span>
              {accepted ? (
                <span className="text-ink">정답으로 인정하고 기록을 고쳤습니다.</span>
              ) : (
                !passed && <span className="text-ink">{result.feedback}</span>
              )}
              {undoable && (
                <Button className="ml-auto" onClick={undo}>
                  <Undo2 size={16} aria-hidden />
                  실행 취소
                </Button>
              )}
            </div>
            <AnswerCompare question={question} userAnswer={answer} correct={passed ?? false} />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" aria-keyshortcuts="Enter" onClick={() => onNext(false)}>
                다음 문제
                <ChevronRight size={16} aria-hidden />
              </Button>
              <Button onClick={onRetry}>다시 풀기</Button>
              {!passed && answer.trim() !== '' && question.type !== 'multiple-choice' && (
                <Button onClick={accept}>정답으로 인정 (자가 채점)</Button>
              )}
            </div>
            <p className="hidden text-xs text-muted md:block">
              Enter로 다음 문제{question.traceSteps?.length ? ', 좌우 화살표로 풀이 단계 이동' : ''}
            </p>
            <Explanation
              question={question}
              flashcards={store.flashcards}
              wrong={!passed}
              onMarkChange={setMark}
            />
            <NoteField
              key={progress?.note ?? ''}
              note={progress?.note ?? ''}
              onSave={(note) => store.setNote(question.id, note)}
            />
          </>
        )}
      </QuestionSplit>
    </article>
  )
}

/** CKA 전용 100dvh 풀스크린 문제풀이 집중 셸 */
function CkaPracticeFocus({
  question,
  index,
  list,
  outcomes,
  store,
  active,
  filterTrigger,
  drawerOverlay,
  onExit,
  theme,
  onSelectIndex,
  onOutcome,
  onRetry,
  onPrev,
  onNext,
}: {
  question: Question
  index: number
  list: Question[]
  outcomes: Record<string, Outcome>
  store: LoadedStore
  active: boolean
  filterTrigger: React.ReactNode
  drawerOverlay: React.ReactNode
  onExit: () => void
  theme?: { dark: boolean; toggle: () => void }
  onSelectIndex: (index: number) => void
  onOutcome: (outcome: Outcome | null) => void
  onRetry: () => void
  onPrev: () => void
  onNext: (viaKeyboard: boolean) => void
}) {
  const progress = store.state.progress[question.id]
  const [answer, setAnswer] = useState(() => loadPracticeSession(store.local).drafts[question.id] ?? '')
  const [hintCount, setHintCount] = useState(0)
  const [result, setResult] = useState<GradeResult | null>(null)
  const [emptyWarning, setEmptyWarning] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [undoable, setUndoable] = useState(false)
  const [before, setBefore] = useState<QuestionProgress>()

  const graded = result !== null
  useEffect(() => {
    if (!active || !graded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || !isShortcut(e)) return
      if ((e.target as Element).closest('button, a, summary, input, textarea')) return
      e.preventDefault()
      onNext(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const finish = (g: GradeResult) => {
    const outcome = g.isCorrect ? 'correct' : 'wrong'
    setBefore(progress)
    setResult(g)
    store.record(question.id, outcome)
    saveDraft(question.id, '', store.local)
    onOutcome(outcome)
  }
  const giveUp = () => {
    finish({
      ...gradeAnswer(answer, question),
      isCorrect: false,
      feedback: '모르는 문제로 표시했습니다. 해설을 확인하세요.',
    })
    setUndoable(true)
  }
  const undo = () => {
    store.restoreProgress(question.id, before)
    saveDraft(question.id, answer, store.local)
    setResult(null)
    setUndoable(false)
    onOutcome(null)
  }
  const submit = () => {
    const g = gradeAnswer(answer, question)
    if (g.hint === 'empty') setEmptyWarning(true)
    else finish(g)
  }
  const accept = () => {
    store.acceptLastAttempt(question.id, before)
    setAccepted(true)
    setUndoable(false)
    onOutcome('self-correct')
  }

  const passed = result?.isCorrect || accepted

  const leftExtras = (
    <>
      {emptyWarning && !graded && (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
          터미널에서 명령을 실행하거나 YAML/답안을 입력한 뒤 채점 제출을 눌러 주세요.
        </p>
      )}

      {hintCount > 0 && !graded && (
        <ol className="space-y-2" aria-live="polite">
          {question.hints.slice(0, hintCount).map((hint, i) => (
            <li
              key={i}
              className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200"
            >
              <span className="mr-1.5 font-semibold text-amber-600 dark:text-amber-400">힌트 {i + 1}</span>
              {hint}
            </li>
          ))}
        </ol>
      )}

      {graded && (
        <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-white/[0.08]">
          <div
            role="status"
            className={cx(
              'flex flex-wrap items-center gap-2 rounded-xl px-3 py-2.5 text-sm',
              passed ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad',
            )}
          >
            <span
              className={cx(
                'inline-flex size-5 items-center justify-center rounded-full text-white dark:text-canvas',
                passed ? 'bg-ok-fill' : 'bg-bad-fill',
              )}
            >
              {passed ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
            </span>
            <span className="font-bold">{accepted ? '자가 정답' : passed ? '정답' : '오답'}</span>
            {!passed && <span className="text-xs text-ink">{result.feedback}</span>}
            {undoable && (
              <Button className="ml-auto" onClick={undo}>
                <Undo2 size={14} aria-hidden />
                취소
              </Button>
            )}
          </div>

          <AnswerCompare question={question} userAnswer={answer} correct={passed ?? false} />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => onNext(false)}>
              다음 문제
              <ChevronRight size={15} aria-hidden />
            </Button>
            <Button onClick={onRetry}>다시 풀기</Button>
            {!passed && answer.trim() !== '' && (
              <Button onClick={accept}>자가 채점</Button>
            )}
          </div>

          <Explanation question={question} flashcards={store.flashcards} wrong={!passed} onMarkChange={() => {}} />

          <NoteField
            key={progress?.note ?? ''}
            note={progress?.note ?? ''}
            onSave={(note) => store.setNote(question.id, note)}
          />
        </div>
      )}
    </>
  )

  return (
    <CkaWorkspace
      key={question.id}
      question={question}
      value={answer}
      onChange={(v) => {
        setAnswer(v)
        saveDraft(question.id, v, store.local)
        setEmptyWarning(false)
      }}
      mode="practice"
      graded={graded}
      drawerOverlay={drawerOverlay}
      leftExtras={leftExtras}
      footerCenter={
        !graded ? (
          <>
            {hintCount < 2 && (
              <button
                type="button"
                onClick={() => setHintCount(hintCount + 1)}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
              >
                <Lightbulb size={13} aria-hidden />
                힌트 {hintCount > 0 ? `${hintCount + 1}` : ''}
              </button>
            )}
            <button
              type="button"
              onClick={giveUp}
              className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
            >
              모르겠어요
            </button>
          </>
        ) : undefined
      }
      topBar={{
        index,
        total: list.length,
        items: list.map((q) => ({
          id: q.id,
          title: q.title,
          solved: outcomes[q.id] === 'correct' || outcomes[q.id] === 'self-correct',
          wrong: outcomes[q.id] === 'wrong',
          flagged: store.state.progress[q.id]?.bookmarked ?? false,
        })),
        weightLabel: `난이도 ${question.difficulty}`,
        flagged: progress?.bookmarked ?? false,
        flagLabel: '북마크',
        onToggleFlag: () => store.toggleBookmark(question.id),
        onSelectIndex,
        onPrev,
        onNext: () => onNext(false),
        canPrev: index > 0,
        canNext: index < list.length,
        onExit,
        filterTrigger,
        primaryActionLabel: graded ? '다음 문제' : '채점 제출',
        onPrimaryAction: graded ? () => onNext(false) : submit,
        themeToggle: theme,
      }}
    />
  )
}

function NoteField({ note, onSave }: { note: string; onSave: (note: string) => void }) {
  const [value, setValue] = useState(note)
  const dirty = value.trim() !== note
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSave(value)
      }}
      className="flex items-end gap-2"
    >
      <label className="min-w-0 flex-1 text-sm font-semibold">
        내 메모
        {/* 백업을 병합하면 메모가 여러 줄이 될 수 있다. */}
        <textarea
          rows={Math.min(6, value.split('\n').length)}
          value={value}
          maxLength={1000}
          onChange={(e) => setValue(e.target.value)}
          placeholder="헷갈린 점을 짧게 남기기"
          className={cx(FIELD_CLASS, CONTROL_SIZE, 'mt-1 block resize-y py-2.5 font-normal md:py-1.5')}
        />
      </label>
      <Button type="submit" disabled={!dirty}>
        {!dirty && note ? '저장됨' : '저장'}
      </Button>
    </form>
  )
}
