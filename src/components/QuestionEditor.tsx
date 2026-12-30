import { Plus, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/categories.ts'
import {
  emptyForm,
  fixedMode,
  type QuestionForm,
  toDraft,
  toForm,
  type TraceRow,
  validateDraft,
  withType,
} from '../lib/customForm.ts'
import { isBlankType } from '../lib/blanks.ts'
import { MATCH_MODE_LABELS, TYPE_LABELS } from '../lib/format.ts'
import type { CustomQuestionDraft } from '../lib/storage.ts'
import type { CategoryId, ExamTrackConfig, MatchMode, Question, QuestionType } from '../types/exam.ts'
import { LANGUAGE_LABELS } from './CodeBlock.tsx'
import { Button, CONTROL_SIZE, cx, FIELD_CLASS, Panel, Select } from './ui.tsx'

function Field({
  label,
  help,
  className,
  children,
}: {
  label: string
  help?: string
  className?: string
  children: ReactNode
}) {
  return (
    <label className={cx('block min-w-0 text-sm', className)}>
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {help && <span className="mt-1 block text-xs text-muted">{help}</span>}
    </label>
  )
}

const INPUT = cx(FIELD_CLASS, CONTROL_SIZE)
const TEXTAREA = cx(FIELD_CLASS, 'block resize-y py-2')

const entries = <K extends string>(labels: Record<K, string>, keys = Object.keys(labels) as K[]) =>
  keys.map((value) => (
    <option key={value} value={value}>
      {labels[value]}
    </option>
  ))

const FREE_MODES = (Object.keys(MATCH_MODE_LABELS) as MatchMode[]).filter(
  (mode) => mode !== 'choice-index' && mode !== 'cli-equivalent',
)

export function QuestionEditor({
  question,
  track,
  onSave,
  onCancel,
}: {
  /** 없으면 새 문제 */
  question?: Question
  track: ExamTrackConfig
  onSave: (draft: CustomQuestionDraft) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState<QuestionForm>(() => (question ? toForm(question) : emptyForm(track)))
  const [errors, setErrors] = useState<string[]>([])
  const errorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (errors.length > 0) errorRef.current?.focus()
  }, [errors])

  const blank = isBlankType(form.type)
  const choice = form.type === 'multiple-choice'
  const cli = form.type === 'cli-command'
  const mode = fixedMode(form.type)
  /** 가져온 문제가 이 시험에서 쓰지 않는 유형이어도 고칠 수 있게 목록에 남긴다. */
  const types = [...new Set<QuestionType>([...track.questionTypes, form.type])]
  const patch = (change: Partial<QuestionForm>) => setForm((f) => ({ ...f, ...change }))
  const patchTrace = (index: number, change: Partial<TraceRow>) =>
    patch({ trace: form.trace.map((row, i) => (i === index ? { ...row, ...change } : row)) })

  const submit = () => {
    const draft = toDraft(form)
    const found = validateDraft(draft)
    setErrors(found)
    if (found.length === 0) onSave(draft)
  }

  return (
    <Panel>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="space-y-3"
      >
        <h2 className="text-lg font-bold">{question ? '문제 수정' : '새 문제 추가'}</h2>
        {errors.length > 0 && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="scroll-mt-18 rounded-xl bg-bad-soft px-3.5 py-2.5 text-sm outline-none"
          >
            <p className="font-semibold text-bad">저장하지 못했습니다</p>
            <ul className="mt-1 list-disc pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="영역">
            <Select
              label="영역"
              value={form.category}
              onChange={(e) => {
                const category = e.target.value as CategoryId
                patch({ category, subcategory: CATEGORY_BY_ID[category].subcategories[0]! })
              }}
            >
              {track.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="세부 과목">
            <Select
              label="세부 과목"
              value={form.subcategory}
              onChange={(e) => patch({ subcategory: e.target.value as QuestionForm['subcategory'] })}
            >
              {CATEGORY_BY_ID[form.category].subcategories.map((s) => (
                <option key={s} value={s}>
                  {SUBCATEGORY_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="유형">
            <Select
              label="유형"
              value={form.type}
              onChange={(e) => patch(withType(form, e.target.value as QuestionType))}
            >
              {entries(TYPE_LABELS, types)}
            </Select>
          </Field>
          <Field label="난이도">
            <Select
              label="난이도"
              value={form.difficulty}
              onChange={(e) =>
                patch({ difficulty: Number(e.target.value) as QuestionForm['difficulty'] })
              }
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </Select>
          </Field>
        </div>

        <Field label="제목">
          <input className={INPUT} value={form.title} onChange={(e) => patch({ title: e.target.value })} />
        </Field>
        <Field label="지문" help="| 열 | 열 | 형식의 표와 - 로 시작하는 목록을 쓸 수 있습니다.">
          <textarea
            rows={4}
            className={TEXTAREA}
            value={form.prompt}
            onChange={(e) => patch({ prompt: e.target.value })}
          />
        </Field>

        <div className="grid gap-3 md:grid-cols-[10rem_1fr]">
          <Field label="코드 언어 (선택)">
            <Select
              label="코드 언어"
              value={form.codeLanguage}
              onChange={(e) =>
                patch({ codeLanguage: e.target.value as QuestionForm['codeLanguage'] })
              }
            >
              <option value="">없음</option>
              {entries(LANGUAGE_LABELS)}
            </Select>
          </Field>
          {form.codeLanguage && (
            <Field
              label="코드"
              help={blank ? '빈칸은 ( ㉠ ), ( ㉡ )처럼 괄호와 기호로 표시합니다.' : undefined}
            >
              <textarea
                rows={8}
                wrap="off"
                spellCheck={false}
                autoCapitalize="off"
                className={cx(TEXTAREA, 'overflow-x-auto font-mono')}
                value={form.codeContent}
                onChange={(e) => patch({ codeContent: e.target.value })}
              />
            </Field>
          )}
        </div>

        {blank && (
          <Field label="실행 결과 (선택)" help="빈칸을 바르게 채웠을 때의 출력. 문제에 함께 보여 줍니다.">
            <textarea
              rows={2}
              spellCheck={false}
              className={cx(TEXTAREA, 'font-mono')}
              value={form.expectedOutput}
              onChange={(e) => patch({ expectedOutput: e.target.value })}
            />
          </Field>
        )}

        {choice && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">보기 4개와 정답</legend>
            {form.choices.map((text, i) => {
              const n = String(i + 1)
              const set = (list: string[], value: string) => list.map((v, j) => (j === i ? value : v))
              return (
                <div key={n} className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 rounded-xl bg-sunken p-2 md:grid-cols-[auto_1fr_1fr]">
                  <label className="flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold md:min-h-9">
                    <input
                      type="radio"
                      name="choice-answer"
                      aria-label={`${n}번을 정답으로`}
                      className="size-4 accent-accent-solid"
                      checked={form.answer === n}
                      onChange={() => patch({ answer: n })}
                    />
                    {n}
                  </label>
                  <input
                    aria-label={`보기 ${n}`}
                    placeholder={`보기 ${n}`}
                    className={INPUT}
                    value={text}
                    onChange={(e) => patch({ choices: set(form.choices, e.target.value) })}
                  />
                  <input
                    aria-label={`보기 ${n} 해설`}
                    placeholder="맞거나 틀린 이유 (선택)"
                    className={cx(INPUT, 'col-start-2 md:col-start-3')}
                    value={form.choiceNotes[i]}
                    onChange={(e) => patch({ choiceNotes: set(form.choiceNotes, e.target.value) })}
                  />
                </div>
              )
            })}
          </fieldset>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Field label="채점 방식">
              <Select
                label="채점 방식"
                value={form.matchMode}
                disabled={mode !== undefined}
                onChange={(e) => patch({ matchMode: e.target.value as QuestionForm['matchMode'] })}
              >
                {entries(MATCH_MODE_LABELS, mode ? [mode] : FREE_MODES)}
              </Select>
            </Field>
            {form.matchMode === 'keyword-all' && form.type !== 'essay' && !blank && (
              <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-9">
                <input
                  type="checkbox"
                  className="size-5 accent-accent-solid"
                  checked={form.ordered}
                  onChange={(e) => patch({ ordered: e.target.checked })}
                />
                키워드 순서까지 일치해야 정답
              </label>
            )}
          </div>
          <Field label="태그 (선택)" help="쉼표로 구분">
            <input className={INPUT} value={form.tags} onChange={(e) => patch({ tags: e.target.value })} />
          </Field>
          {!choice && (
            <Field
              label={form.type === 'essay' ? '모범 답안' : '대표 정답'}
              help={
                form.type === 'essay'
                  ? '채점 뒤에 보여 줄 2~3문장'
                  : blank
                    ? '㉠부터 순서대로 쉼표로 구분'
                    : form.matchMode === 'keyword-all'
                    ? '필요한 키워드를 쉼표로 구분'
                    : cli
                      ? '별칭과 플래그 순서가 달라도 정답으로 처리'
                      : undefined
              }
            >
              <textarea
                rows={3}
                spellCheck={false}
                className={cx(TEXTAREA, 'font-mono')}
                value={form.answer}
                onChange={(e) => patch({ answer: e.target.value })}
              />
            </Field>
          )}
          {!choice && (
            <Field
              label={form.type === 'essay' ? '필수 키워드' : '추가 허용 정답 (선택)'}
              help={
                form.type === 'essay'
                  ? '첫 줄에 쉼표로 구분. 동의어는 갱신|수정, 중복 처럼 구분'
                  : form.matchMode === 'exact-multiline'
                  ? '정답이 여러 개면 --- 만 쓴 줄로 구분'
                  : blank
                    ? '빈칸 수만큼 쉼표로 구분. 같은 칸의 다른 답은 *a|a[0] 처럼 구분'
                  : form.matchMode === 'keyword-all'
                    ? '한 줄에 하나씩. 동의어는 스텁|stub, 드라이버|driver 처럼 구분'
                    : '한 줄에 하나씩'
              }
            >
              <textarea
                rows={3}
                spellCheck={false}
                className={cx(TEXTAREA, 'font-mono')}
                value={form.extraAnswers}
                onChange={(e) => patch({ extraAnswers: e.target.value })}
              />
            </Field>
          )}
          {form.type === 'essay' && (
            <Field
              label="키워드 표시 이름 (선택)"
              help="필수 키워드와 같은 순서로 쉼표로 구분"
              className="md:col-span-2"
            >
              <input
                className={INPUT}
                value={form.rubricLabels}
                onChange={(e) => patch({ rubricLabels: e.target.value })}
              />
            </Field>
          )}
          <Field label="힌트 1">
            <input className={INPUT} value={form.hint1} onChange={(e) => patch({ hint1: e.target.value })} />
          </Field>
          <Field label="힌트 2">
            <input className={INPUT} value={form.hint2} onChange={(e) => patch({ hint2: e.target.value })} />
          </Field>
        </div>

        <Field label="해설">
          <textarea
            rows={3}
            className={TEXTAREA}
            value={form.explanation}
            onChange={(e) => patch({ explanation: e.target.value })}
          />
        </Field>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">단계별 트레이스 (선택)</legend>
          {form.trace.map((row, i) => (
            <div
              key={i}
              className="grid grid-cols-[4.5rem_1fr_auto] gap-2 rounded-xl bg-sunken p-2 md:grid-cols-[4.5rem_1fr_1.5fr_1.5fr_auto]"
            >
              <input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label={`${i + 1}단계 줄 번호`}
                placeholder="줄"
                className={INPUT}
                value={row.line}
                onChange={(e) => patchTrace(i, { line: e.target.value })}
              />
              <input
                aria-label={`${i + 1}단계 제목`}
                placeholder="단계 제목"
                className={INPUT}
                value={row.title}
                onChange={(e) => patchTrace(i, { title: e.target.value })}
              />
              <Button
                variant="ghost"
                aria-label={`${i + 1}단계 삭제`}
                className="px-2 md:order-last"
                onClick={() => patch({ trace: form.trace.filter((_, j) => j !== i) })}
              >
                <Trash2 size={16} aria-hidden />
              </Button>
              <input
                aria-label={`${i + 1}단계 상태`}
                placeholder="변수 상태 (예: i = 1, sum = 3)"
                className={cx(INPUT, 'col-span-3 md:col-span-1')}
                value={row.state}
                onChange={(e) => patchTrace(i, { state: e.target.value })}
              />
              <input
                aria-label={`${i + 1}단계 설명`}
                placeholder="설명 (선택)"
                className={cx(INPUT, 'col-span-3 md:col-span-1')}
                value={row.note}
                onChange={(e) => patchTrace(i, { note: e.target.value })}
              />
              <input
                aria-label={`${i + 1}단계 추적할 변수 값`}
                placeholder="직접 추적할 변수 (선택, 예: i = 1; sum = 3)"
                className={cx(INPUT, 'col-span-3 md:order-last md:col-span-5')}
                value={row.vars}
                onChange={(e) => patchTrace(i, { vars: e.target.value })}
              />
            </div>
          ))}
          <Button
            onClick={() =>
              patch({ trace: [...form.trace, { line: '', title: '', state: '', note: '', vars: '' }] })
            }
          >
            <Plus size={16} aria-hidden />
            단계 추가
          </Button>
        </fieldset>

        <div className="flex justify-end gap-2 border-t pt-3">
          <Button onClick={onCancel}>취소</Button>
          <Button type="submit" variant="primary">
            {question ? '수정 저장' : '문제 추가'}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
