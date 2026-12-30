import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { isShortcut } from '../lib/gestures.ts'
import type { Question, TraceStep } from '../types/exam.ts'
import { CodeBlock } from './CodeBlock.tsx'
import { Button, cx } from './ui.tsx'

function StepBody({ step }: { step: TraceStep }) {
  return (
    <>
      <p className="font-mono text-[13px] leading-relaxed">{step.state}</p>
      {step.note && <p className="mt-0.5 text-[13px] text-sub">{step.note}</p>}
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

  const sectionRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (showAll) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !isShortcut(e)) return
      // 숨은 화면에서는 동작하지 않고, 코드 영역에서는 좌우 스크롤을 그대로 둔다.
      if (!sectionRef.current?.offsetParent || (e.target as Element).closest('pre')) return
      e.preventDefault()
      setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1))))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showAll, steps.length])

  if (!step) return null

  return (
    <section ref={sectionRef} aria-label="단계별 풀이" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold">단계별 풀이</h3>
        <Button variant="ghost" onClick={() => setShowAll(!showAll)}>
          {showAll ? '단계별 보기' : '전체 보기'}
        </Button>
      </div>

      {code && !showAll && (
        <CodeBlock
          code={code.content}
          language={code.language}
          activeLine={activeLine}
          className="mb-2 max-h-64 lg:hidden [&>pre]:max-h-50"
        />
      )}

      {!showAll && (
        <div className="mb-2 rounded-xl border border-accent-fill/35 bg-accent-soft/60 p-3">
          <div aria-live="polite" className="min-h-16">
            <p className="text-[15px] font-bold">
              {step.title}
              {step.line !== undefined && (
                <span className="ml-1.5 text-sm font-medium text-accent">{step.line}번째 줄</span>
              )}
            </p>
            <StepBody step={step} />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <Button onClick={() => setIndex(index - 1)} disabled={index === 0}>
              <ChevronLeft size={16} aria-hidden />
              이전 단계
            </Button>
            <span className="text-sm font-semibold tabular-nums">
              {index + 1} / {steps.length}
            </span>
            <Button onClick={() => setIndex(index + 1)} disabled={index === steps.length - 1}>
              다음 단계
              <ChevronRight size={16} aria-hidden />
            </Button>
          </div>
        </div>
      )}

      <ol>
        {steps.map((s, i) => {
          const selected = !showAll && i === index
          const passed = !showAll && i < index
          return (
            <li key={i} className="relative">
              {i < steps.length - 1 && (
                <span
                  aria-hidden
                  className={cx(
                    'absolute top-1/2 left-5 z-10 h-full w-px -translate-x-1/2',
                    showAll && 'top-5',
                    passed ? 'bg-accent-fill' : 'bg-control',
                  )}
                />
              )}
              <button
                type="button"
                aria-current={selected ? 'step' : undefined}
                onClick={() => {
                  setIndex(i)
                  setShowAll(false)
                }}
                className={cx(
                  'flex min-h-11 w-full gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm transition-colors md:min-h-9',
                  showAll ? 'items-start' : 'items-center',
                  selected ? 'bg-sunken font-semibold' : 'text-sub hover:bg-sunken',
                )}
              >
                <span
                  className={cx(
                    'relative z-20 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                    selected
                      ? 'bg-accent-solid text-white'
                      : passed
                        ? 'bg-accent-soft text-accent'
                        : 'bg-sunken text-muted inset-ring inset-ring-control',
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block', showAll && 'font-semibold text-ink')}>{s.title}</span>
                  {showAll && <StepBody step={s} />}
                </span>
                {s.line !== undefined && (
                  <span className="shrink-0 text-xs font-medium text-muted tabular-nums">{s.line}줄</span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
