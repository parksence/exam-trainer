import {
  BookOpen,
  ClipboardCheck,
  FolderPen,
  LayoutDashboard,
  Moon,
  PencilLine,
  Sun,
  Timer,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, cx } from './components/ui.tsx'
import { useExamStore } from './hooks/useExamStore.ts'
import { useFlashcards } from './hooks/useFlashcards.ts'
import { useHashView, type ViewId } from './hooks/useHashView.ts'
import { useMockSession } from './hooks/useMockSession.ts'
import { useTheme } from './hooks/useTheme.ts'
import { DEFAULT_FILTERS, type PracticeFilters } from './lib/practice.ts'
import { estimateScore } from './lib/srs.ts'
import { DashboardView } from './views/DashboardView.tsx'
import { ManageView } from './views/ManageView.tsx'
import { MockExamView } from './views/MockExamView.tsx'
import { PracticeView } from './views/PracticeView.tsx'
import { StudyAidView } from './views/StudyAidView.tsx'

const TABS: ReadonlyArray<{ id: ViewId; label: string; icon: typeof Timer }> = [
  { id: 'dashboard', label: '대시보드', icon: LayoutDashboard },
  { id: 'practice', label: '문제풀이', icon: PencilLine },
  { id: 'mock', label: '모의고사', icon: Timer },
  { id: 'study', label: '암기·요약', icon: BookOpen },
  { id: 'manage', label: '내 문제', icon: FolderPen },
]

interface PracticeRequest {
  key: number
  filters: PracticeFilters
  focusId?: string
}

export default function App() {
  const store = useExamStore()
  const cards = useFlashcards()
  const theme = useTheme()
  const { view, go } = useHashView()
  const [recordId, setRecordId] = useState<string>()
  const [expiredNotice, setExpiredNotice] = useState(false)
  const [bannerClosed, setBannerClosed] = useState(false)
  const [practice, setPractice] = useState<PracticeRequest>({ key: 0, filters: DEFAULT_FILTERS })

  const mock = useMockSession((session, expired) => {
    store.submitExam(session)
    setRecordId(session.id)
    setExpiredNotice(expired)
    window.scrollTo(0, 0)
  })

  const estimate = useMemo(
    () => estimateScore(store.questions, store.state.progress),
    [store.questions, store.state.progress],
  )

  const startPractice = (filters: PracticeFilters, focusId?: string) => {
    setPractice((p) => ({ key: p.key + 1, filters, focusId }))
    go('practice')
  }
  const openMock = (id?: string) => {
    setRecordId(id)
    go('mock')
  }
  const selectTab = (id: ViewId) => {
    // 모의고사 탭을 다시 누르면 결과 화면에서 시작 화면으로 돌아간다.
    if (id === 'mock' && view === 'mock') setRecordId(undefined)
    go(id)
  }

  const saveFailed = store.saveFailed || cards.saveFailed || mock.saveFailed

  return (
    <div className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-6">
      <header className="sticky top-0 z-20 h-14 border-b border-line/70 bg-surface/82 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-2 px-3 whitespace-nowrap md:px-4">
          <div className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
            <span
              aria-hidden
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3182F6] to-[#1B64DA] text-white shadow-[0_4px_10px_-3px_rgba(49,130,246,0.55)]"
            >
              <ClipboardCheck size={18} strokeWidth={2.4} />
            </span>
            <span>
              정처기 실기<span className="hidden lg:inline"> 합격 트레이너</span>
            </span>
          </div>
          <nav aria-label="주 메뉴" className="mx-auto hidden items-center gap-0.5 md:flex">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={view === tab.id ? 'page' : undefined}
                onClick={() => selectTab(tab.id)}
                className={cx(
                  'h-9 rounded-full px-3 text-sm transition-colors duration-150 lg:px-4',
                  view === tab.id
                    ? 'bg-sunken/90 font-semibold text-ink inset-ring inset-ring-line'
                    : 'font-medium text-muted hover:bg-sunken/60 hover:text-ink',
                )}
              >
                {tab.label}
                {tab.id === 'mock' && mock.session && <InProgressDot />}
              </button>
            ))}
          </nav>
          <span
            className={cx(
              'ml-auto rounded-full px-2.5 py-1 text-xs font-bold tabular-nums md:ml-0',
              estimate.passed ? 'bg-ok-soft text-ok' : 'bg-accent-soft text-accent',
            )}
          >
            예상 {estimate.score}점
          </span>
          <Button
            variant="ghost"
            aria-label={theme.dark ? '라이트 모드로 전환' : '다크 모드로 전환'}
            onClick={theme.toggle}
            className="-mr-2 px-0"
          >
            {theme.dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
          </Button>
        </div>
      </header>

      {saveFailed && !bannerClosed && (
        <div role="alert" className="border-b bg-bad-soft">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-1.5 text-sm md:px-4">
            <TriangleAlert size={18} aria-hidden className="shrink-0 text-bad" />
            <p className="flex-1">
              브라우저에 저장하지 못했습니다. 저장 공간이 부족하거나 차단되어 있습니다. 창을 닫기 전에 내
              문제 화면에서 백업하세요.
            </p>
            <Button variant="ghost" aria-label="경고 닫기" className="px-2" onClick={() => setBannerClosed(true)}>
              <X size={18} aria-hidden />
            </Button>
          </div>
        </div>
      )}
      {expiredNotice && (
        <div role="status" className="border-b bg-warn-soft">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-1.5 text-sm md:px-4">
            <Timer size={18} aria-hidden className="shrink-0 text-warn" />
            <p className="flex-1">시험 시간이 끝나 답안을 자동으로 제출했습니다.</p>
            {view !== 'mock' && <Button onClick={() => openMock(recordId)}>결과 보기</Button>}
            <Button variant="ghost" aria-label="알림 닫기" className="px-2" onClick={() => setExpiredNotice(false)}>
              <X size={18} aria-hidden />
            </Button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-3 py-3 md:px-4 md:py-4">
        {view === 'dashboard' && (
          <DashboardView
            store={store}
            estimate={estimate}
            examInProgress={mock.session !== null}
            onPractice={startPractice}
            onOpenMock={openMock}
          />
        )}
        <div hidden={view !== 'practice'}>
          <PracticeView
            key={practice.key}
            store={store}
            active={view === 'practice'}
            initialFilters={practice.filters}
            focusId={practice.focusId}
          />
        </div>
        {view === 'mock' && (
          <MockExamView
            store={store}
            mock={mock}
            recordId={recordId}
            onSelectRecord={(id) => {
              setRecordId(id)
              window.scrollTo(0, 0)
            }}
            onReviewWrong={() => startPractice({ ...DEFAULT_FILTERS, mode: 'wrong' })}
          />
        )}
        {view === 'study' && <StudyAidView cards={cards} />}
        <div hidden={view !== 'manage'}>
          <ManageView
            store={store}
            onSolve={(id) => startPractice({ ...DEFAULT_FILTERS, mode: 'custom' }, id)}
            onReset={(keepCustomQuestions) => {
              store.reset(keepCustomQuestions)
              cards.reset()
              mock.discard()
              setRecordId(undefined)
              setPractice((p) => ({ key: p.key + 1, filters: DEFAULT_FILTERS }))
            }}
          />
        </div>
      </main>

      <nav
        aria-label="주 메뉴"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line/70 bg-surface/88 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-current={view === tab.id ? 'page' : undefined}
            onClick={() => selectTab(tab.id)}
            className={cx(
              'flex h-15 flex-col items-center justify-center gap-0.5 text-xs whitespace-nowrap transition-transform duration-150 active:scale-95',
              view === tab.id ? 'font-bold text-accent' : 'font-medium text-muted',
            )}
          >
            <span
              className={cx(
                'relative rounded-full px-3.5 py-1 transition-colors duration-150',
                view === tab.id && 'bg-accent-soft',
              )}
            >
              <tab.icon size={20} strokeWidth={view === tab.id ? 2.4 : 2} aria-hidden />
              {tab.id === 'mock' && mock.session && (
                <span className="absolute -top-1 right-1.5">
                  <InProgressDot />
                </span>
              )}
            </span>
            {tab.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

function InProgressDot() {
  return (
    <span
      role="img"
      aria-label="진행 중"
      className="ml-1 inline-block size-1.5 rounded-full bg-bad-fill align-middle"
    />
  )
}
