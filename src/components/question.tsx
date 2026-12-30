import { Check, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, type Ref, useState } from 'react'
import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/categories.ts'
import { blankLabels, isBlankType, joinBlanks, splitBlanks } from '../lib/blanks.ts'
import { diffLines, diffTokens } from '../lib/diff.ts'
import { TYPE_LABELS } from '../lib/format.ts'
import { evaluateRubric } from '../lib/grading.ts'
import type { Flashcard, Question } from '../types/exam.ts'
import { ChoiceInput, ChoiceResult } from './ChoiceInput.tsx'
import { CodeBlock, type LineMark } from './CodeBlock.tsx'
import { DocsCard, LocalLab } from './DocsAndLab.tsx'
import { InlineText, PromptRenderer } from './PromptRenderer.tsx'
import RelatedCards from './RelatedCards.tsx'
import { TraceStepper } from './TraceStepper.tsx'
import { Badge, CONTROL_SIZE, cx, FIELD_CLASS } from './ui.tsx'

export function QuestionBadges({ question }: { question: Question }) {
  return (
    <>
      <Badge tone="accent">
        {CATEGORY_BY_ID[question.category].label} · {SUBCATEGORY_LABELS[question.subcategory]}
      </Badge>
      <Badge>{TYPE_LABELS[question.type]}</Badge>
      <Badge>난이도 {question.difficulty}</Badge>
      {question.source === 'custom' && <Badge tone="warn">내 문제</Badge>}
    </>
  )
}

/**
 * 넓은 화면에서는 지문과 코드를 왼쪽에 고정하고 답과 해설을 오른쪽에 둔다.
 * 트레이스 단계를 넘기는 동안 왼쪽 코드의 강조 줄을 계속 볼 수 있다.
 */
export function QuestionSplit({
  question,
  mark,
  children,
}: {
  question: Question
  mark?: LineMark
  children: ReactNode
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      <div className="min-w-0 space-y-3 self-start lg:sticky lg:top-18 lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto">
        <PromptRenderer text={question.prompt} />
        {question.code && (
          <CodeBlock
            code={question.code.content}
            language={question.code.language}
            mark={mark}
          />
        )}
        {question.expectedOutput && (
          <div className="rounded-xl bg-sunken px-3 py-2">
            <h3 className="text-xs font-semibold text-sub">실행 결과</h3>
            <pre className="mt-0.5 overflow-x-auto font-mono text-sm">{question.expectedOutput}</pre>
          </div>
        )}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  )
}

export const isMultilineAnswer = (q: Question) =>
  q.type === 'essay' || q.matchMode === 'exact-multiline' || q.answers[0]!.includes('\n')

/** 코드의 빈칸마다 입력 칸을 하나씩 둔다. Enter는 다음 칸으로 가고 마지막 칸에서 제출한다. */
function BlankInputs({
  labels,
  value,
  onChange,
  onSubmit,
  inputRef,
}: {
  labels: string[]
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  inputRef?: Ref<HTMLInputElement & HTMLTextAreaElement>
}) {
  const cells = splitBlanks(value, labels.length)
  return (
    <div role="group" aria-label="빈칸 답안" className="grid gap-2 sm:grid-cols-2">
      {labels.map((label, i) => (
        <label key={label} className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft font-bold text-accent"
          >
            {label}
          </span>
          <input
            ref={i === 0 ? inputRef : undefined}
            type="text"
            aria-label={`빈칸 ${label} 답안`}
            enterKeyHint={i === labels.length - 1 ? 'done' : 'next'}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            value={cells[i]}
            onChange={(e) => onChange(joinBlanks(cells.map((c, j) => (j === i ? e.target.value : c))))}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              const group = e.currentTarget.closest('[role=group]')!
              const next = group.querySelectorAll('input')[i + 1]
              if (next) next.focus()
              else onSubmit()
            }}
            className={cx(FIELD_CLASS, CONTROL_SIZE, 'font-mono')}
          />
        </label>
      ))}
    </div>
  )
}

export function AnswerInput({
  question,
  value,
  onChange,
  onSubmit,
  inputRef,
  memoryKey,
}: {
  question: Question
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  inputRef?: Ref<HTMLInputElement & HTMLTextAreaElement>
  /** 4지선다에서 지운 보기를 기억할 이름 */
  memoryKey?: string
}) {
  if (question.type === 'multiple-choice') {
    return (
      <ChoiceInput
        choices={question.choices ?? []}
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        inputRef={inputRef as Ref<HTMLDivElement> | undefined}
        memoryKey={memoryKey}
      />
    )
  }
  const labels = isBlankType(question.type) ? blankLabels(question.code?.content) : []
  if (labels.length > 0) {
    return (
      <BlankInputs labels={labels} value={value} onChange={onChange} onSubmit={onSubmit} inputRef={inputRef} />
    )
  }
  const essay = question.type === 'essay'
  const cli = question.type === 'cli-command'
  const multiline = isMultilineAnswer(question)
  const onKeyDown = (e: KeyboardEvent) => {
    // 한글 조합 중의 Enter는 글자를 확정하는 입력이므로 제출하지 않는다.
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
    if (multiline && !e.metaKey && !e.ctrlKey) return
    e.preventDefault()
    onSubmit()
  }
  const shared = {
    ref: inputRef,
    value,
    onKeyDown,
    'aria-label': '답안',
    autoCapitalize: 'off',
    autoCorrect: 'off',
    autoComplete: 'off',
    spellCheck: false,
  }
  return multiline ? (
    <div>
      <textarea
        {...shared}
        rows={4}
        placeholder={
          essay ? '핵심 키워드를 포함해 2~3문장으로 서술' : '출력 결과를 줄바꿈까지 그대로 입력'
        }
        onChange={(e) => onChange(e.target.value)}
        className={cx(FIELD_CLASS, 'block resize-y py-2', !essay && 'font-mono')}
      />
      <p className="mt-1 hidden text-xs text-muted md:block">Ctrl 또는 Cmd + Enter로 제출</p>
    </div>
  ) : (
    <input
      {...shared}
      type="text"
      enterKeyHint="done"
      placeholder={
        cli ? 'kubectl ...' : question.matchMode === 'keyword-all' ? '여러 개면 쉼표로 구분' : '답을 입력'
      }
      onChange={(e) => onChange(e.target.value)}
      className={cx(FIELD_CLASS, CONTROL_SIZE, cli && 'font-mono')}
    />
  )
}

/** 허용 정답 목록에는 채점용 표기가 있으므로 대표 정답만 보여 준다. */
export function AnswerCompare({
  question,
  userAnswer,
  correct,
}: {
  question: Question
  userAnswer: string
  correct: boolean
}) {
  const box = 'min-w-0 rounded-xl px-3 py-2'
  if (question.type === 'essay') return <EssayCompare question={question} userAnswer={userAnswer} />
  if (question.type === 'multiple-choice') return <ChoiceResult question={question} userAnswer={userAnswer} />
  const labels = isBlankType(question.type) ? blankLabels(question.code?.content) : []
  /** 빈칸 문제는 어느 칸의 답인지 기호를 붙여 줄마다 보여 준다. */
  const show = (answer: string) =>
    labels.length === 0
      ? answer
      : splitBlanks(answer, labels.length)
          .map((cell, i) => `${labels[i]} ${cell.trim() || '(미응답)'}`)
          .join('\n')
  const showDiff =
    !correct &&
    userAnswer.trim() !== '' &&
    (question.type === 'cli-command' || labels.length > 0 || isMultilineAnswer(question))

  return (
    <div className="space-y-2">
      <dl className="grid gap-2 sm:grid-cols-2">
        <div className={cx(box, correct ? 'bg-ok-soft' : 'bg-bad-soft')}>
          <dt className={cx('text-xs font-semibold', correct ? 'text-ok' : 'text-bad')}>내 답</dt>
          <dd className="mt-0.5 font-mono text-sm break-words whitespace-pre-wrap">
            {userAnswer.trim() === '' ? <span className="text-sub">미응답</span> : show(userAnswer)}
          </dd>
        </div>
        <div className={cx(box, 'bg-sunken')}>
          <dt className="text-xs font-semibold text-sub">정답</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold break-words whitespace-pre-wrap">
            {show(question.answers[0]!)}
          </dd>
        </div>
      </dl>
      {showDiff && (
        <AnswerDiff
          isCli={question.type === 'cli-command'}
          userText={show(userAnswer)}
          expectedText={show(question.answers[0]!)}
        />
      )}
    </div>
  )
}

function AnswerDiff({ isCli, userText, expectedText }: { isCli: boolean; userText: string; expectedText: string }) {
  if (isCli) {
    const { userSegments, expectedSegments } = diffTokens(userText, expectedText)
    return (
      <div className="rounded-xl border bg-surface px-3 py-2 text-xs">
        <p className="mb-1 font-semibold text-sub">명령어 차이 비교</p>
        <div className="space-y-1 font-mono text-[12.5px] leading-relaxed break-all">
          <div>
            <span className="mr-1.5 font-sans text-[11px] font-bold text-bad">내 입력</span>
            {userSegments.map((seg, i) => (
              <span
                key={i}
                className={cx(
                  'mr-1 inline-block rounded px-1',
                  seg.kind === 'removed' ? 'bg-bad-soft text-bad line-through' : 'text-sub',
                )}
              >
                {seg.text}
              </span>
            ))}
          </div>
          <div>
            <span className="mr-1.5 font-sans text-[11px] font-bold text-ok">기준 답</span>
            {expectedSegments.map((seg, i) => (
              <span
                key={i}
                className={cx(
                  'mr-1 inline-block rounded px-1',
                  seg.kind === 'added' ? 'bg-ok-soft font-bold text-ok' : 'text-sub',
                )}
              >
                {seg.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    )
  }
  const rows = diffLines(userText, expectedText)
  if (rows.every((r) => r.same)) return null
  return (
    <div className="rounded-xl border bg-surface px-3 py-2 text-xs">
      <p className="mb-1 font-semibold text-sub">줄 단위 차이 비교</p>
      <div className="space-y-1 font-mono text-[12px]">
        {rows
          .filter((r) => !r.same)
          .map((r) => (
            <div key={r.lineNumber} className="grid gap-1 rounded-lg bg-sunken/70 px-2 py-1 sm:grid-cols-2">
              <span className="text-bad break-all">- {r.userLine || '(비어 있음)'}</span>
              <span className="font-semibold text-ok break-all">+ {r.expectedLine || '(비어 있음)'}</span>
            </div>
          ))}
      </div>
    </div>
  )
}

/** 약술형은 채점기가 뜻까지 판단하지 못하므로, 키워드 충족 여부와 모범 답안을 나란히 보여 준다. */
function EssayCompare({ question, userAnswer }: { question: Question; userAnswer: string }) {
  const rubric = evaluateRubric(userAnswer, question)
  const matched = rubric.filter((r) => r.matched).length
  const heading = 'text-xs font-semibold text-sub'
  return (
    <div className="space-y-2">
      <section className="rounded-xl bg-sunken px-3 py-2">
        <h3 className={heading}>내 답</h3>
        <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap">
          {userAnswer.trim() === '' ? <span className="text-sub">미응답</span> : userAnswer}
        </p>
      </section>
      <div className="grid gap-2 sm:grid-cols-2">
        <section className="min-w-0 rounded-xl border px-3 py-2">
          <h3 className={heading}>
            필수 키워드 {matched} / {rubric.length}
          </h3>
          <ul className="mt-1.5 space-y-1.5">
            {rubric.map((r) => (
              <li key={r.label} className="flex items-start gap-2 text-sm">
                <Badge tone={r.matched ? 'ok' : 'bad'}>
                  {r.matched ? (
                    <Check size={12} strokeWidth={3} aria-hidden />
                  ) : (
                    <X size={12} strokeWidth={3} aria-hidden />
                  )}
                  {r.matched ? '포함' : '누락'}
                </Badge>
                <span className="min-w-0">{r.label}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0 rounded-xl border px-3 py-2">
          <h3 className={heading}>모범 답안</h3>
          <p className="mt-1 text-sm leading-relaxed">{question.answers[0]}</p>
        </section>
      </div>
      <p className="text-xs text-muted">
        키워드가 들어 있는지만 확인합니다. 뜻이 맞는지는 모범 답안과 비교해 판단하세요.
      </p>
    </div>
  )
}

export function Explanation({
  question,
  flashcards,
  wrong,
  onMarkChange,
}: {
  question: Question
  flashcards: readonly Flashcard[]
  /** 틀린 문제면 관련 암기 카드를 펼쳐 둔다. */
  wrong: boolean
  onMarkChange: (mark: LineMark | undefined) => void
}) {
  return (
    <>
      <section>
        <h3 className="mb-1 text-[15px] font-bold">해설</h3>
        <p className="text-[15px] leading-relaxed whitespace-pre-line text-sub">
          <InlineText text={question.explanation} />
        </p>
      </section>
      <TraceStepper question={question} onMarkChange={onMarkChange} />
      {question.docsRef && <DocsCard docs={question.docsRef} />}
      {question.localLab && <LocalLab script={question.localLab} />}
      <RelatedCards question={question} flashcards={flashcards} wrong={wrong} />
    </>
  )
}

/** 모의고사 결과에서 펼쳐 보는 문항 해설. */
export function QuestionReview({
  question,
  flashcards,
  wrong,
}: {
  question: Question
  flashcards: readonly Flashcard[]
  wrong: boolean
}) {
  const [mark, setMark] = useState<LineMark>()
  return (
    <QuestionSplit question={question} mark={mark}>
      <Explanation question={question} flashcards={flashcards} wrong={wrong} onMarkChange={setMark} />
    </QuestionSplit>
  )
}
