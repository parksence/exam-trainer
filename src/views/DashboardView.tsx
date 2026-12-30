import { AlertCircle, ChevronDown, ChevronRight, RotateCcw, Target, Timer } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { CategoryIcon } from '../components/category.tsx'
import { StudyCharts } from '../components/StudyCharts.tsx'
import { StudyPlanBar } from '../components/StudyPlanBar.tsx'
import { Badge, Button, cx, Panel, ProgressBar } from '../components/ui.tsx'
import { CATEGORY_BY_ID } from '../data/categories.ts'
import type { ExamStore } from '../hooks/useExamStore.ts'
import { examSetLabel, formatDateTime, formatDuration } from '../lib/format.ts'
import { analyzeNcsCoverage, type NcsLevel } from '../lib/ncs.ts'
import { buildPracticeList, DEFAULT_FILTERS, type PracticeFilters } from '../lib/practice.ts'
import { buildDailySession, buildReviewQueue, fitCounts, type ScoreEstimate } from '../lib/srs.ts'
import { analyzeWeakTags } from '../lib/tags.ts'
import type { CategoryId, CategoryMeta, ProgressMap } from '../types/exam.ts'

function QuickAction({
  icon,
  title,
  detail,
  tint,
  primary,
  disabled,
  onClick,
}: {
  icon: ReactNode
  title: string
  detail: string
  /** 아이콘 배지 색 */
  tint?: string
  primary?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'flex min-h-16 flex-col items-start gap-2 rounded-2xl border p-3 text-left transition-all duration-150 enabled:hover:-translate-y-0.5 enabled:active:scale-[0.985] disabled:cursor-not-allowed sm:flex-row sm:items-center',
        primary
          ? // 왼쪽 위 모서리만 가장 밝고, 글자가 놓이는 영역은 흰 글자와 4.5:1 이상을 유지한다.
            'border-transparent bg-gradient-to-br from-[#3182F6] via-[#1F6FE5] via-15% to-[#1B64DA] text-white shadow-[0_8px_20px_-6px_rgba(49,130,246,0.5)]'
          : 'bg-surface shadow-card enabled:hover:shadow-lift',
      )}
    >
      <span
        className={cx(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
          primary ? 'bg-white/20' : disabled ? 'bg-sunken text-muted' : tint,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className={cx('block text-sm font-bold', disabled && 'text-muted')}>{title}</span>
        <span className={cx('block text-xs', primary ? 'text-white' : 'text-muted')}>{detail}</span>
      </span>
    </button>
  )
}

/** 이 숙련도에 못 미치는 개념만 약점으로 보여 준다. */
const WEAK_RATE = 0.8

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-sunken px-3 py-2 sm:min-w-28">
      <dt className="text-xs whitespace-nowrap text-muted">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-bold tracking-tight whitespace-nowrap tabular-nums sm:text-base">
        {value}
      </dd>
    </div>
  )
}

const LEVEL_BADGE: Record<NcsLevel, { tone: 'neutral' | 'ok' | 'warn' | 'bad'; label: string }> = {
  none: { tone: 'neutral', label: '미학습' },
  weak: { tone: 'bad', label: '보완 필요' },
  fair: { tone: 'warn', label: '익히는 중' },
  good: { tone: 'ok', label: '숙련' },
}

/** 출제기준의 주요항목마다 얼마나 풀었는지 보여 주고, 누르면 그 항목의 문제만 푼다. */
function NcsCoveragePanel({
  progress,
  onSelect,
}: {
  progress: ProgressMap
  onSelect: (domainId: string) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const items = analyzeNcsCoverage(progress)
  const untouched = items.filter((d) => d.level === 'none').length
  return (
    <section>
      <Panel className="p-0! md:p-0!">
        <h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
            className="flex min-h-14 w-full items-center gap-2 rounded-2xl px-4 py-2 text-left transition-colors hover:bg-sunken/60"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">실기 12개 주요항목 커버리지</span>
              <span className="block text-xs font-medium text-muted tabular-nums">
                {untouched === 0 ? '모든 항목을 한 문제 이상 풀었습니다' : `아직 풀지 않은 항목 ${untouched}개`}
              </span>
            </span>
            <ChevronDown
              size={18}
              aria-hidden
              className={cx('shrink-0 text-muted transition-transform', open && 'rotate-180')}
            />
          </button>
        </h2>
        {open && (
          <ol id={id} className="grid gap-2 border-t p-2.5 sm:grid-cols-2">
            {items.map(({ domain, attempted, total, rate, level }, i) => (
              <li key={domain.id}>
                <button
                  type="button"
                  onClick={() => onSelect(domain.id)}
                  className={cx(
                    'h-full w-full rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-sunken',
                    level === 'none' && 'border-dashed border-warn-fill/70 bg-warn-soft/40',
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 text-sm font-bold">
                      {i + 1}. {domain.label}
                    </span>
                    <Badge tone={LEVEL_BADGE[level].tone}>
                      {LEVEL_BADGE[level].label}
                      {level !== 'none' && ` ${Math.round(rate * 100)}%`}
                    </Badge>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{domain.summary}</span>
                  <span className="mt-2 block">
                    <ProgressBar value={(attempted / total) * 100} label={`${domain.label} 풀이 진행률`} />
                  </span>
                  <span className="mt-1.5 flex justify-between gap-2 text-xs text-muted tabular-nums">
                    <span>
                      풀이 {attempted} / {total}
                    </span>
                    {domain.cardIds.length > 0 && <span>암기 카드 {domain.cardIds.length}장</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </section>
  )
}

export function DashboardView({
  store,
  estimate,
  examInProgress,
  onPractice,
  onOpenMock,
}: {
  store: ExamStore
  estimate: ScoreEstimate
  examInProgress: boolean
  onPractice: (filters: PracticeFilters) => void
  onOpenMock: (recordId?: string) => void
}) {
  const { track } = store
  const { progress, mockExams, studyPlan } = store.state
  const examSize = Object.values(fitCounts(track.defaultExamCounts, store.questions)).reduce((a, b) => a + b, 0)
  // 아직 풀지 않은 과목은 0점이 당연하므로, 풀어 본 과목만 과락 위험으로 알린다.
  const failing = (id: CategoryId) =>
    (estimate.failedCategories?.includes(id) ?? false) && (estimate.categories[id]?.attempted ?? 0) > 0
  const failingNames = track.categories.filter((c) => failing(c.id)).map((c) => c.label)
  const daily = buildDailySession(store.questions, progress, studyPlan)
  const waiting = buildReviewQueue(store.questions, progress, { includeNew: false }).length
  const wrong = buildPracticeList(store.questions, progress, { ...DEFAULT_FILTERS, mode: 'wrong' }).length
  const history = [...mockExams].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
  const last = history[0]

  const attempted = Object.values(progress).some((p) => p.attempts > 0)
  const weakTags = analyzeWeakTags(store.questions, progress).filter((t) => t.rate < WEAK_RATE)

  // 예상 정답률이 같으면 배점이 큰 영역을 먼저 권한다.
  const weakest = track.categories
    .map((c) => c.id)
    .reduce((worst, id) => {
      const a = estimate.categories[id]!
      const b = estimate.categories[worst]!
      return a.rate < b.rate || (a.rate === b.rate && a.maxPoints > b.maxPoints) ? id : worst
    })

  return (
    <div className="space-y-4">
      <h1 className="sr-only">대시보드</h1>

      <StudyPlanBar plan={studyPlan} daily={daily} track={track} onChange={store.setStudyPlan} />

      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13px] font-medium text-sub">합격 예상 점수</p>
            <p className="flex items-baseline gap-2">
              <span className="text-4xl leading-tight font-extrabold tracking-tight tabular-nums">{estimate.score}</span>
              <span className="text-sm text-muted">/ 100점</span>
              {estimate.coverage > 0 && (
                <span
                  className={cx(
                    'self-center rounded-full px-2.5 py-1 text-xs font-bold',
                    estimate.passed ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn',
                  )}
                >
                  {estimate.passed
                    ? '합격권'
                    : estimate.score >= track.passScore
                      ? '과락 위험'
                      : `합격까지 ${track.passScore - estimate.score}점`}
                </span>
              )}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            <Stat label="전체 풀이율" value={`${Math.round(estimate.coverage * 100)}%`} />
            <Stat label="복습 대기" value={`${waiting}문항`} />
            <Stat label="최근 모의고사" value={last ? `${last.score}점` : '기록 없음'} />
          </dl>
        </div>
        <div className="mt-4">
          <ProgressBar
            value={estimate.score}
            label="합격 예상 점수"
            tone={estimate.passed ? 'ok' : 'accent'}
            marker={track.passScore}
          />
          <div className="relative mt-1.5 h-4 text-xs text-muted tabular-nums">
            <span className="absolute left-0">0</span>
            <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${track.passScore}%` }}>
              합격선 {track.passScore}
            </span>
            <span className="absolute right-0">100</span>
          </div>
        </div>
        {failingNames.length > 0 && (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-bad-soft px-3 py-2 text-sm">
            <AlertCircle size={16} aria-hidden className="mt-0.5 shrink-0 text-bad" />
            <span>
              <strong className="text-bad">과락 위험 {failingNames.length}과목</strong> {failingNames.join(', ')}. 평균이{' '}
              {track.passScore}점을 넘어도 한 과목이 {track.minCategoryScore}점에 못 미치면 불합격입니다.
            </span>
          </p>
        )}
        {estimate.coverage < 0.5 && (
          <p className="mt-2 text-xs text-muted">
            아직 풀지 않은 문제가 많아 점수를 낮게 잡습니다. 풀이율이 오를수록 정확해집니다.
          </p>
        )}
      </Panel>

      <section aria-label="빠른 학습 시작" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <QuickAction
          primary
          icon={<RotateCcw size={20} aria-hidden />}
          title="오늘의 복습 시작"
          detail={waiting > 0 ? `${waiting}문항이 기다립니다` : '새 문제부터 풉니다'}
          onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'srs' })}
        />
        <QuickAction
          tint="bg-bad-soft text-bad"
          icon={<AlertCircle size={20} aria-hidden />}
          title="오답만 집중 풀이"
          detail={wrong > 0 ? `틀린 문제 ${wrong}문항` : '지금은 오답이 없습니다'}
          disabled={wrong === 0}
          onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'wrong' })}
        />
        <QuickAction
          tint="bg-violet-soft text-violet"
          icon={<Timer size={20} aria-hidden />}
          title={`${examSize}문항 실전 모의고사`}
          detail={
            examInProgress
              ? '진행 중인 시험 이어 풀기'
              : track.features.fixedSets
                ? '고정 5회분과 랜덤 출제'
                : `제한 시간 ${track.examDurationMin}분, 랜덤 출제`
          }
          onClick={() => onOpenMock()}
        />
        <QuickAction
          tint="bg-warn-soft text-warn"
          icon={<Target size={20} aria-hidden />}
          title="취약 영역 바로 풀기"
          detail={CATEGORY_BY_ID[weakest].label}
          onClick={() => onPractice({ ...DEFAULT_FILTERS, category: weakest })}
        />
      </section>

      <StudyCharts state={store.state} passScore={track.passScore} />

      <section>
        <h2 className="mb-2 px-1 text-[15px] font-bold">영역별 현황</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {track.categories.map((c) => {
            const e = estimate.categories[c.id]!
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'all', category: c.id })}
                className="group flex items-center gap-3 rounded-2xl border bg-surface p-3.5 text-left shadow-card transition-all duration-150 hover:shadow-lift active:scale-[0.985]"
              >
                <CategoryIcon id={c.id} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-[15px] font-bold">
                      {c.label}
                      {failing(c.id) && <Badge tone="bad">과락 위험</Badge>}
                    </span>
                    <span className="flex shrink-0 items-center text-sm tabular-nums">
                      <span className="text-base font-bold tracking-tight">{e.points}</span>
                      <span className="text-muted">&nbsp;/ {e.maxPoints}점</span>
                      <ChevronRight size={16} aria-hidden className="ml-1 text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
                    </span>
                  </span>
                  <span className="mt-1.5 mb-1.5 block">
                    <ProgressBar
                      value={e.total === 0 ? 0 : (e.attempted / e.total) * 100}
                      label={`${c.label} 풀이 진행률`}
                    />
                  </span>
                  <span className="flex justify-between gap-2 text-xs text-muted tabular-nums">
                    <span>
                      풀이 {e.attempted} / {e.total}
                    </span>
                    <span>예상 정답률 {Math.round(e.rate * 100)}%</span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {track.features.ncsDomains && (
        <NcsCoveragePanel
          progress={progress}
          onSelect={(ncsDomain) => onPractice({ ...DEFAULT_FILTERS, mode: 'all', ncsDomain })}
        />
      )}

      {attempted && (
        <section>
          <h2 className="mb-2 px-1 text-[15px] font-bold">세부 약점 개념</h2>
          <Panel>
            {weakTags.length === 0 ? (
              <p className="text-sm text-muted">지금까지 푼 개념에는 뚜렷한 약점이 없습니다.</p>
            ) : (
              <>
                <ul className="flex flex-wrap gap-2">
                  {weakTags.map((t) => (
                    <li key={t.tag}>
                      <button
                        type="button"
                        aria-label={`${t.label} 문제 ${t.total}개 풀기, 숙련도 ${Math.round(t.rate * 100)}%`}
                        onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'all', tag: t.label })}
                        className={cx(
                          'inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors md:min-h-9',
                          t.rate < 0.5
                            ? 'bg-bad-soft text-bad hover:inset-ring hover:inset-ring-bad-fill/40'
                            : 'bg-warn-soft text-warn hover:inset-ring hover:inset-ring-warn-fill/40',
                        )}
                      >
                        {t.label}
                        <span className="text-xs font-medium tabular-nums">
                          {Math.round(t.rate * 100)}% · {t.attempted}/{t.total}문항
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 text-xs text-muted">
                  풀어 본 문제의 숙련도가 낮은 순서입니다. 복습할 때를 넘기면 숙련도가 조금씩 내려갑니다.
                </p>
              </>
            )}
          </Panel>
        </section>
      )}

      <section>
        <h2 className="mb-2 px-1 text-[15px] font-bold">최근 모의고사</h2>
        {history.length === 0 ? (
          <Panel className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">아직 응시한 모의고사가 없습니다.</p>
            <Button onClick={() => onOpenMock()}>모의고사 보기</Button>
          </Panel>
        ) : (
          <MockHistory categories={track.categories} records={history.slice(0, 5)} onSelect={onOpenMock} />
        )}
      </section>
    </div>
  )
}

export function MockHistory({
  categories,
  records,
  onSelect,
}: {
  categories: readonly CategoryMeta[]
  records: ExamStore['state']['mockExams']
  onSelect: (id: string) => void
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-surface shadow-card">
      {records.map((r) => (
        <li key={r.id}>
          <button
            type="button"
            onClick={() => onSelect(r.id)}
            className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left text-sm transition-colors hover:bg-sunken"
          >
            <span className="w-12 text-base font-bold tracking-tight tabular-nums">{r.score}점</span>
            <Badge tone={r.passed ? 'ok' : 'bad'}>{r.passed ? '합격' : '불합격'}</Badge>
            {r.failedCategories && <Badge tone="bad">과락</Badge>}
            {r.setId && <Badge tone="accent">{examSetLabel(r.setId)}</Badge>}
            <span className="text-muted tabular-nums">{formatDateTime(r.completedAt)}</span>
            <span className="text-muted">{formatDuration(r.durationSec)}</span>
            <span className="flex w-full flex-wrap gap-x-3 text-xs text-muted tabular-nums lg:ml-auto lg:w-auto">
              {categories.map((c) => (
                <span key={c.id}>
                  {c.label} {r.categoryScores[c.id]?.correct ?? 0}/{r.categoryScores[c.id]?.total ?? 0}
                </span>
              ))}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
