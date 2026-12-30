import { ChevronDown, Layers } from 'lucide-react'
import { findRelatedFlashcards } from '../lib/tags.ts'
import type { Flashcard, Question } from '../types/exam.ts'

/** 해설 아래에 같은 주제의 암기 카드를 보여 준다. 틀린 문제에서는 펼친 채로 시작한다. */
export default function RelatedCards({
  question,
  flashcards,
  wrong,
}: {
  question: Question
  flashcards: readonly Flashcard[]
  wrong: boolean
}) {
  const cards = findRelatedFlashcards(question, flashcards)
  if (cards.length === 0) return null
  return (
    <details open={wrong} className="group rounded-xl border bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold md:min-h-9 [&::-webkit-details-marker]:hidden">
        <Layers size={16} aria-hidden className="text-accent" />
        관련 암기 카드 {cards.length}장
        <ChevronDown
          size={16}
          aria-hidden
          className="ml-auto text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <ul className="divide-y border-t">
        {cards.map((card) => (
          <li key={card.id} className="px-3 py-2.5 text-sm leading-relaxed">
            <p className="font-semibold">{card.front}</p>
            <p className="mt-0.5 text-sub">{card.back}</p>
            {card.mnemonic && (
              <p className="mt-1 text-[13px]">
                <span className="mr-1.5 font-semibold text-warn">암기 요령</span>
                {card.mnemonic}
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
