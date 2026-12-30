import { Check, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { checkStep, revealsOutput, varSteps } from '../lib/trace.ts'
import type { Question } from '../types/exam.ts'
import { CodeBlock, type LineMark } from './CodeBlock.tsx'
import { Badge, Button, CONTROL_SIZE, cx, FIELD_CLASS } from './ui.tsx'

type StepResult = 'first-try' | 'retried' | 'revealed'

const RESULT_BADGE: Record<StepResult, { tone: 'ok' | 'warn' | 'bad'; label: string }> = {
  'first-try': { tone: 'ok', label: '한 번에 맞힘' },
  retried: { tone: 'warn', label: '다시 풀어 맞힘' },
  revealed: { tone: 'bad', label: '정답 확인' },
}

/** 강조된 줄을 실행한 직후의 변수 값을 단계마다 직접 써 넣는 연습. 학습 기록에는 남기지 않는다. */
export function TracePractice({
  question,
  beforeSubmit = false,
  onMarkChange,
}: {
  question: Question
  /** 답안을 내기 전이면 풀이 설명과 최종 출력을 짐작할 수 있는 값을 보여 주지 않는다. */
  beforeSubmit?: boolean
  onMarkChange: (mark: LineMark | undefined) => void
}) {
  const steps = varSteps(question)
  const [results, setResults] = useState<StepResult[]>([])
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [wrong, setWrong] = useState<string[]>([])
  const [empty, setEmpty] = useState(false)
  const [failed, setFailed] = useState(false)
  const firstInput = useRef<HTMLInputElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const started = useRef(false)

  const index = results.length
  const step = steps[index]
  const firstWrong = results.findIndex((r) => r !== 'first-try')
  // 다 풀고 나면 가장 먼저 틀린 줄로 돌아가 보여 준다.
  const marked = step ?? steps[firstWrong]
  const line = marked?.line
  const isWrong = step ? wrong.length > 0 : firstWrong >= 0

  useEffect(() => {
    onMarkChange(line === undefined ? undefined : { line, wrong: isWrong })
  }, [line, isWrong, onMarkChange])
  useEffect(() => () => onMarkChange(undefined), [onMarkChange])

  // 연습을 막 열었을 때는 초점을 옮기지 않아 휴대폰 자판이 갑자기 뜨지 않게 한다.
  useEffect(() => {
    if (!started.current) return
    if (step) firstInput.current?.focus()
    else doneRef.current?.focus()
  }, [index])

  const advance = (result: StepResult) => {
    started.current = true
    setResults([...results, result])
    setInputs({})
    setWrong([])
    setEmpty(false)
    setFailed(false)
  }
  const check = () => {
    if (!step) return
    const found = checkStep(step, inputs)
    if (found.ok) {
      advance(failed ? 'retried' : 'first-try')
      return
    }
    setWrong(found.wrong)
    setEmpty(found.empty.length > 0)
    if (found.wrong.length > 0) setFailed(true)
  }
  const restart = () => {
    started.current = true
    setResults([])
    setInputs({})
    setWrong([])
    setEmpty(false)
    setFailed(false)
  }

  const canReveal = step && !(beforeSubmit && revealsOutput(step, question))
  const where = (i: number) =>
    `${i + 1}단계${steps[i]!.line === undefined ? '' : ` (${steps[i]!.line}번째 줄)`}`

  return (
    <div className="min-w-0 space-y-2">
      {question.code && (
        <CodeBlock
          code={question.code.content}
          language={question.code.language}
          mark={line === undefined ? undefined : { line, wrong: isWrong }}
          className="max-h-64 lg:hidden [&>pre]:max-h-50"
        />
      )}

      {results.length > 0 && (
        <ol aria-label="지나온 단계" className="space-y-1">
          {steps.slice(0, index).map((s, i) => {
            const badge = RESULT_BADGE[results[i]!]
            return (
              <li
                key={i}
                className={cx(
                  'flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl px-2.5 py-1.5 text-sm',
                  i === firstWrong ? 'bg-bad-soft' : 'bg-sunken',
                )}
              >
                <Check size={15} strokeWidth={3} aria-hidden className="shrink-0 text-ok" />
                <span className="text-xs text-muted tabular-nums">{where(i)}</span>
                <span className="min-w-0 font-mono text-[13px]">
                  {Object.entries(s.vars)
                    .map(([name, value]) => `${name} = ${value}`)
                    .join(', ')}
                </span>
                <span className="ml-auto flex gap-1">
                  {i === firstWrong && <Badge tone="bad">처음 틀린 단계</Badge>}
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </span>
              </li>
            )
          })}
        </ol>
      )}

      {step ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            check()
          }}
          className={cx(
            'rounded-xl border p-3',
            wrong.length > 0 ? 'border-bad-fill/40 bg-bad-soft/60' : 'border-accent-fill/35 bg-accent-soft/60',
          )}
        >
          <p className="text-[15px] font-bold">
            {step.title}
            {step.line !== undefined && (
              <span className={cx('ml-1.5 text-sm font-medium', wrong.length > 0 ? 'text-bad' : 'text-accent')}>
                {step.line}번째 줄
              </span>
            )}
            <span className="ml-1.5 text-sm font-medium text-muted tabular-nums">
              {index + 1} / {steps.length}
            </span>
          </p>
          <p className="mt-0.5 text-[13px] text-sub">이 줄을 실행한 직후의 값을 쓰세요.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {Object.keys(step.vars).map((name, i) => {
              const bad = wrong.includes(name)
              return (
                <label key={`${index}:${name}`} className="flex min-w-0 items-center gap-2 text-sm">
                  <span className="shrink-0 font-mono font-semibold">{name} =</span>
                  <input
                    ref={i === 0 ? firstInput : undefined}
                    value={inputs[name] ?? ''}
                    aria-label={`${name}의 값`}
                    aria-invalid={bad}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => {
                      setInputs({ ...inputs, [name]: e.target.value })
                      setWrong(wrong.filter((n) => n !== name))
                      setEmpty(false)
                    }}
                    className={cx(FIELD_CLASS, CONTROL_SIZE, 'font-mono', bad && 'border-bad-fill!')}
                  />
                  {bad && <X size={18} aria-hidden className="shrink-0 text-bad" />}
                </label>
              )
            })}
          </div>
          <div role="alert" className="text-sm text-bad">
            {wrong.length > 0 ? (
              <p className="mt-2 font-semibold">
                {firstWrong < 0 && '처음 틀린 곳은 '}
                {where(index)}
                {firstWrong < 0 ? '입니다. ' : '에서 틀렸습니다. '}
                {wrong.join(', ')}의 값을 다시 계산해 보세요.
              </p>
            ) : (
              empty && <p className="mt-2">빈칸을 모두 채우세요.</p>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary">
              확인
            </Button>
            {failed && canReveal && (
              <Button onClick={() => advance('revealed')}>정답 값 보고 다음 단계로</Button>
            )}
          </div>
          {failed && !canReveal && (
            <p className="mt-2 text-xs text-sub">
              최종 출력이 드러나는 값이라 답안을 제출한 뒤에 확인할 수 있습니다.
            </p>
          )}
        </form>
      ) : (
        <div
          ref={doneRef}
          tabIndex={-1}
          role="status"
          className={cx(
            'flex flex-wrap items-center gap-2 rounded-xl px-3 py-2.5 text-sm outline-none',
            firstWrong < 0 ? 'bg-ok-soft' : 'bg-warn-soft',
          )}
        >
          <p className="min-w-0 flex-1 font-semibold">
            {firstWrong < 0
              ? '모든 단계를 한 번에 맞혔습니다.'
              : `추적을 마쳤습니다. 처음 틀린 곳은 ${where(firstWrong)}입니다.`}
            {beforeSubmit && ' 이제 출력 결과를 답안에 써 보세요.'}
          </p>
          <Button onClick={restart}>
            <RotateCcw size={16} aria-hidden />
            처음부터
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {index > 0 && step ? `${index}단계 정답. 다음은 ${where(index)}입니다.` : ''}
      </p>
    </div>
  )
}
