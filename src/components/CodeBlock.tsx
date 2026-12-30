import { Check, Copy } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { splitCodeBlanks } from '../lib/blanks.ts'
import { highlight, type TokenType } from '../lib/highlight.ts'
import type { CodeLanguage } from '../types/exam.ts'
import { cx } from './ui.tsx'

export const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  c: 'C',
  java: 'Java',
  python: 'Python',
  sql: 'SQL',
  yaml: 'YAML',
  bash: 'Bash',
}

const TOKEN_CLASS: Record<TokenType, string | undefined> = {
  plain: undefined,
  keyword: 'text-tk-keyword',
  string: 'text-tk-string',
  comment: 'text-tk-comment italic',
  number: 'text-tk-number',
}

/** 강조할 줄. 직접 추적하다 틀린 줄은 다른 색으로 표시한다. */
export interface LineMark {
  /** 1부터 시작하는 줄 번호 */
  line: number
  wrong?: boolean
}

/** 줄을 감싼 스크롤 영역만 움직인다. scrollIntoView와 달리 페이지는 스크롤하지 않는다. */
function revealWithinScrollers(line: HTMLElement) {
  for (let box = line.parentElement; box && box !== document.body; box = box.parentElement) {
    if (box.scrollHeight <= box.clientHeight || getComputedStyle(box).overflowY === 'visible') continue
    const outer = box.getBoundingClientRect()
    const inner = line.getBoundingClientRect()
    if (inner.top < outer.top + 24) box.scrollTop -= outer.top + 24 - inner.top
    else if (inner.bottom > outer.bottom - 24) box.scrollTop += inner.bottom - outer.bottom + 24
  }
}

function CopyButton({ code }: { code: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (status === 'idle') return
    const timer = setTimeout(() => setStatus('idle'), 1500)
    return () => clearTimeout(timer)
  }, [status])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:text-ink md:h-7"
    >
      {status === 'copied' ? (
        <Check size={14} aria-hidden className="text-ok" />
      ) : (
        <Copy size={14} aria-hidden />
      )}
      <span aria-live="polite">
        {status === 'copied' ? '복사됨' : status === 'failed' ? '복사 실패' : '코드 복사'}
      </span>
    </button>
  )
}

export function CodeBlock({
  code,
  language,
  mark,
  className,
}: {
  code: string
  language: CodeLanguage
  mark?: LineMark
  className?: string
}) {
  const lines = useMemo(() => highlight(code, language), [code, language])
  const activeLine = mark?.line
  const activeRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (activeLine !== undefined && activeRef.current) revealWithinScrollers(activeRef.current)
  }, [activeLine])

  return (
    <div className={cx('min-w-0 overflow-hidden rounded-xl border bg-surface', className)}>
      <div className="flex items-center justify-between border-b bg-sunken pr-1 pl-3 md:h-9">
        <span className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-xs font-semibold text-sub shadow-xs">
          {LANGUAGE_LABELS[language]}
        </span>
        <CopyButton code={code} />
      </div>
      <pre
        tabIndex={0}
        aria-label={`${LANGUAGE_LABELS[language]} 코드`}
        className="max-h-[inherit] overflow-x-auto overflow-y-auto py-2 font-mono text-[13px] leading-5 break-normal"
      >
        <code className="block w-max min-w-full">
          {lines.map((tokens, i) => {
            const active = i + 1 === activeLine
            return (
              <span
                key={i}
                ref={active ? activeRef : undefined}
                data-active-line={active ? i + 1 : undefined}
                className={cx(
                  'flex border-l-[3px] pr-3 transition-colors duration-150',
                  active
                    ? mark?.wrong
                      ? 'border-bad-fill bg-bad-soft'
                      : 'border-accent-fill bg-accent-soft'
                    : 'border-transparent',
                )}
              >
                <span
                  aria-hidden
                  className={cx(
                    'w-8 shrink-0 pr-2.5 text-right tabular-nums select-none',
                    active ? cx('font-bold', mark?.wrong ? 'text-bad' : 'text-accent') : 'text-muted',
                  )}
                >
                  {i + 1}
                </span>
                <span className="whitespace-pre">
                  {tokens.length === 0
                    ? ' '
                    : tokens.map((t, k) => (
                        <span key={k} className={TOKEN_CLASS[t.type]}>
                          {splitCodeBlanks(t.text).map((part, j) =>
                            part.blank ? (
                              <mark
                                key={j}
                                className="mx-0.5 rounded-md bg-accent-soft px-1.5 font-sans font-bold text-accent not-italic inset-ring inset-ring-accent-fill/50"
                              >
                                {part.text}
                              </mark>
                            ) : (
                              part.text
                            ),
                          )}
                        </span>
                      ))}
                </span>
              </span>
            )
          })}
        </code>
      </pre>
    </div>
  )
}
