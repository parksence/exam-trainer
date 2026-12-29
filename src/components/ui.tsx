import {
  type ButtonHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  useEffect,
  useId,
  useRef,
} from 'react'

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'border-transparent bg-accent-solid text-white hover:opacity-90',
  secondary: 'border-control/60 bg-surface text-ink hover:bg-sunken',
  ghost: 'border-transparent text-muted hover:bg-sunken hover:text-ink',
  danger: 'border-bad/50 bg-surface text-bad hover:bg-bad-soft',
}

/** 터치 화면에서는 44px, 데스크톱에서는 36px 높이를 쓴다. */
export const CONTROL_SIZE = 'min-h-11 md:min-h-9'

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex min-w-11 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 md:min-w-9',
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
  neutral: 'bg-sunken text-muted',
  accent: 'bg-accent-soft text-accent',
  ok: 'bg-ok-soft text-ok',
  bad: 'bg-bad-soft text-bad',
  warn: 'bg-warn-soft text-warn',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        TONES[tone],
      )}
    >
      {children}
    </span>
  )
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cx('min-w-0 rounded-lg border bg-surface p-3 md:p-4', className)}>
      {children}
    </section>
  )
}

export const FIELD_CLASS =
  'w-full min-w-0 rounded-md border border-control/60 bg-surface px-2.5 text-base text-ink placeholder:text-muted md:text-sm'

export function Select({
  label,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <select aria-label={label} className={cx(FIELD_CLASS, CONTROL_SIZE, className)} {...props}>
      {children}
    </select>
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
    <div role="group" aria-label={label} className={cx('flex gap-0.5 rounded-lg bg-sunken p-0.5', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cx(
            'shrink-0 grow rounded-md px-2.5 text-sm whitespace-nowrap transition-colors',
            CONTROL_SIZE,
            option.value === value
              ? 'bg-surface font-semibold text-ink shadow-sm'
              : 'text-muted hover:text-ink',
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
        className="h-2 overflow-hidden rounded-full bg-sunken"
      >
        <div
          className={cx('h-full rounded-full', tone === 'ok' ? 'bg-ok' : 'bg-accent')}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      {marker !== undefined && (
        <span
          aria-hidden
          className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 bg-ink"
          style={{ left: `${marker}%` }}
        />
      )}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="font-medium">{title}</p>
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
  renderCell?: (text: string) => ReactNode
}) {
  return (
    <div className="max-w-full overflow-x-auto rounded-md border">
      <table className="w-full border-collapse text-sm">
        {caption && (
          <caption className="border-b bg-sunken px-2.5 py-1 text-left font-mono text-xs font-semibold text-muted">
            {caption}
          </caption>
        )}
        <thead>
          <tr className="border-b bg-sunken">
            {headers.map((h, i) => (
              <th key={i} scope="col" className="px-2.5 py-1.5 text-left font-semibold whitespace-nowrap">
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
                  className={cx('px-2.5 py-1.5 align-top', cell === 'NULL' && 'text-muted italic')}
                >
                  {renderCell(cell)}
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
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-lg border bg-surface p-4 text-ink backdrop:bg-black/50"
    >
      <h2 id={titleId} className="font-semibold">
        {title}
      </h2>
      <div className="mt-2 text-sm text-muted">{children}</div>
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onCancel}>취소</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
