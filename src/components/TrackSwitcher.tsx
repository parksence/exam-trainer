import { Check, ChevronDown, ClipboardCheck, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { TRACK_IDS, TRACKS } from '../data/tracks.ts'
import { loadMockSession } from '../hooks/useMockSession.ts'
import type { ExamStore } from '../hooks/useExamStore.ts'
import { summarizeTrack } from '../lib/trackSummary.ts'
import { trackStorage } from '../lib/trackStorage.ts'
import type { ExamTrackConfig, ExamTrackId } from '../types/exam.ts'
import { Badge, Button, cx, ProgressBar } from './ui.tsx'

export const passRule = (track: ExamTrackConfig): string =>
  `${track.passScore}점 이상 합격${track.minCategoryScore === undefined ? '' : `, 과목별 ${track.minCategoryScore}점 미만 과락`}`

/** 머리글 왼쪽의 시험 선택 버튼. 누르면 세 시험의 기준과 예상 점수를 비교하고 바꿀 수 있다. */
export function TrackSwitcher({
  store,
  onSwitch,
}: {
  store: ExamStore
  onSwitch: (track: ExamTrackId) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (open) ref.current?.showModal()
    else ref.current?.close()
  }, [open])

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`시험 바꾸기, 지금은 ${store.track.name}`}
        onClick={() => setOpen(true)}
        className="-ml-1.5 flex h-11 min-w-0 items-center gap-2 rounded-xl px-1.5 text-[17px] font-bold tracking-tight transition-colors hover:bg-sunken/70"
      >
        <span
          aria-hidden
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3182F6] to-[#1B64DA] text-white shadow-[0_4px_10px_-3px_rgba(49,130,246,0.55)]"
        >
          <ClipboardCheck size={18} strokeWidth={2.4} />
        </span>
        <span className="truncate">{store.track.shortName}</span>
        <ChevronDown size={16} strokeWidth={2.4} aria-hidden className="shrink-0 text-muted" />
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        // 카드 바깥의 어두운 부분을 누르면 닫는다.
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        className="mx-auto mt-16 mb-auto max-h-[calc(100dvh-5rem)] w-[min(30rem,calc(100vw-1.5rem))] overflow-y-auto rounded-3xl whitespace-normal border bg-surface p-0 text-ink shadow-pop backdrop:bg-black/45 backdrop:backdrop-blur-xs"
      >
        {open && (
          <div className="p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id={titleId} className="text-lg font-bold">
                준비하는 시험
              </h2>
              <Button variant="ghost" aria-label="닫기" className="-mr-2 px-0" onClick={() => setOpen(false)}>
                <X size={20} aria-hidden />
              </Button>
            </div>
            <ul className="space-y-2.5">
              {TRACK_IDS.map((id) => (
                <li key={id}>
                  <TrackCard
                    id={id}
                    store={store}
                    onSelect={() => {
                      setOpen(false)
                      if (id !== store.track.id) onSwitch(id)
                    }}
                  />
                </li>
              ))}
            </ul>
            <p className="mt-3 px-1 text-xs text-muted">
              풀이 기록과 모의고사, 암기 카드, 학습 계획은 시험마다 따로 저장합니다.
            </p>
          </div>
        )}
      </dialog>
    </>
  )
}

function TrackCard({ id, store, onSelect }: { id: ExamTrackId; store: ExamStore; onSelect: () => void }) {
  const track = TRACKS[id]
  const current = id === store.track.id
  const { estimate, solved, total } = summarizeTrack(id, store.multi.tracks[id])
  const [inExam] = useState(() => loadMockSession(trackStorage(id)) !== null)
  return (
    <button
      type="button"
      aria-current={current ? 'true' : undefined}
      onClick={onSelect}
      className={cx(
        'block w-full rounded-2xl border p-3.5 text-left transition-colors hover:bg-sunken/70',
        current && 'border-accent-fill bg-accent-soft/50',
      )}
    >
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[15px] font-bold">{track.name}</span>
        {inExam && <Badge tone="warn">시험 진행 중</Badge>}
        {current && (
          <Badge tone="accent">
            <Check size={12} strokeWidth={3} aria-hidden />
            선택됨
          </Badge>
        )}
      </span>
      <span className="mt-0.5 block text-xs text-sub">{track.description}</span>
      <span className="mt-2 flex flex-wrap gap-1">
        <Badge>{track.badge}</Badge>
        <Badge>{passRule(track)}</Badge>
      </span>
      <span className="mt-3 block">
        <ProgressBar
          value={estimate.score}
          label={`${track.shortName} 예상 점수`}
          tone={estimate.passed ? 'ok' : 'accent'}
          marker={track.passScore}
        />
      </span>
      <span className="mt-1.5 flex justify-between gap-2 text-xs text-muted tabular-nums">
        <span>
          예상 <strong className="text-sm text-ink">{estimate.score}점</strong>
        </span>
        <span>
          풀이 {solved} / {total}문항
        </span>
      </span>
    </button>
  )
}
