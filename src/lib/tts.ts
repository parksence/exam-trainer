import type { Flashcard } from '../types/exam.ts'

export const TTS_RATES = [0.9, 1, 1.2] as const
export const WAIT_SECONDS = 3
const NEXT_CARD_MS = 1500

export type TtsPhase =
  | { name: 'question' }
  /** 정답을 떠올릴 시간 */
  | { name: 'wait'; seconds: number }
  | { name: 'answer' }
  | { name: 'next' }

/** 기호를 소리 내어 읽기 좋은 말로 바꾼다. */
export const speakable = (text: string): string =>
  text
    .replace(/\s*(?:→|->)\s*/g, ', 다음, ')
    .replace(/\s*[·•]\s*/g, ', ')
    .replace(/[`"“”«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export const answerSpeech = (card: Pick<Flashcard, 'back' | 'mnemonic'>): string =>
  speakable(card.mnemonic ? `${card.back} 암기 요령. ${card.mnemonic}` : card.back)

/** 음성 엔진이 끝났다고 알리지 않아도 멈춰 있지 않도록 넉넉하게 잡은 최대 시간 */
export const speechLimitMs = (text: string, rate: number): number => 6000 + (text.length * 400) / rate

export interface TtsOptions {
  card: Pick<Flashcard, 'front' | 'back' | 'mnemonic'>
  synth: Pick<SpeechSynthesis, 'speak' | 'cancel'>
  createUtterance: (text: string) => SpeechSynthesisUtterance
  /** 읽기 시작할 때마다 물어보므로 도중에 바꾼 속도가 다음 문장부터 적용된다 */
  getRate: () => number
  onPhase: (phase: TtsPhase) => void
  onFlip: () => void
  onDone: () => void
  onError: () => void
}

/**
 * 카드 한 장을 질문 → 3초 대기 → 정답 → 1.5초 쉼 순서로 읽는다.
 * 돌려주는 함수를 부르면 소리와 예약한 동작을 모두 즉시 멈춘다.
 */
export function playCard(options: TtsOptions): () => void {
  const { card, synth, createUtterance, getRate, onPhase, onFlip, onDone, onError } = options
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  // 재생 중에 정리되면 끝 이벤트가 오지 않는 브라우저가 있어 참조를 붙잡아 둔다.
  let current: SpeechSynthesisUtterance | undefined

  const later = (ms: number, next: () => void) => {
    clearTimeout(timer)
    timer = setTimeout(next, ms)
  }
  const stop = () => {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    current = undefined
    synth.cancel()
  }
  const speak = (text: string, next: () => void) => {
    const utterance = createUtterance(text)
    current = utterance
    utterance.lang = 'ko-KR'
    utterance.rate = getRate()
    const finish = () => {
      if (stopped || current !== utterance) return
      current = undefined
      next()
    }
    utterance.onend = finish
    utterance.onerror = () => {
      if (stopped || current !== utterance) return
      stop()
      onError()
    }
    later(speechLimitMs(text, utterance.rate), () => {
      synth.cancel()
      finish()
    })
    synth.speak(utterance)
  }
  const countdown = (seconds: number) => {
    if (seconds === 0) {
      onFlip()
      onPhase({ name: 'answer' })
      speak(answerSpeech(card), () => {
        onPhase({ name: 'next' })
        later(NEXT_CARD_MS, onDone)
      })
      return
    }
    onPhase({ name: 'wait', seconds })
    later(1000, () => countdown(seconds - 1))
  }

  // 다른 곳에서 남은 소리가 이어지지 않게 비우고 시작한다.
  synth.cancel()
  onPhase({ name: 'question' })
  speak(speakable(card.front), () => countdown(WAIT_SECONDS))
  return stop
}
