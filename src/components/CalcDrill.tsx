import { Check, ChevronRight, Flame, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { checkDrill, DRILL_KINDS, type DrillKind, type DrillProblem, generateDrill } from '../lib/drill.ts'
import { PromptRenderer } from './PromptRenderer.tsx'
import { StepReader } from './TraceStepper.tsx'
import { Badge, Button, CONTROL_SIZE, cx, FIELD_CLASS, Panel, Select } from './ui.tsx'

type Outcome = 'correct' | 'wrong' | 'revealed'

const ignoreMark = () => {}

/** 숫자가 매번 바뀌는 계산 문제를 끝없이 푼다. 학습 기록에는 남기지 않는다. */
export function CalcDrill() {
  const [kind, setKind] = useState<DrillKind | 'all'>('all')
  const [problem, setProblem] = useState<DrillProblem>(() => generateDrill('all'))
  const [count, setCount] = useState(1)
  const [input, setInput] = useState('')
  const [outcome, setOutcome] = useState<Outcome>()
  const [showSteps, setShowSteps] = useState(false)
  const [emptyWarning, setEmptyWarning] = useState(false)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  // 채점하면 다음 문제 버튼으로 초점을 옮겨 Enter만으로 이어 풀 수 있게 한다.
  useEffect(() => {
    if (outcome) nextRef.current?.focus({ preventScroll: true })
  }, [outcome])

  const open = (next: DrillKind | 'all') => {
    setProblem(generateDrill(next))
    setCount(count + 1)
    setInput('')
    setOutcome(undefined)
    setShowSteps(false)
    setEmptyWarning(false)
  }
  const submit = () => {
    if (outcome) return
    if (input.trim() === '') {
      setEmptyWarning(true)
      return
    }
    const correct = checkDrill(input, problem)
    const next = correct ? streak + 1 : 0
    setOutcome(correct ? 'correct' : 'wrong')
    setStreak(next)
    setBest(Math.max(best, next))
  }
  /** 풀기 전에 풀이를 보면 맞힌 것으로 세지 않는다. */
  const reveal = () => {
    setShowSteps(true)
    if (!outcome) {
      setOutcome('revealed')
      setStreak(0)
    }
  }

  const label = DRILL_KINDS.find((k) => k.value === problem.kind)!.label
  const good = outcome === 'correct'
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2">
        <Select
          label="드릴 유형"
          className="min-w-0 flex-1"
          value={kind}
          onChange={(e) => {
            const next = e.target.value as DrillKind | 'all'
            setKind(next)
            open(next)
          }}
        >
          <option value="all">전체 유형</option>
          {DRILL_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </Select>
        <p className="flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums">
          <Flame size={16} aria-hidden className={streak > 0 ? 'text-warn' : 'text-muted'} />
          연속 정답 {streak}
          <span className="font-medium text-muted">· 최고 {best}</span>
        </p>
      </div>

      <Panel className="space-y-3">
        <div>
          <Badge tone="accent">{label}</Badge>
          <h2 className="mt-1 text-lg leading-snug font-bold">{problem.title}</h2>
        </div>
        <PromptRenderer text={problem.prompt} />
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="space-y-2"
        >
          <input
            ref={inputRef}
            type="text"
            aria-label="계산 답안"
            aria-invalid={emptyWarning}
            placeholder={problem.placeholder}
            readOnly={outcome !== undefined}
            enterKeyHint="done"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setEmptyWarning(false)
            }}
            className={cx(FIELD_CLASS, CONTROL_SIZE, 'font-mono')}
          />
          {emptyWarning && (
            <p role="alert" className="text-sm text-bad">
              답을 입력하세요.
            </p>
          )}
          <div role="status">
            {outcome && (
              <div
                className={cx(
                  'rounded-xl px-3 py-2.5 text-sm',
                  good ? 'bg-ok-soft' : outcome === 'wrong' ? 'bg-bad-soft' : 'bg-sunken',
                )}
              >
                <p
                  className={cx(
                    'flex items-center gap-1.5 text-[15px] font-bold',
                    good ? 'text-ok' : outcome === 'wrong' ? 'text-bad' : 'text-sub',
                  )}
                >
                  {good && <Check size={16} strokeWidth={3} aria-hidden />}
                  {outcome === 'wrong' && <X size={16} strokeWidth={3} aria-hidden />}
                  {good ? '정답' : outcome === 'wrong' ? '오답' : '풀이 확인'}
                </p>
                <p className="mt-0.5">
                  정답 <span className="font-mono font-semibold break-words">{problem.answer}</span>
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {outcome === undefined && (
              <Button type="submit" variant="primary" className="flex-1 sm:flex-none sm:px-6">
                채점
              </Button>
            )}
            {!showSteps && <Button onClick={reveal}>단계별 풀이 보기</Button>}
            <Button
              ref={nextRef}
              variant={outcome ? 'primary' : 'secondary'}
              onClick={() => {
                open(kind)
                inputRef.current?.focus()
              }}
            >
              다음 랜덤 문제
              <ChevronRight size={16} aria-hidden />
            </Button>
          </div>
        </form>
        {showSteps && <StepReader key={count} steps={problem.traceSteps} onMarkChange={ignoreMark} />}
      </Panel>
      <p className="px-1 text-xs text-muted">
        문제와 정답은 이 기기에서 바로 만듭니다. 학습 기록과 예상 점수에는 반영하지 않습니다.
      </p>
    </div>
  )
}
