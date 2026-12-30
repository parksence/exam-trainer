import { Boxes, Code2, Cpu, Database, HardDrive, Network, PencilRuler, Server, ShieldCheck, Stethoscope } from 'lucide-react'
import type { CategoryId } from '../types/exam.ts'
import { cx } from './ui.tsx'

const VISUALS: Record<CategoryId, { icon: typeof Code2; className: string }> = {
  programming: { icon: Code2, className: 'bg-accent-soft text-accent' },
  'sql-db': { icon: Database, className: 'bg-ok-soft text-ok' },
  'network-security': { icon: ShieldCheck, className: 'bg-violet-soft text-violet' },
  'sw-engineering': { icon: Cpu, className: 'bg-warn-soft text-warn' },
  'w-sw-dev': { icon: PencilRuler, className: 'bg-warn-soft text-warn' },
  'w-db': { icon: Database, className: 'bg-ok-soft text-ok' },
  'w-prog': { icon: Code2, className: 'bg-accent-soft text-accent' },
  'w-sys-mgmt': { icon: ShieldCheck, className: 'bg-violet-soft text-violet' },
  'cka-troubleshoot': { icon: Stethoscope, className: 'bg-bad-soft text-bad' },
  'cka-arch': { icon: Server, className: 'bg-accent-soft text-accent' },
  'cka-net': { icon: Network, className: 'bg-violet-soft text-violet' },
  'cka-workloads': { icon: Boxes, className: 'bg-ok-soft text-ok' },
  'cka-storage': { icon: HardDrive, className: 'bg-warn-soft text-warn' },
}

/** 영역마다 고유한 색과 아이콘을 쓰는 배지. 이름은 항상 옆에 글자로 함께 쓴다. */
export function CategoryIcon({ id, small }: { id: CategoryId; small?: boolean }) {
  const { icon: Icon, className } = VISUALS[id]
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 items-center justify-center',
        small ? 'size-8 rounded-[10px]' : 'size-10 rounded-xl',
        className,
      )}
    >
      <Icon size={small ? 16 : 20} strokeWidth={2.2} />
    </span>
  )
}
