import { CalendarDays, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { DailySession } from '../lib/srs.ts'
import { DAILY_LIMITS, DEFAULT_PLAN, daysUntil, formatDday, NEXT_EXAM, toLocalDate } from '../lib/studyPlan.ts'
import type { StudyPlan } from '../types/exam.ts'
import { Button, CONTROL_SIZE, cx, FIELD_CLASS, ProgressBar, Segmented } from './ui.tsx'

export const goalText = ({ done, goal }: DailySession): string =>
  goal === 0 ? `오늘 ${done}문항` : `오늘 ${done} / ${goal}문항`

const LIMIT_OPTIONS = DAILY_LIMITS.map((n) => ({
  value: String(n),
  label: n === 0 ? '무제한' : `${n}`,
}))

const EXAM_GUIDE = [
  '필기는 4과목 80문항으로 바뀌지만 실기 정보처리실무의 출제기준은 그대로입니다.',
  '실기는 필답형 2시간 30분이고 100점 만점에 60점 이상이면 합격입니다. 주요항목은 12개입니다.',
  '2025~2026년 시험은 수험생 복원 기준으로 코드와 SQL이 절반 이상이었습니다.',
]

/** 시험일과 오늘 목표를 한 줄로 보여 주고, 누르면 그 자리에서 바꾼다. */
export function StudyPlanBar({
  plan = DEFAULT_PLAN,
  daily,
  onChange,
}: {
  plan?: StudyPlan
  daily: DailySession
  onChange: (plan: StudyPlan) => void
}) {
  const [open, setOpen] = useState(false)
  const showPreset = (daysUntil(NEXT_EXAM.date) ?? -1) >= 0
  return (
    <section aria-label="학습 계획" className="rounded-2xl border bg-surface shadow-card">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="study-plan"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-bold tabular-nums">
          <CalendarDays size={18} aria-hidden className="shrink-0 text-accent" />
          {formatDday(plan.examDate)} · {goalText(daily)}
        </span>
        {daily.completed && (
          <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-bold text-ok">목표 완료</span>
        )}
        <ChevronDown
          size={16}
          aria-hidden
          className={cx('ml-auto text-muted transition-transform', open && 'rotate-180')}
        />
        {daily.goal > 0 && (
          <span className="w-full">
            <ProgressBar
              value={Math.min(100, (daily.done / daily.goal) * 100)}
              label="오늘 목표 진행률"
              tone={daily.completed ? 'ok' : 'accent'}
            />
          </span>
        )}
      </button>
      {open && (
        <div id="study-plan" className="grid gap-3 border-t px-4 py-3 md:grid-cols-2">
          <div>
            <label className="text-sm font-semibold">
              시험일
              <input
                type="date"
                min={toLocalDate(new Date())}
                value={plan.examDate ?? ''}
                onChange={(e) =>
                  onChange({ ...plan, examDate: e.target.value === '' ? undefined : e.target.value })
                }
                className={cx(FIELD_CLASS, CONTROL_SIZE, 'mt-1 font-normal')}
              />
            </label>
            {showPreset && (
              <>
                <Button
                  variant={plan.examDate === NEXT_EXAM.date ? 'primary' : 'secondary'}
                  className="mt-2 w-full tabular-nums"
                  aria-pressed={plan.examDate === NEXT_EXAM.date}
                  onClick={() => onChange({ ...plan, examDate: NEXT_EXAM.date })}
                >
                  {NEXT_EXAM.label}({NEXT_EXAM.date})
                </Button>
                <p className="mt-1 text-xs text-muted">
                  고용노동부 2027년도 검정시행계획 기준의 참고 일정입니다. 변동 여부는 큐넷 공고에서 확인하세요.
                </p>
              </>
            )}
            {plan.examDate && (
              <Button
                variant="ghost"
                className="-ml-3"
                onClick={() => onChange({ ...plan, examDate: undefined })}
              >
                시험일 지우기
              </Button>
            )}
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold">하루 목표 문항 수</p>
            <Segmented
              label="하루 목표 문항 수"
              options={LIMIT_OPTIONS}
              value={String(plan.dailyLimit)}
              onChange={(value) => onChange({ ...plan, dailyLimit: Number(value) })}
            />
          </div>
          <details className="group rounded-xl bg-sunken px-3 md:col-span-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              2027~2029년 실기 기준 요약
              <ChevronDown size={16} aria-hidden className="ml-auto text-muted transition-transform group-open:rotate-180" />
            </summary>
            <ul className="list-disc space-y-1 pb-3 pl-5 text-sm text-sub">
              {EXAM_GUIDE.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </details>
          <p className="text-xs text-muted md:col-span-2">
            시험일을 정하면 앞으로 푸는 문제의 다음 복습이 시험 전날을 넘기지 않게 잡힙니다.
          </p>
        </div>
      )}
    </section>
  )
}
