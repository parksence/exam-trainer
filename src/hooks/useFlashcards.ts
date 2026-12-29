import { useCallback, useState } from 'react'

const FLASHCARD_KEY = 'exam-trainer:flashcards'

export type CardStatus = 'unknown' | 'unsure' | 'known'
type StatusMap = Record<string, CardStatus>

function load(): StatusMap {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(FLASHCARD_KEY) ?? '{}')
    if (typeof data !== 'object' || data === null) return {}
    return Object.fromEntries(
      Object.entries(data).filter(([, v]) => v === 'unknown' || v === 'unsure' || v === 'known'),
    ) as StatusMap
  } catch {
    return {}
  }
}

export function useFlashcards() {
  const [status, setStatus] = useState<StatusMap>(load)
  const [saveFailed, setSaveFailed] = useState(false)

  const save = useCallback((next: StatusMap) => {
    setStatus(next)
    try {
      localStorage.setItem(FLASHCARD_KEY, JSON.stringify(next))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [])

  return {
    status,
    saveFailed,
    rate: (id: string, value: CardStatus) => save({ ...status, [id]: value }),
    reset: () => save({}),
  }
}

export type FlashcardStore = ReturnType<typeof useFlashcards>
