import { AlertCircle, ChevronRight, RotateCcw, Target, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, Button, cx, Panel, ProgressBar } from '../components/ui.tsx'
import { CATEGORIES, CATEGORY_BY_ID } from '../data/questions/index.ts'
import type { ExamStore } from '../hooks/useExamStore.ts'
import { formatDateTime, formatDuration } from '../lib/format.ts'
import { buildPracticeList, DEFAULT_FILTERS, type PracticeFilters } from '../lib/practice.ts'
import { buildReviewQueue, PASS_SCORE, type ScoreEstimate } from '../lib/srs.ts'
import type { CategoryId } from '../types/exam.ts'

function QuickAction({
  icon,
  title,
  detail,
  primary,
  disabled,
  onClick,
}: {
  icon: ReactNode
  title: string
  detail: string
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
        'flex min-h-14 items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed',
        primary
          ? 'border-transparent bg-accent-solid text-white hover:opacity-90'
          : 'bg-surface enabled:hover:border-accent',
        disabled && 'text-muted',
      )}
    >
      <span className={cx('shrink-0', !primary && !disabled && 'text-accent')}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        <span className={cx('block text-xs', primary ? 'text-white/90' : 'text-muted')}>{detail}</span>
      </span>
    </button>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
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
  const { progress, mockExams } = store.state
  const waiting = buildReviewQueue(store.questions, progress, { includeNew: false }).length
  const wrong = buildPracticeList(store.questions, progress, { ...DEFAULT_FILTERS, mode: 'wrong' }).length
  const history = [...mockExams].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
  const last = history[0]

  // 예상 정답률이 같으면 배점이 큰 영역을 먼저 권한다.
  const weakest = CATEGORIES.map((c) => c.id).reduce<CategoryId>((worst, id) => {
    const a = estimate.categories[id]
    const b = estimate.categories[worst]
    return a.rate < b.rate || (a.rate === b.rate && a.maxPoints > b.maxPoints) ? id : worst
  }, 'programming')

  return (
    <div className="space-y-4">
      <h1 className="sr-only">대시보드</h1>

      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className="text-xs text-muted">합격 예상 점수</p>
            <p className="flex items-baseline gap-2">
              <span className="text-3xl leading-tight font-bold tabular-nums">{estimate.score}</span>
              <span className="text-sm text-muted">/ 100점</span>
              {estimate.coverage > 0 && (
                <Badge tone={estimate.passed ? 'ok' : 'warn'}>
                  {estimate.passed ? '합격권' : `합격까지 ${PASS_SCORE - estimate.score}점`}
                </Badge>
              )}
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2">
            <Stat label="전체 풀이율" value={`${Math.round(estimate.coverage * 100)}%`} />
            <Stat label="복습 대기" value={`${waiting}문항`} />
            <Stat label="최근 모의고사" value={last ? `${last.score}점` : '기록 없음'} />
          </dl>
        </div>
        <div className="mt-3">
          <ProgressBar
            value={estimate.score}
            label="합격 예상 점수"
            tone={estimate.passed ? 'ok' : 'accent'}
            marker={PASS_SCORE}
          />
          <div className="relative mt-1.5 h-4 text-xs text-muted tabular-nums">
            <span className="absolute left-0">0</span>
            <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${PASS_SCORE}%` }}>
              합격선 {PASS_SCORE}
            </span>
            <span className="absolute right-0">100</span>
          </div>
        </div>
        {estimate.coverage < 0.5 && (
          <p className="mt-2 text-xs text-muted">
            아직 풀지 않은 문제가 많아 점수를 낮게 잡습니다. 풀이율이 오를수록 정확해집니다.
          </p>
        )}
      </Panel>

      <section aria-label="빠른 학습 시작" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <QuickAction
          primary
          icon={<RotateCcw size={20} aria-hidden />}
          title="오늘의 복습 시작"
          detail={waiting > 0 ? `${waiting}문항이 기다립니다` : '새 문제부터 풉니다'}
          onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'srs' })}
        />
        <QuickAction
          icon={<AlertCircle size={20} aria-hidden />}
          title="오답만 집중 풀이"
          detail={wrong > 0 ? `틀린 문제 ${wrong}문항` : '지금은 오답이 없습니다'}
          disabled={wrong === 0}
          onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'wrong' })}
        />
        <QuickAction
          icon={<Timer size={20} aria-hidden />}
          title="20문항 실전 모의고사"
          detail={examInProgress ? '진행 중인 시험 이어 풀기' : '실제 출제 비율로 응시'}
          onClick={() => onOpenMock()}
        />
        <QuickAction
          icon={<Target size={20} aria-hidden />}
          title="취약 영역 바로 풀기"
          detail={CATEGORY_BY_ID[weakest].label}
          onClick={() => onPractice({ ...DEFAULT_FILTERS, category: weakest })}
        />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">영역별 현황</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((c) => {
            const e = estimate.categories[c.id]
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onPractice({ ...DEFAULT_FILTERS, mode: 'all', category: c.id })}
                className="rounded-lg border bg-surface p-3 text-left transition-colors hover:border-accent"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{c.label}</span>
                  <span className="flex items-center text-sm tabular-nums">
                    <span className="font-semibold">{e.points}</span>
                    <span className="text-muted">&nbsp;/ {e.maxPoints}점</span>
                    <ChevronRight size={16} aria-hidden className="ml-1 text-muted" />
                  </span>
                </span>
                <span className="mt-2 mb-1.5 block">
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
              </button>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">최근 모의고사</h2>
        {history.length === 0 ? (
          <Panel className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">아직 응시한 모의고사가 없습니다.</p>
            <Button onClick={() => onOpenMock()}>모의고사 보기</Button>
          </Panel>
        ) : (
          <MockHistory records={history.slice(0, 5)} onSelect={onOpenMock} />
        )}
      </section>
    </div>
  )
}

export function MockHistory({
  records,
  onSelect,
}: {
  records: ExamStore['state']['mockExams']
  onSelect: (id: string) => void
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-surface">
      {records.map((r) => (
        <li key={r.id}>
          <button
            type="button"
            onClick={() => onSelect(r.id)}
            className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-sm hover:bg-sunken"
          >
            <span className="w-11 font-semibold tabular-nums">{r.score}점</span>
            <Badge tone={r.passed ? 'ok' : 'bad'}>{r.passed ? '합격' : '불합격'}</Badge>
            <span className="text-muted tabular-nums">{formatDateTime(r.completedAt)}</span>
            <span className="text-muted">{formatDuration(r.durationSec)}</span>
            <span className="flex w-full flex-wrap gap-x-3 text-xs text-muted tabular-nums lg:ml-auto lg:w-auto">
              {CATEGORIES.map((c) => (
                <span key={c.id}>
                  {c.label} {r.categoryScores[c.id].correct}/{r.categoryScores[c.id].total}
                </span>
              ))}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
