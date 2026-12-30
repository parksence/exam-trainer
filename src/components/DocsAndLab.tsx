import { BookOpenText, ChevronDown, ExternalLink, Search, Terminal } from 'lucide-react'
import { EXTERNAL_LABS } from '../lib/ckaSim.ts'
import type { DocsRef, OpenBookDoc } from '../types/exam.ts'
import { CodeBlock } from './CodeBlock.tsx'
import { cx } from './ui.tsx'

/** 시험 중에도 볼 수 있는 공식 문서로 가는 카드. 검색할 말까지 알려 줘 찾는 연습을 하게 한다. */
export function DocsCard({ docs }: { docs: DocsRef }) {
  return (
    <a
      href={docs.url}
      target="_blank"
      rel="noopener"
      className="flex min-h-14 items-center gap-3 rounded-xl border bg-surface px-3 py-2.5 transition-colors hover:bg-sunken/70"
    >
      <span
        aria-hidden
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent"
      >
        <BookOpenText size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold break-words">
          {docs.label}
          <span className="sr-only"> (새 창)</span>
        </span>
        <span className="block text-xs break-words text-muted">
          {new URL(docs.url).host} · 시험 중에 볼 수 있는 문서
        </span>
        {docs.keywords && (
          <span className="mt-1 flex items-center gap-1 text-xs text-sub">
            <Search size={12} aria-hidden className="shrink-0" />
            검색어: {docs.keywords}
          </span>
        )}
      </span>
      <ExternalLink size={16} aria-hidden className="shrink-0 text-muted" />
    </a>
  )
}

export function LocalLab({ script }: { script: string }) {
  return (
    <details className="group rounded-xl border bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold md:min-h-9 [&::-webkit-details-marker]:hidden">
        <Terminal size={16} aria-hidden className="text-accent" />
        로컬 kind 실습 스크립트
        <ChevronDown
          size={16}
          aria-hidden
          className="ml-auto text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-2 border-t p-3">
        <p className="text-xs text-muted">
          Docker가 실행 중이고 kind와 kubectl{/\bhelm /.test(script) && ', helm'}이 설치된 컴퓨터의 bash나 아래 온라인 클러스터(KodeKloud·Killercoda)에서 위에서부터 한 줄씩 실행해 보세요. 일부러 실패를 보여 주는 줄도 있습니다. 마지막 줄은 연습용 클러스터를 지웁니다.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {EXTERNAL_LABS.map((lab) => (
            <a
              key={lab.url}
              href={lab.url}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-control bg-sunken px-2.5 text-xs font-semibold text-accent hover:underline md:min-h-7"
            >
              {lab.label}
              <ExternalLink size={12} aria-hidden />
            </a>
          ))}
        </div>
        <CodeBlock code={script} language="bash" />
      </div>
    </details>
  )
}

/** 시험에서 허용하는 문서 목록 */
export function OpenBookLinks({
  docs,
  className,
}: {
  docs: readonly OpenBookDoc[]
  className?: string
}) {
  return (
    <div className={cx('flex flex-wrap items-center gap-x-1 text-sm', className)}>
      <span className="mr-1 text-xs font-semibold text-muted">시험 중 볼 수 있는 문서</span>
      {docs.map((d) => (
        <a
          key={d.url}
          href={d.url}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold text-accent hover:underline md:min-h-8"
        >
          {d.label}
          <span className="sr-only"> (새 창)</span>
          <ExternalLink size={13} aria-hidden />
        </a>
      ))}
    </div>
  )
}

/** 응시 화면 위쪽에 늘 떠 있는 문서 링크. 문항을 옮겨 다녀도 같은 자리에 있다. */
export function OpenBookBar({ docs, className }: { docs: readonly OpenBookDoc[]; className?: string }) {
  return (
    <nav aria-label="시험 중 볼 수 있는 공식 문서" className={cx('flex items-center text-[13px]', className)}>
      <BookOpenText size={16} aria-hidden className="mr-1 shrink-0 text-muted" />
      {docs.map(
        (d) =>
          d.hud && (
            <a
              key={d.url}
              href={d.url}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center gap-0.5 rounded-lg px-1.5 font-semibold whitespace-nowrap text-accent hover:underline md:min-h-8"
            >
              {d.hud}
              <span className="sr-only"> (새 창)</span>
              <ExternalLink size={12} aria-hidden />
            </a>
          ),
      )}
    </nav>
  )
}
