import { useCallback, useEffect, useRef, useState } from 'react'
import { playCard, type TtsPhase } from '../lib/tts.ts'
import type { Flashcard } from '../types/exam.ts'

const supported =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/** 암기 카드를 차례로 읽는다. 카드가 바뀌면 새 카드를 처음부터 읽고, 카드가 없으면 스스로 멈춘다. */
export function useTtsCards({
  card,
  onFlip,
  onNext,
}: {
  card: Flashcard | undefined
  onFlip: () => void
  onNext: () => void
}) {
  const [playing, setPlaying] = useState(false)
  const [phase, setPhase] = useState<TtsPhase | null>(null)
  const [rate, setRate] = useState(1)
  const [failed, setFailed] = useState(false)
  const latest = useRef({ rate, onFlip, onNext })
  useEffect(() => {
    latest.current = { rate, onFlip, onNext }
  })

  const stop = useCallback(() => {
    setPlaying(false)
    setPhase(null)
  }, [])
  const start = useCallback(() => {
    setFailed(false)
    setPlaying(true)
  }, [])

  // 덱의 끝에 닿으면 멈춘다.
  if (playing && !card) {
    setPlaying(false)
    setPhase(null)
  }

  useEffect(() => {
    if (!supported || !playing || !card) return
    return playCard({
      card,
      synth: window.speechSynthesis,
      createUtterance: (text) => new SpeechSynthesisUtterance(text),
      getRate: () => latest.current.rate,
      onPhase: setPhase,
      onFlip: () => latest.current.onFlip(),
      onDone: () => latest.current.onNext(),
      onError: () => {
        stop()
        setFailed(true)
      },
    })
  }, [playing, card, stop])

  useEffect(() => {
    if (!playing) return
    // 새로고침하거나 창을 닫아도 계속 읽는 브라우저가 있다.
    const silence = () => window.speechSynthesis.cancel()
    window.addEventListener('pagehide', silence)
    // 듣는 동안 화면이 꺼지면 음성도 끊기므로 화면을 켜 둔다. 거절해도 그대로 읽는다.
    let lock: WakeLockSentinel | undefined
    let released = false
    navigator.wakeLock?.request('screen').then(
      (l) => {
        if (released) void l.release()
        else lock = l
      },
      () => {},
    )
    return () => {
      window.removeEventListener('pagehide', silence)
      released = true
      void lock?.release().catch(() => {})
    }
  }, [playing])

  return { supported, playing, phase, rate, failed, setRate, start, stop }
}
