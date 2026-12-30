import { Check, Eye, EyeOff, X } from 'lucide-react'
import { type Ref, useEffect, useRef, useState } from 'react'
import { isShortcut } from '../lib/gestures.ts'
import type { Question } from '../types/exam.ts'
import { cx } from './ui.tsx'

const NUMBERS = ['1', '2', '3', '4'] as const

/** 시험 중에 다른 문항을 보고 돌아와도 지운 보기가 그대로 있게 한다. 창을 닫으면 사라진다. */
const memory = new Map<string, ReadonlySet<string>>()

/**
 * 4지선다 보기. 숫자 1~4로 고르고 Enter로 제출한다.
 * 오른쪽 버튼으로 아닌 보기를 흐리게 지워 가며 풀 수 있다.
 */
export function ChoiceInput({
  choices,
  value,
  onChange,
  onSubmit,
  inputRef,
  memoryKey,
}: {
  choices: readonly string[]
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  inputRef?: Ref<HTMLDivElement>
  /** 지운 보기를 기억할 이름. 없으면 화면을 벗어날 때 잊는다 */
  memoryKey?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const [removed, setRemoved] = useState<ReadonlySet<string>>(() => memory.get(memoryKey ?? '') ?? new Set())
  const update = (next: ReadonlySet<string>) => {
    setRemoved(next)
    if (memoryKey) memory.set(memoryKey, next)
  }
  const restore = (n: string) => update(new Set([...removed].filter((r) => r !== n)))
  const select = (n: string) => {
    if (removed.has(n)) restore(n)
    onChange(n)
  }
  const toggle = (n: string) => {
    if (removed.has(n)) return restore(n)
    update(new Set([...removed, n]))
    if (value === n) onChange('')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 숨겨 둔 화면에서는 반응하지 않는다.
      if (e.repeat || !isShortcut(e) || !root.current || root.current.offsetParent === null) return
      if ((NUMBERS as readonly string[]).includes(e.key)) select(e.key)
      else if (e.key === 'Enter' && value !== '') {
        // 다른 버튼에 초점이 있으면 그 버튼을 누른 것이다. 이미 고른 보기에서 누른 Enter는 제출이다.
        const button = (e.target as Element).closest('button, a, summary')
        if (button && button.getAttribute('data-choice') !== value) return
        onSubmit()
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div ref={root}>
      <div ref={inputRef} tabIndex={-1} role="group" aria-label="보기 4개" className="space-y-2 outline-none">
        {choices.map((choice, i) => {
          const n = NUMBERS[i]!
          const selected = value === n
          const out = removed.has(n)
          return (
            <div
              key={n}
              className={cx(
                'flex items-stretch overflow-hidden rounded-xl border transition-colors',
                selected ? 'border-accent-fill bg-accent-soft' : 'border-control bg-surface',
              )}
            >
              <button
                type="button"
                data-choice={n}
                aria-pressed={selected}
                aria-keyshortcuts={n}
                onClick={() => select(n)}
                className={cx(
                  'flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 text-left transition-colors',
                  !selected && 'hover:bg-sunken/70',
                )}
              >
                <span
                  className={cx(
                    'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums',
                    selected ? 'bg-accent-solid text-white' : 'bg-sunken text-sub',
                  )}
                >
                  {n}
                </span>
                <span className={cx('min-w-0 text-[15px] leading-snug break-words', out && 'text-muted line-through')}>
                  {choice}
                  {out && <span className="sr-only"> (지운 보기)</span>}
                </span>
              </button>
              <button
                type="button"
                aria-label={out ? `${n}번 보기 되살리기` : `${n}번 보기 지우기`}
                title={out ? '되살리기' : '아닌 보기 지우기'}
                aria-pressed={out}
                onClick={() => toggle(n)}
                className="inline-flex w-11 shrink-0 items-center justify-center text-muted transition-colors hover:bg-sunken hover:text-ink"
              >
                {out ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
              </button>
            </div>
          )
        })}
      </div>
      <p className="mt-1.5 hidden text-xs text-muted md:block">
        숫자 1~4로 고르고 Enter로 확정합니다. 눈 모양 버튼을 누르면 아닌 보기를 지웁니다.
      </p>
    </div>
  )
}

/** 채점이 끝난 보기. 색만으로 구분하지 않도록 아이콘과 글자를 함께 쓴다. */
export function ChoiceResult({ question, userAnswer }: { question: Question; userAnswer: string }) {
  const answer = question.answers[0]
  const picked = userAnswer.trim()
  return (
    <div>
      {picked === '' && <p className="mb-2 text-sm text-sub">보기를 고르지 않았습니다.</p>}
      <ol aria-label="보기별 채점 결과" className="space-y-2">
        {(question.choices ?? []).map((choice, i) => {
          const n = NUMBERS[i]!
          const right = n === answer
          const wrong = n === picked && !right
          return (
            <li
              key={n}
              className={cx(
                'flex gap-3 rounded-xl border px-3 py-2.5',
                right ? 'border-ok-fill/60 bg-ok-soft' : wrong ? 'border-bad-fill/60 bg-bad-soft' : 'bg-surface',
              )}
            >
              <span
                aria-hidden
                className={cx(
                  'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  right
                    ? 'bg-ok-fill text-white dark:text-canvas'
                    : wrong
                      ? 'bg-bad-fill text-white dark:text-canvas'
                      : 'bg-sunken text-sub',
                )}
              >
                {right ? <Check size={16} strokeWidth={3} /> : wrong ? <X size={16} strokeWidth={3} /> : n}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2 text-[15px] leading-snug font-semibold">
                  <span className="min-w-0 break-words">
                    <span className={right || wrong ? undefined : 'sr-only'}>{n}. </span>
                    {choice}
                  </span>
                  {(right || wrong) && (
                    <span className={cx('text-xs font-bold', right ? 'text-ok' : 'text-bad')}>
                      {right ? (n === picked ? '정답 · 내 선택' : '정답') : '내 선택'}
                    </span>
                  )}
                </span>
                {question.choiceExplanations?.[i] && (
                  <span className="mt-1 block text-[13px] leading-relaxed text-sub">
                    {question.choiceExplanations[i]}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
