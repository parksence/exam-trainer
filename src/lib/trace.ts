import type { Question, TraceStep } from '../types/exam.ts'

export type VarStep = TraceStep & { vars: Record<string, string> }

/** 변수 값을 물어볼 수 있는 단계만 순서대로 고른다. */
export const varSteps = (question: Pick<Question, 'traceSteps'>): VarStep[] =>
  (question.traceSteps ?? []).filter((s): s is VarStep => Object.keys(s.vars ?? {}).length > 0)

const compact = (text: string) => text.normalize('NFKC').replace(/[\s'"]/g, '')

/**
 * 값이 같으면 맞은 것으로 본다. 띄어쓰기와 따옴표, 목록을 감싼 괄호의 모양은 따지지 않는다.
 * 괄호뿐인 값(빈 목록이나 괄호 문자열)은 그 자체가 답이므로 그대로 비교한다.
 */
export function matchesValue(input: string, expected: string): boolean {
  const [a, b] = [compact(input), compact(expected)]
  if (a === b) return a !== ''
  const strip = (s: string) => s.replace(/[[\]{}()]/g, '')
  return strip(b) !== '' && strip(a) === strip(b)
}

export interface StepCheck {
  ok: boolean
  /** 비어 있는 변수 */
  empty: string[]
  /** 값이 틀린 변수 */
  wrong: string[]
}

export function checkStep(step: VarStep, inputs: Record<string, string>): StepCheck {
  const names = Object.keys(step.vars)
  const empty = names.filter((name) => (inputs[name] ?? '').trim() === '')
  const wrong = names.filter(
    (name) => !empty.includes(name) && !matchesValue(inputs[name]!, step.vars[name]!),
  )
  return { ok: empty.length === 0 && wrong.length === 0, empty, wrong }
}

const tokens = (text: string) => text.split(/[\s,:'"[\]{}()]+/).filter(Boolean)

/** 이 단계의 값에 최종 출력이 드러나는지 여부. 답안을 제출하기 전에는 정답 값을 보여 주지 않는 데 쓴다. */
export function revealsOutput(step: VarStep, question: Pick<Question, 'answers' | 'traceSteps'>): boolean {
  if (varSteps(question).at(-1) === step) return true
  const output = new Set(tokens(question.answers[0]!))
  return Object.values(step.vars).some((value) => tokens(value).every((t) => output.has(t)))
}
