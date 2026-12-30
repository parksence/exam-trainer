import { Eye, EyeOff, Headphones, Pin, Printer, Search, Shuffle, Square, TriangleAlert } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { CalcDrill } from '../components/CalcDrill.tsx'
import { PrintSheets } from '../components/PrintSheets.tsx'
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
import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/categories.ts'
import type { LoadedStore } from '../hooks/useExamStore.ts'
import type { FlashcardStore } from '../hooks/useFlashcards.ts'
import { useTtsCards } from '../hooks/useTtsCards.ts'
import { notesToPrint, sheetsToPrint } from '../lib/cheatprint.ts'
import { searchCheatsheets } from '../lib/cheatsearch.ts'
import { CARD_STATUSES, isCardDue } from '../lib/flashcards.ts'
import { isShortcut, swipeDirection } from '../lib/gestures.ts'
import { shuffle } from '../lib/srs.ts'
import { TTS_RATES, type TtsPhase } from '../lib/tts.ts'
import type { CardStatus, CategoryId, CategoryMeta, Cheatsheet, CheatsheetSection, Flashcard } from '../types/exam.ts'

type CategoryFilter = CategoryId | 'all'

function CategorySelect({
  categories,
  value,
  onChange,
}: {
  categories: readonly CategoryMeta[]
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
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.label}
        </option>
      ))}
    </Select>
  )
}

export function StudyAidView({ cards, store }: { cards: FlashcardStore; store: LoadedStore }) {
  const [tab, setTab] = useState<'cards' | 'sheets' | 'drill'>('cards')
  const { calcDrill } = store.track.features
  return (
    <div className="space-y-3">
      <h1 className="sr-only">암기·요약</h1>
      <Segmented
        label="학습 자료"
        className="print-hide md:max-w-md"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'cards', label: `암기 카드 (${store.flashcards.length})` },
          { value: 'sheets', label: `치트시트 (${store.cheatsheets.length})` },
          ...(calcDrill ? [{ value: 'drill' as const, label: '계산 드릴' }] : []),
        ]}
      />
      {tab === 'cards' && <FlashcardDeck store={cards} flashcards={store.flashcards} categories={store.track.categories} />}
      {tab === 'sheets' && <CheatsheetList store={store} />}
      {tab === 'drill' && calcDrill && <CalcDrill />}
    </div>
  )
}

// ---------- 암기 카드 ----------

type StatusFilter = 'all' | 'due' | 'review' | 'known'

const STATUS_BADGE: Record<CardStatus, { tone: 'ok' | 'warn' | 'bad'; label: string }> = {
  known: { tone: 'ok', label: '알아요' },
  unsure: { tone: 'warn', label: '애매해요' },
  unknown: { tone: 'bad', label: '몰라요' },
}

function FlashcardDeck({
  store,
  flashcards,
  categories,
}: {
  store: FlashcardStore
  flashcards: readonly Flashcard[]
  categories: readonly CategoryMeta[]
}) {
  const select = (category: CategoryFilter, filter: StatusFilter): Flashcard[] =>
    flashcards.filter((c) => {
      if (category !== 'all' && c.category !== category) return false
      const p = store.progress[c.id]
      if (filter === 'due') return isCardDue(p)
      if (filter === 'review') return p !== undefined && p.status !== 'known'
      return filter === 'all' || p?.status === 'known'
    })

  const [category, setCategory] = useState<CategoryFilter>('all')
  const [filter, setFilter] = useState<StatusFilter>('all')
  // 평가한 카드가 바로 빠지지 않도록 필터를 바꿀 때만 묶음을 새로 만든다.
  const [deck, setDeck] = useState(() => select('all', 'all'))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const cardRef = useRef<HTMLButtonElement>(null)

  const open = (next: Flashcard[]) => {
    tts.stop()
    setDeck(next)
    setIndex(0)
    setFlipped(false)
  }
  const go = (next: number) => {
    setIndex(next)
    setFlipped(false)
  }

  const card = deck[index]
  // 카드를 넘기면 새 카드부터 이어 읽고, 직접 뒤집거나 묶음을 바꾸면 멈춘다.
  const tts = useTtsCards({ card, onFlip: () => setFlipped(true), onNext: () => go(index + 1) })
  const flip = () => {
    tts.stop()
    setFlipped(!flipped)
  }
  const status = card && store.progress[card.id]?.status
  const scope = flashcards.filter((c) => category === 'all' || c.category === category)
  const known = scope.filter((c) => store.progress[c.id]?.status === 'known').length
  const due = scope.filter((c) => isCardDue(store.progress[c.id])).length

  const rate = (value: CardStatus) => {
    if (!card) return
    store.rate(card.id, value)
    go(index + 1)
    cardRef.current?.focus()
  }
  const goBack = () => {
    if (index > 0) go(index - 1)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!card || e.repeat || !isShortcut(e)) return
      const rating = flipped ? CARD_STATUSES[['1', '2', '3'].indexOf(e.key)] : undefined
      if (e.key === ' ') {
        // 버튼에 초점이 있으면 브라우저가 그 버튼을 누르게 둔다.
        if ((e.target as Element).closest('button, a, summary')) return
        flip()
      } else if (e.key === 'ArrowLeft') goBack()
      else if (e.key === 'ArrowRight') go(index + 1)
      else if (rating) rate(rating)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const onSwipe = (dx: number, dy: number) => {
    const direction = swipeDirection(dx, dy)
    if (!direction) return
    if (flipped) rate(direction === 'left' ? 'unknown' : 'known')
    else if (direction === 'left') go(index + 1)
    else goBack()
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:flex">
        <CategorySelect
          categories={categories}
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
          <option value="due">복습 필요 ({due})</option>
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
        <TtsBar
          tts={tts}
          disabled={!card}
          onStart={() => {
            setFlipped(false)
            tts.start()
          }}
        />
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted tabular-nums">
            <span>
              암기 완료 {known} / {scope.length} · 복습 대기 {due}장
            </span>
            {card && (
              <span>
                {index + 1} / {deck.length}번째 카드
              </span>
            )}
          </div>
          <ProgressBar value={scope.length === 0 ? 0 : (known / scope.length) * 100} label="암기 완료 비율" tone="ok" />
        </div>

        {card ? (
          <>
            <button
              ref={cardRef}
              type="button"
              onClick={flip}
              onTouchStart={(e) => {
                const t = e.touches[0]
                // 두 손가락 확대는 밀기로 보지 않는다.
                touchStart.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
              }}
              onTouchCancel={() => {
                touchStart.current = null
              }}
              onTouchEnd={(e) => {
                const from = touchStart.current
                const to = e.changedTouches[0]
                touchStart.current = null
                if (from && to) onSwipe(to.clientX - from.x, to.clientY - from.y)
              }}
              className="flex min-h-64 touch-pan-y w-full flex-col rounded-3xl border bg-surface p-5 text-left shadow-lift transition-all duration-150 active:scale-[0.99] sm:p-6"
            >
              <span className="flex w-full flex-wrap items-center gap-1">
                <Badge tone="accent">
                  {CATEGORY_BY_ID[card.category].label} · {SUBCATEGORY_LABELS[card.subcategory]}
                </Badge>
                {status && <Badge tone={STATUS_BADGE[status].tone}>{STATUS_BADGE[status].label}</Badge>}
                <span
                  className={cx(
                    'ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold',
                    flipped ? 'bg-accent-solid text-white' : 'bg-sunken text-sub',
                  )}
                >
                  {flipped ? '정답' : '질문'}
                </span>
              </span>
              <span className="my-auto block w-full py-4" aria-live="polite">
                {flipped ? (
                  <>
                    <span className="block text-sm text-muted">{card.front}</span>
                    <span className="mt-2 block text-[17px] leading-relaxed font-medium">{card.back}</span>
                    {card.mnemonic && (
                      <span className="mt-3 block rounded-xl bg-warn-soft px-3 py-2 text-sm">
                        <span className="mr-1.5 font-semibold text-warn">암기 요령</span>
                        {card.mnemonic}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="block text-xl leading-normal font-bold tracking-tight">{card.front}</span>
                )}
              </span>
              <span className="text-xs text-muted">
                <span className="md:hidden">
                  {flipped ? '왼쪽으로 밀면 몰라요, 오른쪽은 알아요' : '누르면 정답, 좌우로 밀면 이동'}
                </span>
                <span className="hidden md:inline">
                  {flipped
                    ? '1 몰라요, 2 애매해요, 3 알아요 · Space로 질문 보기'
                    : 'Space로 정답 보기 · 좌우 화살표로 이동'}
                </span>
              </span>
            </button>
            {flipped ? (
              <div className="grid grid-cols-3 gap-2">
                <Button variant="bad" className="rounded-full!" onClick={() => rate('unknown')}>
                  몰라요
                </Button>
                <Button variant="warn" className="rounded-full!" onClick={() => rate('unsure')}>
                  애매해요
                </Button>
                <Button variant="ok" className="rounded-full!" onClick={() => rate('known')}>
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
            <EmptyState title={deck.length === 0 ? (filter === 'due' ? '지금 복습할 카드가 없습니다' : '조건에 맞는 카드가 없습니다') : '카드를 모두 봤습니다'}>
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

const phaseText = (phase: TtsPhase | null): string => {
  switch (phase?.name) {
    case 'question':
      return '질문을 읽는 중'
    case 'wait':
      return `정답까지 ${phase.seconds}초...`
    case 'answer':
      return '정답을 읽는 중'
    case 'next':
      return '다음 카드로 넘어갑니다'
    default:
      return '질문을 읽고 3초 뒤에 정답을 읽습니다'
  }
}

/** 화면을 보지 않고도 외울 수 있게 카드를 차례로 읽어 주는 조작 막대. */
function TtsBar({
  tts,
  disabled,
  onStart,
}: {
  tts: ReturnType<typeof useTtsCards>
  disabled: boolean
  onStart: () => void
}) {
  return (
    <section aria-label="음성 듣기" className="rounded-2xl border bg-surface p-2.5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={tts.playing ? 'secondary' : 'primary'}
          disabled={!tts.supported || disabled}
          onClick={tts.playing ? tts.stop : onStart}
        >
          {tts.playing ? <Square size={16} aria-hidden /> : <Headphones size={16} aria-hidden />}
          {tts.playing ? '정지' : '듣기 시작'}
        </Button>
        <Segmented
          label="재생 속도"
          className="ml-auto"
          options={TTS_RATES.map((r) => ({ value: String(r), label: `${r.toFixed(1)}x` }))}
          value={String(tts.rate)}
          onChange={(r) => tts.setRate(Number(r))}
        />
      </div>
      <p
        className={cx(
          'mt-1.5 px-1 text-xs tabular-nums',
          tts.playing ? 'font-semibold text-accent' : 'text-muted',
        )}
      >
        {!tts.supported
          ? '이 브라우저는 음성 읽기를 지원하지 않습니다. 최신 Chrome, Edge, Safari에서 쓸 수 있습니다.'
          : tts.failed
            ? '음성을 재생하지 못했습니다. 기기의 한국어 음성 설정과 소리를 확인하세요.'
            : phaseText(tts.phase)}
      </p>
    </section>
  )
}

// ---------- 치트시트 ----------

/** 가린 칸은 자리만 남긴다. 누르거나 Enter, Space로 그 칸만 열고 다시 가릴 수 있다. */
function MaskedCell({
  label,
  shown,
  onToggle,
  children,
}: {
  label: string
  shown: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={shown ? undefined : `${label}, 가려짐`}
      onClick={onToggle}
      className={cx(
        '-mx-1.5 min-h-11 w-[calc(100%+0.75rem)] rounded-lg px-1.5 text-left transition-colors md:min-h-7',
        shown ? 'hover:bg-sunken' : 'bg-sunken inset-ring inset-ring-control hover:bg-accent-soft',
      )}
    >
      <span aria-hidden={!shown} className={cx(!shown && 'opacity-0 select-none')}>
        {children}
      </span>
    </button>
  )
}

function CheatsheetList({ store }: { store: LoadedStore }) {
  const { cheatsheets } = store
  const pinned = store.state.pinnedSheets ?? []
  const [onlyPinned, setOnlyPinned] = useState(false)
  const [masking, setMasking] = useState(false)
  // 기본 상태(모두 가림 또는 모두 공개)와 거기에서 따로 뒤집은 칸을 나눠 기억한다.
  const [allShown, setAllShown] = useState(false)
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set())
  const resetMask = (shown: boolean) => {
    setAllShown(shown)
    setToggled(new Set())
  }

  const [category, setCategory] = useState<CategoryFilter>('all')
  const [query, setQuery] = useState('')
  const sheets = useMemo(
    () =>
      searchCheatsheets(
        cheatsheets.filter(
          (s) =>
            (category === 'all' || s.category === category) && (!onlyPinned || pinned.includes(s.id)),
        ),
        query,
      ),
    [cheatsheets, category, query, onlyPinned, pinned],
  )
  const { notes, omitted } = useMemo(
    () => notesToPrint(store.questions, store.state.progress),
    [store.questions, store.state.progress],
  )
  const mark = (text: string): ReactNode => {
    const needle = query.trim().toLowerCase()
    const at = needle ? text.toLowerCase().indexOf(needle) : -1
    if (at < 0) return text
    return (
      <>
        {text.slice(0, at)}
        <mark className="rounded-sm bg-warn-soft text-warn inset-ring inset-ring-warn-fill/30">{text.slice(at, at + needle.length)}</mark>
        {text.slice(at + needle.length)}
      </>
    )
  }

  const cellRenderer =
    (sheet: Cheatsheet, { heading, table }: CheatsheetSection) =>
    (text: string, at?: { row: number; col: number }): ReactNode => {
      if (!masking || !at || at.col === 0) return mark(text)
      const name = table!.rows[at.row]![0]!
      const key = `${sheet.id}/${heading}/${name}/${at.col}`
      return (
        <MaskedCell
          label={`${name}의 ${table!.headers[at.col]}`}
          shown={allShown !== toggled.has(key)}
          onToggle={() => {
            const next = new Set(toggled)
            if (!next.delete(key)) next.add(key)
            setToggled(next)
          }}
        >
          {mark(text)}
        </MaskedCell>
      )
    }

  return (
    <div className="space-y-3">
      <PrintSheets
        sheets={sheetsToPrint(cheatsheets, sheets, pinned)}
        notes={notes}
        omitted={omitted}
        trackName={store.track.name}
      />
      <div className="print-hide grid gap-2 sm:grid-cols-[auto_1fr] md:max-w-xl">
        <CategorySelect categories={store.track.categories} value={category} onChange={setCategory} />
        <div className="relative">
          <Search
            size={16}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="치트시트 검색"
            placeholder={store.track.id === 'eip-practical' ? '키워드 검색 (예: LRU, 443)' : '키워드 검색'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={cx(FIELD_CLASS, CONTROL_SIZE, 'pl-9')}
          />
        </div>
      </div>
      <div className="print-hide flex flex-wrap items-center gap-2">
        <Button
          variant={onlyPinned ? 'primary' : 'secondary'}
          aria-pressed={onlyPinned}
          onClick={() => setOnlyPinned(!onlyPinned)}
        >
          <Pin size={16} aria-hidden />
          고정만 보기 ({pinned.length})
        </Button>
        <Button
          variant={masking ? 'primary' : 'secondary'}
          aria-pressed={masking}
          onClick={() => {
            setMasking(!masking)
            resetMask(false)
          }}
        >
          <EyeOff size={16} aria-hidden />
          핵심 가리기
        </Button>
        {masking && (
          <Button onClick={() => resetMask(!allShown)}>
            {allShown ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            {allShown ? '모두 가리기' : '모두 공개'}
          </Button>
        )}
        <Button disabled={sheets.length === 0 && pinned.length === 0} onClick={() => window.print()}>
          <Printer size={16} aria-hidden />
          시험 직전 인쇄
        </Button>
        <p className="w-full text-xs text-muted">
          {masking
            ? '표의 첫 열만 보고 내용을 떠올린 뒤, 가려진 칸을 눌러 확인하세요.'
            : pinned.length > 0
              ? `고정한 치트시트 ${pinned.length}개와 내 메모를 인쇄합니다.`
              : '고정한 치트시트가 없으면 지금 보이는 치트시트와 내 메모를 인쇄합니다.'}
        </p>
      </div>
      {sheets.length === 0 ? (
        <Panel className="print-hide">
          <EmptyState
            title={onlyPinned && pinned.length === 0 ? '고정한 치트시트가 없습니다' : '검색 결과가 없습니다'}
          >
            {onlyPinned && <Button onClick={() => setOnlyPinned(false)}>모든 치트시트 보기</Button>}
          </EmptyState>
        </Panel>
      ) : (
        <div className="print-hide gap-3 lg:columns-2">
          {sheets.map((sheet) => (
            <Panel key={sheet.id} className="mb-3 break-inside-avoid">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <h2 className="text-lg font-bold">{mark(sheet.title)}</h2>
                  <Badge tone="accent">{CATEGORY_BY_ID[sheet.category].label}</Badge>
                </div>
                <Button
                  variant="ghost"
                  aria-label={`${sheet.title} 고정`}
                  aria-pressed={pinned.includes(sheet.id)}
                  onClick={() => store.togglePin(sheet.id)}
                  className="-mt-1.5 -mr-2 shrink-0 px-2"
                >
                  <Pin
                    size={18}
                    aria-hidden
                    className={cx(pinned.includes(sheet.id) && 'fill-accent-fill text-accent-fill')}
                  />
                </Button>
              </div>
              <p className="mt-0.5 text-sm text-muted">{sheet.summary}</p>
              {sheet.sections.map((section) => (
                <section key={section.heading} className="mt-3">
                  <h3 className="mb-1.5 text-sm font-bold">{mark(section.heading)}</h3>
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
                      renderCell={cellRenderer(sheet, section)}
                    />
                  )}
                </section>
              ))}
              {sheet.pitfalls.length > 0 && (
                <section className="mt-3 rounded-r-xl rounded-l-sm border-l-[3px] border-warn-fill bg-warn-soft px-3 py-2.5">
                  <h3 className="flex items-center gap-1 text-sm font-bold text-warn">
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
      {/* 웹 요약집은 정보처리기사 실기 치트시트로만 만든다. */}
      {store.track.id === 'eip-practical' && (
        <p className="print-hide text-center text-xs text-muted">
          <a
            href="/cheatsheets/"
            className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline"
          >
            공유할 수 있는 웹 요약집 보기
          </a>
        </p>
      )}
    </div>
  )
}
