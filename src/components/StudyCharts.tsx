import { Flame } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  type ActivityLevel,
  buildActivityDays,
  buildScoreTrend,
  computeStreak,
  type ScorePoint,
} from '../lib/analytics.ts'
import { formatDateTime } from '../lib/format.ts'
import type { AppState } from '../lib/storage.ts'
import { parseLocalDate } from '../lib/studyPlan.ts'
import { Badge, cx, Panel } from './ui.tsx'

const LEVEL_CLASS: Record<ActivityLevel, string> = {
  0: 'bg-sunken inset-ring inset-ring-line',
  1: 'bg-accent-fill/30',
  2: 'bg-accent-fill/60',
  3: 'bg-accent-fill',
}

/** 칸이나 점을 하나씩 누르기에는 작으므로 차트 전체를 조작 영역 하나로 쓴다. 좌우 화살표로도 옮긴다. */
const arrowKeys = (index: number, last: number, select: (index: number) => void) => (e: KeyboardEvent) => {
  const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[e.key]
  if (next === undefined) return
  e.preventDefault()
  select(Math.min(last, Math.max(0, next)))
}

const dayLabel = (date: string) =>
  parseLocalDate(date)!.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })

const COLUMNS = 10

function ActivityPanel({ state }: { state: AppState }) {
  const days = buildActivityDays(state)
  const streak = computeStreak(state)
  const last = days.length - 1
  const [selected, setSelected] = useState(last)
  const day = days[selected]!
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const col = Math.floor(((e.clientX - box.left) / box.width) * COLUMNS)
    const row = Math.floor(((e.clientY - box.top) / box.height) * (days.length / COLUMNS))
    const index = row * COLUMNS + col
    if (days[index]) setSelected(index)
  }
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">최근 30일 학습</h2>
        <Badge tone={streak.current > 0 ? 'warn' : 'neutral'}>
          <Flame size={13} aria-hidden />
          {streak.current > 0 ? `${streak.current}일 연속 학습 중` : '오늘부터 시작해 보세요'}
        </Badge>
      </div>
      <p className="mt-1 text-xs text-muted tabular-nums">
        30일 중 {streak.activeDays}일 학습
        {streak.current > 0 && !streak.today && ' · 오늘 한 문제를 풀면 기록이 이어집니다'}
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="최근 30일의 날짜별 풀이 수"
        aria-valuemin={1}
        aria-valuemax={days.length}
        aria-valuenow={selected + 1}
        aria-valuetext={`${dayLabel(day.date)} ${day.count}문항`}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onKeyDown={arrowKeys(selected, last, setSelected)}
        className="mt-3 grid rounded-lg"
        style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
      >
        {days.map((d, i) => (
          <span key={d.date} data-level={d.level} className="p-0.5">
            <span
              className={cx(
                'block h-7 rounded-md lg:h-10',
                LEVEL_CLASS[d.level],
                i === selected && 'outline-2 outline-ink',
              )}
            />
          </span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
        <span>
          <span className="font-semibold text-ink">{selected === last ? '오늘' : dayLabel(day.date)}</span>{' '}
          {day.count > 0 ? `${day.count}문항` : '풀이 없음'}
        </span>
        <span aria-hidden className="flex items-center gap-1">
          적음
          {([0, 1, 2, 3] as const).map((level) => (
            <span key={level} className={cx('size-3 rounded-sm', LEVEL_CLASS[level])} />
          ))}
          많음
        </span>
      </div>
    </Panel>
  )
}

/** 한 번에 그리는 응시 수. 더 많으면 점이 겹쳐 읽기 어렵다. */
const MAX_POINTS = 20
const HEIGHT = 150
const PAD = { left: 28, right: 14, top: 10, bottom: 20 }

/** 글자 크기가 화면 폭에 따라 달라지지 않도록 실제 폭을 viewBox로 쓴다. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(300)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

function TrendChart({ points, passScore }: { points: ScorePoint[]; passScore: number }) {
  const [ref, width] = useWidth()
  const last = points.length - 1
  const [chosen, setChosen] = useState<number>()
  const selected = Math.min(chosen ?? last, last)
  const point = points[selected]!

  const plotWidth = width - PAD.left - PAD.right
  const x = (i: number) => PAD.left + (last === 0 ? plotWidth / 2 : (i / last) * plotWidth)
  const y = (score: number) => PAD.top + (1 - score / 100) * (HEIGHT - PAD.top - PAD.bottom)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${y(p.score)}`).join('')
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left
    const nearest = last === 0 ? 0 : Math.round(((at - PAD.left) / plotWidth) * last)
    setChosen(Math.min(last, Math.max(0, nearest)))
  }
  const passText = point.passed ? '합격' : '불합격'
  return (
    <>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="응시 순서에 따른 모의고사 점수"
        aria-valuemin={points[0]!.round}
        aria-valuemax={points[last]!.round}
        aria-valuenow={point.round}
        aria-valuetext={`${point.round}번째 응시, ${point.label}, ${point.score}점 ${passText}`}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onKeyDown={arrowKeys(selected, last, setChosen)}
        className="mt-2 rounded-lg"
      >
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} className="block w-full" aria-hidden>
          {[0, 100].map((v) => (
            <line key={v} x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className="stroke-control" />
          ))}
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(passScore)}
            y2={y(passScore)}
            strokeDasharray="4 4"
            className="stroke-muted"
          />
          {[0, passScore, 100].map((v) => (
            <text
              key={v}
              x={PAD.left - 6}
              y={y(v) + 4}
              textAnchor="end"
              className={cx('text-[11px] tabular-nums', v === passScore ? 'fill-ink font-bold' : 'fill-muted')}
            >
              {v}
            </text>
          ))}
          <line
            x1={x(selected)}
            x2={x(selected)}
            y1={PAD.top}
            y2={HEIGHT - PAD.bottom}
            className="stroke-control"
          />
          {last > 0 && (
            <>
              <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} className="fill-accent-fill/10" />
              <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-accent-fill" />
            </>
          )}
          {points.map((p, i) => (
            <circle
              key={p.id}
              cx={x(i)}
              cy={y(p.score)}
              r={i === selected ? 6 : 4}
              strokeWidth={2}
              // 색을 구분하지 못해도 합격은 채운 점, 불합격은 빈 점으로 알 수 있다.
              className={cx('stroke-accent-fill', p.passed ? 'fill-accent-fill' : 'fill-surface')}
            />
          ))}
          {(last === 0 ? [0] : [0, last]).map((i) => (
            <text
              key={i}
              x={x(i)}
              y={HEIGHT - 4}
              textAnchor={last === 0 ? 'middle' : i === 0 ? 'start' : 'end'}
              className="fill-muted text-[11px] tabular-nums"
            >
              {points[i]!.round}번째
            </text>
          ))}
        </svg>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
        <span>
          <span className="font-semibold text-ink">
            {point.label} {point.score}점
          </span>{' '}
          {passText} · {formatDateTime(point.completedAt)}
        </span>
        <span aria-hidden className="flex items-center gap-1">
          <span className="size-2.5 rounded-full border-2 border-accent-fill bg-accent-fill" />
          합격
          <span className="ml-1 size-2.5 rounded-full border-2 border-accent-fill" />
          불합격
        </span>
      </div>
    </>
  )
}

function ScoreTrendPanel({ mockExams, passScore }: { mockExams: AppState['mockExams']; passScore: number }) {
  const points = useMemo(() => buildScoreTrend(mockExams), [mockExams])
  const best = Math.max(...points.map((p) => p.score))
  return (
    <Panel>
      <h2 className="text-[15px] font-bold">모의고사 점수 추이</h2>
      {points.length === 0 ? (
        <p className="mt-1 text-sm text-muted">
          모의고사를 한 번 보면 점수가 여기에 표시됩니다. 점선은 합격선 {passScore}점입니다.
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {points.length}회 응시 · 최고 {best}점 · 점선은 합격선 {passScore}점
            {points.length > MAX_POINTS && ` · 최근 ${MAX_POINTS}회만 표시`}
          </p>
          <TrendChart points={points.slice(-MAX_POINTS)} passScore={passScore} />
        </>
      )}
    </Panel>
  )
}

export function StudyCharts({ state, passScore }: { state: AppState; passScore: number }) {
  return (
    <section aria-label="학습 추이" className="grid gap-2.5 lg:grid-cols-2">
      <ActivityPanel state={state} />
      <ScoreTrendPanel mockExams={state.mockExams} passScore={passScore} />
    </section>
  )
}
