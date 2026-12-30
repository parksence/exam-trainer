import { ChevronDown } from 'lucide-react'
import {
  type ButtonHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  useEffect,
  useId,
  useRef,
} from 'react'

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ok' | 'warn' | 'bad'

const VARIANTS: Record<Variant, string> = {
  primary: 'border-transparent bg-accent-solid text-white shadow-[0_6px_16px_-4px_rgba(49,130,246,0.4)] enabled:hover:bg-accent-solid-hover disabled:shadow-none',
  secondary: 'border-control bg-surface text-ink enabled:hover:bg-sunken',
  ghost: 'border-transparent text-muted hover:bg-sunken hover:text-ink',
  danger: 'border-transparent bg-bad-soft text-bad enabled:hover:border-bad-fill/40',
  ok: 'border-transparent bg-ok-soft text-ok enabled:hover:border-ok-fill/40',
  warn: 'border-transparent bg-warn-soft text-warn enabled:hover:border-warn-fill/40',
  bad: 'border-transparent bg-bad-soft text-bad enabled:hover:border-bad-fill/40',
}

/** 터치 화면에서는 44px, 데스크톱에서는 36px 높이를 쓴다. */
export const CONTROL_SIZE = 'min-h-11 md:min-h-9'

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex min-w-11 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold transition-all duration-150 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 md:min-w-9',
        CONTROL_SIZE,
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  )
}

type Tone = 'neutral' | 'accent' | 'ok' | 'bad' | 'warn'

const TONES: Record<Tone, string> = {
  neutral: 'bg-sunken text-sub',
  accent: 'bg-accent-soft text-accent',
  ok: 'bg-ok-soft text-ok',
  bad: 'bg-bad-soft text-bad',
  warn: 'bg-warn-soft text-warn',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
      )}
    >
      {children}
    </span>
  )
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cx('min-w-0 rounded-2xl border bg-surface p-4 shadow-card md:p-5', className)}>
      {children}
    </section>
  )
}

export const FIELD_CLASS =
  'w-full min-w-0 rounded-xl border border-control bg-surface px-3 text-base text-ink transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-muted focus:border-accent-fill focus:ring-3 focus:ring-accent-fill/25 md:text-sm'

export function Select({
  label,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <span className={cx('relative block min-w-0', className)}>
      <select
        aria-label={label}
        className={cx(FIELD_CLASS, CONTROL_SIZE, 'appearance-none truncate pr-9 font-medium')}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
      />
    </span>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: string
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  options: ReadonlyArray<SegmentOption<T>>
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cx('flex gap-0.5 rounded-xl bg-sunken p-1 inset-ring inset-ring-line', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cx(
            'min-h-11 shrink-0 grow rounded-lg px-2.5 text-sm whitespace-nowrap transition-all duration-150 md:min-h-8',
            option.value === value
              ? 'bg-raised font-semibold text-ink shadow-xs'
              : 'font-medium text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function ProgressBar({
  value,
  label,
  tone = 'accent',
  marker,
}: {
  /** 0~100 */
  value: number
  label: string
  tone?: 'accent' | 'ok'
  marker?: number
}) {
  return (
    <div className="relative">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        className="h-2.5 overflow-hidden rounded-full bg-sunken inset-ring inset-ring-line"
      >
        <div
          className={cx('h-full rounded-full transition-[width] duration-300', tone === 'ok' ? 'bg-ok-fill' : 'bg-accent-fill')}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      {marker !== undefined && (
        <span
          aria-hidden
          className="absolute -top-1.5 flex h-5.5 -translate-x-1/2 flex-col items-center"
          style={{ left: `${marker}%` }}
        >
          <span className="size-1.5 shrink-0 rounded-full bg-ink" />
          <span className="-mt-px w-0.5 flex-1 rounded-full bg-ink" />
        </span>
      )}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  )
}

/** 표가 넓어도 페이지가 아니라 표 영역만 가로로 스크롤된다. */
export function DataTable({
  caption,
  headers,
  rows,
  renderCell = (text) => text,
}: {
  caption?: string
  headers: string[]
  rows: string[][]
  /** 본문 칸에는 행과 열의 순번(0부터)을 함께 넘긴다 */
  renderCell?: (text: string, at?: { row: number; col: number }) => ReactNode
}) {
  return (
    <div className="max-w-full overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-sm">
        {caption && (
          <caption className="border-b bg-sunken px-3 py-1.5 text-left font-mono text-xs font-semibold text-muted">
            {caption}
          </caption>
        )}
        <thead>
          <tr className="border-b bg-sunken">
            {headers.map((h, i) => (
              <th key={i} scope="col" className="px-3 py-1.5 text-left text-[13px] font-semibold whitespace-nowrap text-sub">
                {renderCell(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-b last:border-b-0">
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={cx('px-3 py-1.5 align-top tabular-nums', cell === 'NULL' && 'text-muted italic')}
                >
                  {renderCell(cell, { row: r, col: c })}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border bg-surface p-5 text-ink shadow-pop backdrop:bg-black/45 backdrop:backdrop-blur-xs"
    >
      <h2 id={titleId} className="text-lg font-bold">
        {title}
      </h2>
      <div className="mt-1.5 text-sm leading-relaxed text-sub">{children}</div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button onClick={onCancel}>취소</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
