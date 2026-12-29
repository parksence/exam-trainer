import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Question, TraceStep } from '../types/exam.ts'
import { CodeBlock } from './CodeBlock.tsx'
import { Button, cx } from './ui.tsx'

function StepBody({ step }: { step: TraceStep }) {
  return (
    <>
      <p className="font-mono text-[13px] leading-relaxed">{step.state}</p>
      {step.note && <p className="mt-0.5 text-[13px] text-muted">{step.note}</p>}
    </>
  )
}

export function TraceStepper({
  steps,
  code,
  onActiveLineChange,
}: {
  steps: TraceStep[]
  /** 좁은 화면에서는 지문의 코드가 멀리 있으므로 스테퍼 안에도 코드를 보여 준다. */
  code?: Question['code']
  onActiveLineChange: (line: number | undefined) => void
}) {
  const [index, setIndex] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const step = steps[index]
  const activeLine = showAll ? undefined : step?.line

  useEffect(() => {
    onActiveLineChange(activeLine)
    return () => onActiveLineChange(undefined)
  }, [activeLine, onActiveLineChange])

  if (!step) return null

  return (
    <section aria-label="단계별 풀이" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">단계별 풀이</h3>
        <Button variant="ghost" onClick={() => setShowAll(!showAll)}>
          {showAll ? '단계별 보기' : '전체 보기'}
        </Button>
      </div>

      {code && !showAll && (
        <CodeBlock
          code={code.content}
          language={code.language}
          activeLine={activeLine}
          className="mb-2 max-h-56 lg:hidden [&>pre]:max-h-48"
        />
      )}

      {!showAll && (
        <div className="mb-2 rounded-md border bg-accent-soft/50 p-2.5">
          <div aria-live="polite" className="min-h-16">
            <p className="text-sm font-semibold">
              {step.title}
              {step.line !== undefined && (
                <span className="ml-1.5 font-normal text-muted">{step.line}번째 줄</span>
              )}
            </p>
            <StepBody step={step} />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <Button onClick={() => setIndex(index - 1)} disabled={index === 0}>
              <ChevronLeft size={16} aria-hidden />
              이전 단계
            </Button>
            <span className="text-sm tabular-nums">
              {index + 1} / {steps.length}
            </span>
            <Button onClick={() => setIndex(index + 1)} disabled={index === steps.length - 1}>
              다음 단계
              <ChevronRight size={16} aria-hidden />
            </Button>
          </div>
        </div>
      )}

      <ol className="overflow-hidden rounded-md border">
        {steps.map((s, i) => {
          const selected = !showAll && i === index
          return (
            <li key={i} className="border-b last:border-b-0">
              <button
                type="button"
                aria-current={selected ? 'step' : undefined}
                onClick={() => {
                  setIndex(i)
                  setShowAll(false)
                }}
                className={cx(
                  'flex min-h-11 w-full gap-2 px-2.5 py-1.5 text-left text-sm md:min-h-8',
                  showAll ? 'items-start' : 'items-center',
                  selected ? 'bg-accent-soft font-medium' : 'hover:bg-sunken',
                )}
              >
                <span className="w-5 shrink-0 text-right text-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block', showAll && 'font-medium')}>{s.title}</span>
                  {showAll && <StepBody step={s} />}
                </span>
                {s.line !== undefined && (
                  <span className="shrink-0 text-xs text-muted">{s.line}줄</span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
