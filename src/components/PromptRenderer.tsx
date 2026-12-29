import { useMemo } from 'react'
import { parseInline, parsePrompt } from '../lib/prompt.ts'
import { cx, DataTable } from './ui.tsx'

export function InlineText({ text }: { text: string }) {
  return parseInline(text).map((token, i) => {
    if (token.type === 'strong') return <strong key={i}>{token.text}</strong>
    if (token.type === 'code') {
      return (
        <code key={i} className="rounded-md bg-sunken px-1 font-mono text-[0.92em]">
          {token.text}
        </code>
      )
    }
    return token.text
  })
}

/** 지문의 표, 목록, 문단을 React 요소로 그린다. */
export function PromptRenderer({ text }: { text: string }) {
  const blocks = useMemo(() => parsePrompt(text), [text])
  return (
    <div className="space-y-3 text-[15px] leading-relaxed">
      {blocks.map((block, i) => {
        if (block.type === 'table') {
          return (
            <DataTable
              key={i}
              caption={block.caption}
              headers={block.headers}
              rows={block.rows}
              renderCell={(cell) => <InlineText text={cell} />}
            />
          )
        }
        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul'
          return (
            <List
              key={i}
              start={block.ordered ? block.start : undefined}
              className={cx('space-y-1 pl-5', block.ordered ? 'list-decimal' : 'list-disc')}
            >
              {block.items.map(([first, ...rest], j) => (
                <li key={j}>
                  <InlineText text={first ?? ''} />
                  {rest.map((line, k) => (
                    <span key={k} className="mt-0.5 block font-mono text-sm">
                      <InlineText text={line} />
                    </span>
                  ))}
                </li>
              ))}
            </List>
          )
        }
        return (
          <p key={i}>
            {block.lines.map((line, j) => (
              <span key={j} className="block">
                <InlineText text={line} />
              </span>
            ))}
          </p>
        )
      })}
    </div>
  )
}
