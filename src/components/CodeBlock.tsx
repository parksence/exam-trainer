import { useEffect, useMemo, useRef } from 'react'
import { highlight, type TokenType } from '../lib/highlight.ts'
import type { CodeLanguage } from '../types/exam.ts'
import { cx } from './ui.tsx'

const LANGUAGE_LABELS: Record<CodeLanguage, string> = { c: 'C', java: 'Java', python: 'Python', sql: 'SQL' }

const TOKEN_CLASS: Record<TokenType, string | undefined> = {
  plain: undefined,
  keyword: 'text-tk-keyword',
  string: 'text-tk-string',
  comment: 'text-tk-comment italic',
  number: 'text-tk-number',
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

export function CodeBlock({
  code,
  language,
  activeLine,
  className,
}: {
  code: string
  language: CodeLanguage
  /** 1부터 시작하는 강조할 줄 번호 */
  activeLine?: number
  className?: string
}) {
  const lines = useMemo(() => highlight(code, language), [code, language])
  const activeRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (activeLine !== undefined && activeRef.current) revealWithinScrollers(activeRef.current)
  }, [activeLine])

  return (
    <div className={cx('min-w-0 overflow-hidden rounded-md border bg-surface', className)}>
      <div className="border-b bg-sunken px-2.5 py-0.5 text-xs font-medium text-muted">
        {LANGUAGE_LABELS[language]}
      </div>
      <pre
        tabIndex={0}
        aria-label={`${LANGUAGE_LABELS[language]} 코드`}
        className="max-h-[inherit] overflow-x-auto overflow-y-auto py-1.5 font-mono text-[13px] leading-5 break-normal"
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
                  'flex border-l-[3px] pr-3',
                  active ? 'border-accent bg-accent-soft' : 'border-transparent',
                )}
              >
                <span
                  aria-hidden
                  className={cx(
                    'w-8 shrink-0 pr-2.5 text-right tabular-nums select-none',
                    active ? 'font-bold text-accent' : 'text-muted',
                  )}
                >
                  {i + 1}
                </span>
                <span className="whitespace-pre">
                  {tokens.length === 0
                    ? ' '
                    : tokens.map((t, k) => (
                        <span key={k} className={TOKEN_CLASS[t.type]}>
                          {t.text}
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
