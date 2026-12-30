import { type KeyboardEvent, lazy, type ReactNode, type Ref, Suspense, useState } from 'react'
import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/questions/index.ts'
import { TYPE_LABELS } from '../lib/format.ts'
import type { Question } from '../types/exam.ts'
import { CodeBlock } from './CodeBlock.tsx'
import { InlineText, PromptRenderer } from './PromptRenderer.tsx'
import { TraceStepper } from './TraceStepper.tsx'
import { Badge, CONTROL_SIZE, cx, FIELD_CLASS } from './ui.tsx'

// 카드 본문이 첫 화면 번들에 들어가지 않도록 해설을 볼 때 불러온다.
const RelatedCards = lazy(() => import('./RelatedCards.tsx'))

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
  activeLine,
  children,
}: {
  question: Question
  activeLine?: number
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
            activeLine={activeLine}
          />
        )}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  )
}

export const isMultilineAnswer = (q: Question) =>
  q.matchMode === 'exact-multiline' || q.answers[0]!.includes('\n')

export function AnswerInput({
  question,
  value,
  onChange,
  onSubmit,
  inputRef,
}: {
  question: Question
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  inputRef?: Ref<HTMLInputElement & HTMLTextAreaElement>
}) {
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
        placeholder="출력 결과를 줄바꿈까지 그대로 입력"
        onChange={(e) => onChange(e.target.value)}
        className={cx(FIELD_CLASS, 'block resize-y py-2 font-mono')}
      />
      <p className="mt-1 hidden text-xs text-muted md:block">Ctrl 또는 Cmd + Enter로 제출</p>
    </div>
  ) : (
    <input
      {...shared}
      type="text"
      enterKeyHint="done"
      placeholder={question.matchMode === 'keyword-all' ? '여러 개면 쉼표로 구분' : '답을 입력'}
      onChange={(e) => onChange(e.target.value)}
      className={cx(FIELD_CLASS, CONTROL_SIZE)}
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
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      <div className={cx(box, correct ? 'bg-ok-soft' : 'bg-bad-soft')}>
        <dt className={cx('text-xs font-semibold', correct ? 'text-ok' : 'text-bad')}>내 답</dt>
        <dd className="mt-0.5 font-mono text-sm whitespace-pre-wrap">
          {userAnswer.trim() === '' ? <span className="text-sub">미응답</span> : userAnswer}
        </dd>
      </div>
      <div className={cx(box, 'bg-sunken')}>
        <dt className="text-xs font-semibold text-sub">정답</dt>
        <dd className="mt-0.5 font-mono text-sm font-semibold whitespace-pre-wrap">
          {question.answers[0]}
        </dd>
      </div>
    </dl>
  )
}

export function Explanation({
  question,
  wrong,
  onActiveLineChange,
}: {
  question: Question
  /** 틀린 문제면 관련 암기 카드를 펼쳐 둔다. */
  wrong: boolean
  onActiveLineChange: (line: number | undefined) => void
}) {
  return (
    <>
      <section>
        <h3 className="mb-1 text-[15px] font-bold">해설</h3>
        <p className="text-[15px] leading-relaxed whitespace-pre-line text-sub">
          <InlineText text={question.explanation} />
        </p>
      </section>
      {question.traceSteps && question.traceSteps.length > 0 && (
        <TraceStepper
          steps={question.traceSteps}
          code={question.code}
          onActiveLineChange={onActiveLineChange}
        />
      )}
      <Suspense fallback={null}>
        <RelatedCards question={question} wrong={wrong} />
      </Suspense>
    </>
  )
}

/** 모의고사 결과에서 펼쳐 보는 문항 해설. */
export function QuestionReview({ question, wrong }: { question: Question; wrong: boolean }) {
  const [activeLine, setActiveLine] = useState<number>()
  return (
    <QuestionSplit question={question} activeLine={activeLine}>
      <Explanation question={question} wrong={wrong} onActiveLineChange={setActiveLine} />
    </QuestionSplit>
  )
}
