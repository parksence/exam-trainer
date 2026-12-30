import type { CardStatus, FlashcardMap, FlashcardProgress } from '../types/exam.ts'
import { MAX_BOX, nextReviewTime } from './srs.ts'

export const CARD_STATUSES: readonly CardStatus[] = ['unknown', 'unsure', 'known']

/** 몰라요는 0번 박스(10분), 애매해요는 1번 박스(1일), 알아요는 한 박스 위로 보낸다. */
export function rateFlashcard(
  previous: FlashcardProgress | undefined,
  status: CardStatus,
  now: Date = new Date(),
  examDate?: string,
): FlashcardProgress {
  const box =
    status === 'unknown' ? 0 : status === 'unsure' ? 1 : Math.min((previous?.box ?? 0) + 1, MAX_BOX)
  return {
    status,
    box,
    nextReviewAt: nextReviewTime(box, now, examDate),
    updatedAt: now.toISOString(),
  }
}

/** 평가한 적이 있고 복습할 때가 된 카드인지. 처음 보는 카드는 복습 대상이 아니다. */
export const isCardDue = (p: FlashcardProgress | undefined, now: Date = new Date()): boolean =>
  p !== undefined && Date.parse(p.nextReviewAt) <= now.getTime()

/**
 * 상태만 저장하던 예전 형식을 옮긴다. 언제 평가했는지 알 수 없으므로 변경 시각은 가장 오래된 값으로 두어,
 * 병합할 때 실제 평가 기록을 덮지 않게 한다.
 */
export function migrateLegacyCards(raw: string | null, now: Date = new Date()): FlashcardMap {
  let data: unknown
  try {
    data = JSON.parse(raw ?? 'null')
  } catch {
    return {}
  }
  if (typeof data !== 'object' || data === null) return {}
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, status]) => CARD_STATUSES.includes(status as CardStatus))
      .map(([id, status]) => [
        id,
        {
          ...rateFlashcard(undefined, status as CardStatus, now),
          updatedAt: new Date(0).toISOString(),
        },
      ]),
  )
}
