import { Download, Pencil, Play, Plus, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { QuestionBadges } from '../components/question.tsx'
import { QuestionEditor } from '../components/QuestionEditor.tsx'
import { Button, ConfirmDialog, cx, Panel } from '../components/ui.tsx'
import type { ExamStore } from '../hooks/useExamStore.ts'
import { backupFileName } from '../lib/format.ts'
import { type AppState, mergeStates, parseExport, serializeState } from '../lib/storage.ts'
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
      <CustomQuestions store={store} onSolve={onSolve} />
      <BackupSection store={store} />
      <ResetSection onReset={onReset} />
    </div>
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
        <h2 className="px-1 text-[15px] font-bold">나만의 문제 {custom.length}개</h2>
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

function BackupSection({ store }: { store: ExamStore }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [incoming, setIncoming] = useState<{ name: string; state: AppState } | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([serializeState(store.state)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = backupFileName()
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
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
    const result = parseExport(text)
    setErrors(result.ok ? [] : result.errors)
    if (result.ok) setIncoming({ name: file.name, state: result.state })
  }

  const apply = (next: AppState, done: string) => {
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
          풀이 기록, 메모, 모의고사 기록, 나만의 문제가 백업됩니다. 암기 카드의 숙지 상태는 들어가지
          않습니다.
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

        {incoming && (
          <div className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm">
            <p className="font-semibold">{incoming.name}</p>
            <p className="mt-0.5">
              풀이 기록 {Object.keys(incoming.state.progress).length}개, 나만의 문제{' '}
              {incoming.state.customQuestions.length}개, 모의고사 {incoming.state.mockExams.length}회
            </p>
            <p className="mt-1 text-xs text-sub">
              병합하면 문제마다 더 최근에 푼 기록을 남깁니다. 덮어쓰면 지금 데이터가 사라집니다.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() =>
                  apply(mergeStates(store.state, incoming.state), '백업 데이터를 병합했습니다.')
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
        <p role="status" className={cx('text-sm font-medium text-ok', !message && 'sr-only')}>
          {message}
        </p>
      </Panel>
      <ConfirmDialog
        open={confirmOverwrite}
        title="지금 데이터를 덮어쓸까요?"
        confirmLabel="덮어쓰기"
        danger
        onCancel={() => setConfirmOverwrite(false)}
        onConfirm={() => incoming && apply(incoming.state, '백업 데이터로 덮어썼습니다.')}
      >
        <p>현재 풀이 기록과 나만의 문제가 백업 파일의 내용으로 바뀝니다. 되돌릴 수 없습니다.</p>
      </ConfirmDialog>
    </section>
  )
}

function ResetSection({ onReset }: { onReset: (keepCustomQuestions: boolean) => void }) {
  const [keep, setKeep] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)
  return (
    <section>
      <h2 className="mb-2 px-1 text-[15px] font-bold">학습 기록 초기화</h2>
      <Panel>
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
        title={keep ? '학습 기록을 지울까요?' : '모든 데이터를 지울까요?'}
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
          {keep ? '를 지웁니다.' : '와 나만의 문제를 모두 지웁니다.'} 되돌릴 수 없으니 필요하면 먼저
          백업하세요.
        </p>
      </ConfirmDialog>
    </section>
  )
}
