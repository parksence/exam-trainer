import { Download, Pencil, Play, Plus, Trash2, TriangleAlert, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { QuestionBadges } from '../components/question.tsx'
import { type Incoming, ShareCard } from '../components/ShareCard.tsx'
import { QuestionEditor } from '../components/QuestionEditor.tsx'
import { Button, ConfirmDialog, cx, Panel } from '../components/ui.tsx'
import { TRACKS } from '../data/tracks.ts'
import type { ExamStore } from '../hooks/useExamStore.ts'
import { downloadJson } from '../lib/download.ts'
import { backupFileName, formatStamp, recoveryMessage } from '../lib/format.ts'
import {
  type AppState,
  mergeMultiStates,
  type MultiTrackState,
  overwriteTracks,
  parseMultiExport,
  readLastBackupAt,
  type RecoveryReport,
  serializeMultiState,
  summarizeMerge,
  writeLastBackupAt,
} from '../lib/storage.ts'
import type { Question } from '../types/exam.ts'

export function ManageView({
  store,
  onSolve,
  onReset,
}: {
  store: ExamStore
  onSolve: (id: string) => void
  onReset: (keepCustomQuestions: boolean) => void
}) {
  return (
    <div className="space-y-6">
      <h1 className="sr-only">내 문제와 데이터 관리</h1>
      {store.recovery && <RecoveryCard report={store.recovery} onDismiss={store.dismissRecovery} />}
      <CustomQuestions store={store} onSolve={onSolve} />
      <BackupSection store={store} />
      <ResetSection trackName={store.track.shortName} onReset={onReset} />
    </div>
  )
}

function RecoveryCard({ report, onDismiss }: { report: RecoveryReport; onDismiss: () => void }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <section
      aria-labelledby="recovery-title"
      className="rounded-2xl border border-warn-fill/40 bg-warn-soft p-4 text-sm"
    >
      <h2 id="recovery-title" className="flex items-center gap-1.5 text-[15px] font-bold text-warn">
        <TriangleAlert size={18} aria-hidden className="shrink-0" />
        손상된 저장 데이터
      </h2>
      <p className="mt-1">{recoveryMessage(report)}</p>
      {!report.kept && (
        <p className="mt-1 font-semibold">
          저장 공간이 부족해 원본을 보관하지 못했습니다. 창을 닫기 전에 원본을 내려받으세요.
        </p>
      )}
      {report.errors.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer py-3 font-semibold md:py-1.5">
            오류 내용 보기
          </summary>
          <ul className="max-h-40 list-disc overflow-y-auto pl-5 break-all">
            {report.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          onClick={() => downloadJson(report.original, `corrupt-original-${backupFileName()}`)}
        >
          <Download size={16} aria-hidden />
          손상 전 원본 내려받기
        </Button>
        <Button variant="danger" onClick={() => setConfirming(true)}>
          격리 기록 지우기
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="격리 기록을 지울까요?"
        confirmLabel="지우기"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={onDismiss}
      >
        <p>
          보관한 원본을 지웁니다. 격리된 항목은 다시 살릴 수 없으니 필요하면 먼저 원본을 내려받으세요.
          지금 쓰는 학습 기록은 그대로입니다.
        </p>
      </ConfirmDialog>
    </section>
  )
}

function CustomQuestions({ store, onSolve }: { store: ExamStore; onSolve: (id: string) => void }) {
  const [editing, setEditing] = useState<{ question?: Question } | null>(null)
  const [deleting, setDeleting] = useState<Question | null>(null)
  const custom = store.state.customQuestions

  if (editing) {
    const { question } = editing
    return (
      <QuestionEditor
        question={question}
        track={store.track}
        onCancel={() => setEditing(null)}
        onSave={(draft) => {
          // 편집하는 동안 다른 탭에서 지워졌다면 새 문제로 저장해 입력한 내용을 지킨다.
          if (question && custom.some((q) => q.id === question.id)) {
            store.updateQuestion(question.id, draft)
          } else {
            store.addQuestion(draft)
          }
          setEditing(null)
          window.scrollTo(0, 0)
        }}
      />
    )
  }

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="px-1 text-[15px] font-bold">{store.track.shortName} 나만의 문제 {custom.length}개</h2>
        <Button variant="primary" onClick={() => setEditing({})}>
          <Plus size={16} aria-hidden />새 문제 추가
        </Button>
      </div>
      {custom.length === 0 ? (
        <Panel>
          <p className="text-sm text-muted">
            틀리기 쉬운 문제를 직접 추가하면 문제풀이와 복습 목록에 함께 나옵니다.
          </p>
        </Panel>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-surface shadow-card">
          {custom.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
              <div className="min-w-48 flex-1">
                <p className="text-[15px] font-semibold">{q.title}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <QuestionBadges question={q} />
                </div>
              </div>
              <div className="flex gap-1.5">
                <Button aria-label={`${q.title} 풀기`} onClick={() => onSolve(q.id)}>
                  <Play size={16} aria-hidden />
                  풀기
                </Button>
                <Button aria-label={`${q.title} 수정`} onClick={() => setEditing({ question: q })}>
                  <Pencil size={16} aria-hidden />
                </Button>
                <Button
                  variant="danger"
                  aria-label={`${q.title} 삭제`}
                  onClick={() => setDeleting(q)}
                >
                  <Trash2 size={16} aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="문제를 삭제할까요?"
        confirmLabel="삭제"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) store.deleteQuestion(deleting.id)
          setDeleting(null)
        }}
      >
        <p>{deleting?.title} 문제와 풀이 기록을 함께 삭제합니다. 되돌릴 수 없습니다.</p>
      </ConfirmDialog>
    </section>
  )
}

/** 0건인 항목은 빼고 병합 결과를 문장으로 만든다. */
function describeMerge(current: AppState, incoming: AppState): string[] {
  const s = summarizeMerge(current, incoming)
  const line = (label: string, parts: Array<[string, number]>) => {
    const shown = parts.filter(([, n]) => n > 0).map(([name, n]) => `${name} ${n}개`)
    return `${label}: ${shown.length > 0 ? shown.join(', ') : '변경 없음'}`
  }
  return [
    line('풀이 기록', [
      ['추가', s.progressAdded],
      ['갱신', s.progressUpdated],
    ]),
    line('메모', [
      ['그대로 유지', s.notesKept],
      ['추가', s.notesAdded],
      ['두 내용을 합침', s.notesCombined],
    ]),
    line('북마크', [
      ['추가', s.bookmarksAdded],
      ['해제', s.bookmarksRemoved],
    ]),
    line('나만의 문제', [
      ['추가', s.questionsAdded],
      ['갱신', s.questionsUpdated],
    ]),
    line('모의고사 기록', [
      ['추가', s.examsAdded],
      ['갱신', s.examsUpdated],
    ]),
    line('암기 카드', [
      ['추가', s.cardsAdded],
      ['갱신', s.cardsUpdated],
    ]),
    ...(s.activityDaysChanged > 0 ? [`날짜별 풀이 수: ${s.activityDaysChanged}일 갱신`] : []),
    ...(s.pinsAdded > 0 ? [`고정한 치트시트: 추가 ${s.pinsAdded}개`] : []),
    ...(incoming.studyPlan
      ? [`학습 계획: ${s.planImported ? '백업의 시험일과 하루 목표를 가져옴' : '지금 설정 유지'}`]
      : []),
  ]
}

const isEmptyTrack = (s: AppState): boolean =>
  [s.progress, s.customQuestions, s.mockExams, s.flashcards, s.pinnedSheets ?? [], s.activityLog ?? {}].every(
    (part) => Object.keys(part).length === 0,
  ) && !s.studyPlan

function BackupSection({ store }: { store: ExamStore }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [incoming, setIncoming] = useState<({ name: string } & Incoming) | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)
  const [lastBackupAt, setLastBackupAt] = useState(readLastBackupAt)
  const current = store.multi
  const preview = useMemo(
    () =>
      (incoming?.included ?? []).map((id) => ({
        id,
        data: incoming!.state.tracks[id],
        changes: describeMerge(current.tracks[id], incoming!.state.tracks[id]),
      })),
    [current, incoming],
  )

  // 공유 코드 입력란이 길어도 바로 볼 수 있게 병합 미리보기로 옮긴다.
  const previewRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (incoming) previewRef.current?.focus()
  }, [incoming])
  const open = (name: string, { state, included }: Incoming) => {
    setMessage('')
    setErrors([])
    setIncoming({ name, state, included })
  }

  const download = () => {
    downloadJson(serializeMultiState(current, new Date(), 2), backupFileName())
    setLastBackupAt(writeLastBackupAt())
  }

  const read = async (file: File) => {
    setMessage('')
    setIncoming(null)
    let text: string
    try {
      text = await file.text()
    } catch {
      setErrors(['파일을 읽지 못했습니다'])
      return
    }
    const result = parseMultiExport(text)
    setErrors(result.ok ? [] : result.errors)
    if (result.ok) open(file.name, result)
  }

  const apply = (next: MultiTrackState, done: string) => {
    store.replaceAll(next)
    setIncoming(null)
    setConfirmOverwrite(false)
    setMessage(done)
  }

  return (
    <section>
      <h2 className="mb-2 px-1 text-[15px] font-bold">데이터 백업과 복원</h2>
      <Panel className="space-y-3">
        <p className="text-sm text-sub">
          세 시험의 풀이 기록, 메모, 모의고사 기록, 나만의 문제가 파일 하나에 백업됩니다. 암기 카드 숙지 상태와 학습
          계획, 고정한 치트시트도 들어갑니다. 예전 백업 파일은 정처기 실기 기록으로 가져옵니다.
        </p>
        <p className="text-sm font-medium tabular-nums">
          {lastBackupAt ? `마지막 백업: ${formatStamp(lastBackupAt)}` : '아직 백업한 적이 없습니다'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={download}>
            <Download size={16} aria-hidden />
            JSON 백업 다운로드
          </Button>
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={16} aria-hidden />
            JSON 파일 가져오기
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="백업 파일 선택"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void read(file)
            }}
          />
        </div>

        {errors.length > 0 && (
          <div role="alert" className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-sm">
            <p className="font-semibold text-bad">
              파일을 가져오지 않았습니다. 오류 {errors.length}건
            </p>
            <ul className="mt-1 max-h-48 list-disc overflow-y-auto pl-5">
              {errors.slice(0, 50).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

      </Panel>

      <div className="mt-3">
        <ShareCard state={current} onIncoming={open} />
      </div>

      {incoming && (
        <div
          ref={previewRef}
          tabIndex={-1}
          role="region"
          aria-label="가져올 데이터 확인"
          className="mt-3 scroll-mt-18 rounded-2xl bg-accent-soft px-4 py-3.5 text-sm outline-none"
        >
          <p className="font-semibold">{incoming.name}</p>
          <h3 className="mt-2 font-semibold">병합하면 이렇게 바뀝니다</h3>
          {preview.map(({ id, data, changes }) => (
            <section key={id} className="mt-1.5">
              <h4 className="font-semibold text-accent">{TRACKS[id].shortName}</h4>
              {isEmptyTrack(data) ? (
                <p>가져올 기록이 없습니다.</p>
              ) : (
                <>
                  <p>
                    풀이 기록 {Object.keys(data.progress).length}개, 나만의 문제 {data.customQuestions.length}개,
                    모의고사 {data.mockExams.length}회, 암기 카드 {Object.keys(data.flashcards).length}장
                  </p>
                  <ul className="mt-0.5 list-disc pl-5 tabular-nums">
                    {changes.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          ))}
          <p className="mt-1.5 text-xs text-sub">
            풀이 기록은 문제마다 더 최근에 푼 쪽을 쓰고, 서로 다른 메모는 모두 남깁니다. 덮어쓰면 지금
            데이터가 사라집니다. 가져온 데이터에 없는 시험의 기록은 그대로 둡니다.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() =>
                apply(
                  mergeMultiStates(current, incoming.state, incoming.included),
                  '가져온 데이터를 병합했습니다.',
                )
              }
            >
              병합하기
            </Button>
            <Button variant="danger" onClick={() => setConfirmOverwrite(true)}>
              덮어쓰기
            </Button>
            <Button variant="ghost" onClick={() => setIncoming(null)}>
              취소
            </Button>
          </div>
        </div>
      )}
      <p role="status" className={cx('mt-3 px-1 text-sm font-medium text-ok', !message && 'sr-only')}>
        {message}
      </p>
      <ConfirmDialog
        open={confirmOverwrite}
        title="지금 데이터를 덮어쓸까요?"
        confirmLabel="덮어쓰기"
        danger
        onCancel={() => setConfirmOverwrite(false)}
        onConfirm={() =>
          incoming &&
          apply(overwriteTracks(current, incoming.state, incoming.included), '가져온 데이터로 덮어썼습니다.')
        }
      >
        <p>
          {incoming?.included.map((id) => TRACKS[id].shortName).join(', ')} 시험의 풀이 기록과 나만의 문제가 가져온
          데이터의 내용으로 바뀝니다. 되돌릴 수 없습니다.
        </p>
      </ConfirmDialog>
    </section>
  )
}

function ResetSection({
  trackName,
  onReset,
}: {
  trackName: string
  onReset: (keepCustomQuestions: boolean) => void
}) {
  const [keep, setKeep] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)
  return (
    <section>
      <h2 className="mb-2 px-1 text-[15px] font-bold">{trackName} 학습 기록 초기화</h2>
      <Panel>
        <p className="mb-1 text-sm text-sub">지금 고른 시험의 기록만 지웁니다. 다른 시험의 기록은 그대로 둡니다.</p>
        <fieldset>
          <legend className="sr-only">초기화 범위</legend>
          {[
            { value: true, label: '학습 기록만 지우고 나만의 문제는 남기기' },
            { value: false, label: '나만의 문제까지 모두 지우기' },
          ].map((option) => (
            <label key={option.label} className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
              <input
                type="radio"
                name="reset-scope"
                className="size-4 accent-accent-solid"
                checked={keep === option.value}
                onChange={() => setKeep(option.value)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="danger" onClick={() => setConfirming(true)}>
            학습 기록 초기화
          </Button>
          <span role="status" className="text-sm text-ok">
            {done && '초기화했습니다.'}
          </span>
        </div>
      </Panel>
      <ConfirmDialog
        open={confirming}
        title={`${trackName} ${keep ? '학습 기록을 지울까요?' : '데이터를 모두 지울까요?'}`}
        confirmLabel="초기화"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          onReset(keep)
          setConfirming(false)
          setDone(true)
        }}
      >
        <p>
          풀이 기록, 메모, 모의고사 기록, 진행 중인 시험, 암기 카드 상태
          {keep ? '를 지웁니다.' : ', 학습 계획, 나만의 문제를 모두 지웁니다.'} 되돌릴 수 없으니 필요하면 먼저
          백업하세요.
        </p>
      </ConfirmDialog>
    </section>
  )
}
