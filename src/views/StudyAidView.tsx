import { Search, Shuffle, TriangleAlert } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import {
  Badge,
  Button,
  CONTROL_SIZE,
  cx,
  DataTable,
  EmptyState,
  FIELD_CLASS,
  Panel,
  ProgressBar,
  Segmented,
  Select,
} from '../components/ui.tsx'
import { CHEATSHEETS } from '../data/cheatsheets.ts'
import { FLASHCARDS } from '../data/flashcards.ts'
import { CATEGORIES, CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/questions/index.ts'
import type { CardStatus, FlashcardStore } from '../hooks/useFlashcards.ts'
import { searchCheatsheets } from '../lib/cheatsearch.ts'
import { shuffle } from '../lib/srs.ts'
import type { CategoryId, Flashcard } from '../types/exam.ts'

type CategoryFilter = CategoryId | 'all'

function CategorySelect({
  value,
  onChange,
}: {
  value: CategoryFilter
  onChange: (value: CategoryFilter) => void
}) {
  return (
    <Select
      label="영역"
      value={value}
      onChange={(e) => onChange(e.target.value as CategoryFilter)}
      className="md:w-auto"
    >
      <option value="all">모든 영역</option>
      {CATEGORIES.map((c) => (
        <option key={c.id} value={c.id}>
          {c.label}
        </option>
      ))}
    </Select>
  )
}

export function StudyAidView({ cards }: { cards: FlashcardStore }) {
  const [tab, setTab] = useState<'cards' | 'sheets'>('cards')
  return (
    <div className="space-y-3">
      <h1 className="sr-only">암기·요약</h1>
      <Segmented
        label="학습 자료"
        className="md:max-w-sm"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'cards', label: `암기 카드 (${FLASHCARDS.length})` },
          { value: 'sheets', label: `직전 치트시트 (${CHEATSHEETS.length})` },
        ]}
      />
      {tab === 'cards' ? <FlashcardDeck store={cards} /> : <CheatsheetList />}
    </div>
  )
}

// ---------- 암기 카드 ----------

type StatusFilter = 'all' | 'review' | 'known'

const STATUS_BADGE: Record<CardStatus, { tone: 'ok' | 'warn' | 'bad'; label: string }> = {
  known: { tone: 'ok', label: '알아요' },
  unsure: { tone: 'warn', label: '애매해요' },
  unknown: { tone: 'bad', label: '몰라요' },
}

function FlashcardDeck({ store }: { store: FlashcardStore }) {
  const select = (category: CategoryFilter, filter: StatusFilter): Flashcard[] =>
    FLASHCARDS.filter((c) => {
      const s = store.status[c.id]
      return (
        (category === 'all' || c.category === category) &&
        (filter === 'all' || (filter === 'known' ? s === 'known' : s === 'unknown' || s === 'unsure'))
      )
    })

  const [category, setCategory] = useState<CategoryFilter>('all')
  const [filter, setFilter] = useState<StatusFilter>('all')
  // 평가한 카드가 바로 빠지지 않도록 필터를 바꿀 때만 묶음을 새로 만든다.
  const [deck, setDeck] = useState(() => select('all', 'all'))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const cardRef = useRef<HTMLButtonElement>(null)

  const open = (next: Flashcard[]) => {
    setDeck(next)
    setIndex(0)
    setFlipped(false)
  }
  const go = (next: number) => {
    setIndex(next)
    setFlipped(false)
  }

  // 초점이 다른 조작 요소에 없을 때도 Space로 뒤집는다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.target !== document.body || index >= deck.length) return
      e.preventDefault()
      setFlipped((f) => !f)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, deck.length])

  const card = deck[index]
  const status = card && store.status[card.id]
  const scope = FLASHCARDS.filter((c) => category === 'all' || c.category === category)
  const known = scope.filter((c) => store.status[c.id] === 'known').length

  const rate = (value: CardStatus) => {
    if (!card) return
    store.rate(card.id, value)
    go(index + 1)
    cardRef.current?.focus()
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:flex">
        <CategorySelect
          value={category}
          onChange={(c) => {
            setCategory(c)
            open(select(c, filter))
          }}
        />
        <Select
          label="숙지 상태"
          className="md:w-auto"
          value={filter}
          onChange={(e) => {
            const next = e.target.value as StatusFilter
            setFilter(next)
            open(select(category, next))
          }}
        >
          <option value="all">전체</option>
          <option value="review">모름·애매</option>
          <option value="known">암기 완료</option>
        </Select>
        <Button
          className="col-span-2"
          disabled={deck.length < 2}
          onClick={() => open(shuffle(select(category, filter)))}
        >
          <Shuffle size={16} aria-hidden />
          카드 섞기
        </Button>
      </div>

      <div className="mx-auto max-w-2xl space-y-3">
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted tabular-nums">
            <span>
              암기 완료 {known} / {scope.length}
            </span>
            {card && (
              <span>
                {index + 1} / {deck.length}번째 카드
              </span>
            )}
          </div>
          <ProgressBar value={(known / scope.length) * 100} label="암기 완료 비율" tone="ok" />
        </div>

        {card ? (
          <>
            <button
              ref={cardRef}
              type="button"
              onClick={() => setFlipped(!flipped)}
              className="flex min-h-56 w-full flex-col rounded-lg border bg-surface p-4 text-left hover:border-accent"
            >
              <span className="flex w-full flex-wrap items-center gap-1">
                <Badge tone="accent">
                  {CATEGORY_BY_ID[card.category].label} · {SUBCATEGORY_LABELS[card.subcategory]}
                </Badge>
                {status && <Badge tone={STATUS_BADGE[status].tone}>{STATUS_BADGE[status].label}</Badge>}
                <span className="ml-auto text-xs text-muted">{flipped ? '정답' : '질문'}</span>
              </span>
              <span className="my-auto block w-full py-4" aria-live="polite">
                {flipped ? (
                  <>
                    <span className="block text-sm text-muted">{card.front}</span>
                    <span className="mt-2 block leading-relaxed">{card.back}</span>
                    {card.mnemonic && (
                      <span className="mt-3 block rounded-md bg-warn-soft px-2.5 py-1.5 text-sm">
                        <span className="mr-1.5 font-semibold text-warn">암기 요령</span>
                        {card.mnemonic}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="block text-lg leading-relaxed font-semibold">{card.front}</span>
                )}
              </span>
              <span className="text-xs text-muted">
                {flipped ? '누르면 질문으로 돌아갑니다' : '누르거나 Space 키로 정답 보기'}
              </span>
            </button>
            {flipped ? (
              <div className="grid grid-cols-3 gap-2">
                <Button className="text-bad!" onClick={() => rate('unknown')}>
                  몰라요
                </Button>
                <Button className="text-warn!" onClick={() => rate('unsure')}>
                  애매해요
                </Button>
                <Button className="text-ok!" onClick={() => rate('known')}>
                  알아요
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={index === 0} onClick={() => go(index - 1)}>
                  이전 카드
                </Button>
                <Button onClick={() => go(index + 1)}>건너뛰기</Button>
              </div>
            )}
          </>
        ) : (
          <Panel>
            <EmptyState title={deck.length === 0 ? '조건에 맞는 카드가 없습니다' : '카드를 모두 봤습니다'}>
              {deck.length > 0 && (
                <Button variant="primary" onClick={() => open(select(category, filter))}>
                  처음부터 다시 보기
                </Button>
              )}
            </EmptyState>
          </Panel>
        )}
      </div>
    </div>
  )
}

// ---------- 치트시트 ----------

function CheatsheetList() {
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [query, setQuery] = useState('')
  const sheets = useMemo(
    () =>
      searchCheatsheets(
        CHEATSHEETS.filter((s) => category === 'all' || s.category === category),
        query,
      ),
    [category, query],
  )
  const mark = (text: string): ReactNode => {
    const needle = query.trim().toLowerCase()
    const at = needle ? text.toLowerCase().indexOf(needle) : -1
    if (at < 0) return text
    return (
      <>
        {text.slice(0, at)}
        <mark className="rounded-sm bg-warn-soft text-warn">{text.slice(at, at + needle.length)}</mark>
        {text.slice(at + needle.length)}
      </>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[auto_1fr] md:max-w-xl">
        <CategorySelect value={category} onChange={setCategory} />
        <div className="relative">
          <Search
            size={16}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="치트시트 검색"
            placeholder="키워드 검색 (예: LRU, 443)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={cx(FIELD_CLASS, CONTROL_SIZE, 'pl-8')}
          />
        </div>
      </div>
      {sheets.length === 0 ? (
        <Panel>
          <EmptyState title="검색 결과가 없습니다" />
        </Panel>
      ) : (
        <div className="gap-3 lg:columns-2">
          {sheets.map((sheet) => (
            <Panel key={sheet.id} className="mb-3 break-inside-avoid">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-semibold">{mark(sheet.title)}</h2>
                <Badge tone="accent">{CATEGORY_BY_ID[sheet.category].label}</Badge>
              </div>
              <p className="mt-0.5 text-sm text-muted">{sheet.summary}</p>
              {sheet.sections.map((section) => (
                <section key={section.heading} className="mt-3">
                  <h3 className="mb-1 text-sm font-semibold">{mark(section.heading)}</h3>
                  {section.items && (
                    <ul className="list-disc space-y-0.5 pl-5 text-sm leading-relaxed">
                      {section.items.map((item) => (
                        <li key={item}>{mark(item)}</li>
                      ))}
                    </ul>
                  )}
                  {section.table && (
                    <DataTable
                      headers={section.table.headers}
                      rows={section.table.rows}
                      renderCell={mark}
                    />
                  )}
                </section>
              ))}
              {sheet.pitfalls.length > 0 && (
                <section className="mt-3 rounded-md bg-warn-soft px-2.5 py-2">
                  <h3 className="flex items-center gap-1 text-sm font-semibold text-warn">
                    <TriangleAlert size={14} aria-hidden />
                    시험장 주의사항
                  </h3>
                  <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-sm leading-relaxed">
                    {sheet.pitfalls.map((p) => (
                      <li key={p}>{mark(p)}</li>
                    ))}
                  </ul>
                </section>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  )
}
