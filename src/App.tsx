import {
  BookOpen,
  Download,
  FolderPen,
  LayoutDashboard,
  Moon,
  PencilLine,
  Sun,
  Timer,
  TriangleAlert,
  X,
} from 'lucide-react'
import { lazy, type RefObject, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { TrackSwitcher } from './components/TrackSwitcher.tsx'
import { ExamTimeAlert } from './components/ExamTimeAlert.tsx'
import { Button, cx, EmptyState, Panel } from './components/ui.tsx'
import { type ExamStore, useExamStore } from './hooks/useExamStore.ts'
import { useFlashcards } from './hooks/useFlashcards.ts'
import { useMockSession } from './hooks/useMockSession.ts'
import { usePwaUpdate } from './hooks/usePwaUpdate.ts'
import { useRoute } from './hooks/useRoute.ts'
import { useTheme } from './hooks/useTheme.ts'
import { recoveryMessage } from './lib/format.ts'
import { DEFAULT_FILTERS, type PracticeFilters } from './lib/practice.ts'
import { clearPracticeSession, loadPracticeSession } from './lib/practiceSession.ts'
import { pageTitle, VIEW_LABELS, type ViewId } from './lib/route.ts'
import { estimateScore } from './lib/srs.ts'
import { loadMultiStateWithReport } from './lib/storage.ts'
import type { ExamTrackId } from './types/exam.ts'
import type { PrintExam } from './lib/examPrint.ts'
import { DashboardView } from './views/DashboardView.tsx'

const loadPractice = () => import('./views/PracticeView.tsx')
const loadManage = () => import('./views/ManageView.tsx')
const loadMock = () => import('./views/MockExamView.tsx')
const loadStudy = () => import('./views/StudyAidView.tsx')
const PracticeView = lazy(() => loadPractice().then((m) => ({ default: m.PracticeView })))
const PrintExamSheet = lazy(() => import('./components/PrintExamSheet.tsx'))
const ManageView = lazy(() => loadManage().then((m) => ({ default: m.ManageView })))
const MockExamView = lazy(() => loadMock().then((m) => ({ default: m.MockExamView })))
const StudyAidView = lazy(() => loadStudy().then((m) => ({ default: m.StudyAidView })))

const TABS: ReadonlyArray<{ id: ViewId; icon: typeof Timer }> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'practice', icon: PencilLine },
  { id: 'mock', icon: Timer },
  { id: 'study', icon: BookOpen },
  { id: 'manage', icon: FolderPen },
]

interface PracticeRequest {
  key: number
  filters: PracticeFilters
  focusId?: string
}

export default function App() {
  const [loaded] = useState(() => loadMultiStateWithReport())
  const { route, go } = useRoute(loaded.state.activeTrack)
  const store = useExamStore(route.track, loaded)
  const pwa = usePwaUpdate()
  const theme = useTheme()
  const switched = useRef(false)

  useEffect(() => {
    document.title = pageTitle(route)
  }, [route])
  useEffect(() => {
    // 브라우저가 공간을 정리할 때 학습 기록을 지우지 않도록 요청한다. 거절해도 그대로 쓸 수 있다.
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  return (
    // 트랙이 바뀌면 풀던 목록과 시험이 섞이지 않게 화면을 새로 만든다. 학습 기록은 store에 그대로 있다.
    <TrackApp
      key={route.track}
      store={store}
      view={route.view}
      go={(view) => go({ track: route.track, view })}
      onSwitchTrack={(track) => {
        switched.current = true
        go({ track, view: 'dashboard' })
      }}
      switched={switched}
      pwa={pwa}
      theme={theme}
    />
  )
}

function TrackApp({
  store,
  view,
  go,
  onSwitchTrack,
  switched,
  pwa,
  theme,
}: {
  store: ExamStore
  view: ViewId
  go: (view: ViewId) => void
  onSwitchTrack: (track: ExamTrackId) => void
  /** 스위처로 막 넘어왔는지 여부 */
  switched: RefObject<boolean>
  pwa: ReturnType<typeof usePwaUpdate>
  theme: ReturnType<typeof useTheme>
}) {
  const { bank, loadBank, local } = store
  const cards = useFlashcards(store)
  const [recordId, setRecordId] = useState<string>()
  const [expiredNotice, setExpiredNotice] = useState(false)
  const [bannerClosed, setBannerClosed] = useState(false)
  const [recoveryClosed, setRecoveryClosed] = useState(false)
  const [practice, setPractice] = useState<PracticeRequest>(() => {
    const { filters, questionId } = loadPracticeSession(local)
    return { key: 0, filters, focusId: questionId }
  })
  // 편집 중인 내용을 지키려고 숨긴 채로 두되, 처음 열 때까지는 불러오지 않는다.
  const [manageOpened, setManageOpened] = useState(view === 'manage')
  if (view === 'manage' && !manageOpened) setManageOpened(true)

  useEffect(() => {
    // 첫 화면을 그린 뒤 문제와 나머지 화면을 미리 받아, 이동할 때 기다리거나 연결이 끊겨 실패하지 않게 한다.
    const timer = setTimeout(() => {
      loadBank()
      for (const load of [loadPractice, loadMock, loadStudy, loadManage]) load().catch(() => {})
    }, 1000)
    return () => clearTimeout(timer)
  }, [loadBank])

  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    // 눌렀던 전환 버튼이 사라지므로 새 화면의 처음으로 초점을 옮긴다.
    if (switched.current) mainRef.current?.focus({ preventScroll: true })
    switched.current = false
  }, [switched])

  const mock = useMockSession(local, store.byId, bank !== null, (session, expired) => {
    store.submitExam(session)
    setRecordId(session.id)
    setExpiredNotice(expired)
    window.scrollTo(0, 0)
  })

  // 응시 중인 시험은 다른 화면에 있어도 시간이 끝나면 채점해야 하므로 바로 받는다.
  const needsBank = view === 'practice' || view === 'mock' || view === 'study' || view === 'manage' || mock.session !== null
  useEffect(() => {
    if (needsBank) loadBank()
  }, [needsBank, loadBank])
  const loadedStore = useMemo(() => bank && { ...store, ...bank }, [store, bank])
  const waiting = store.bankFailed ? <BankError onRetry={loadBank} /> : <ViewSkeleton />

  const [printExam, setPrintExam] = useState<PrintExam | null>(null)

  const estimate = useMemo(
    () => estimateScore(store.questions, store.state.progress, new Date(), store.track),
    [store.questions, store.state.progress, store.track],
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

  const saveFailed = store.saveFailed || mock.saveFailed
  const isCkaFocus =
    store.track.id === 'cka' &&
    (view === 'practice' || (view === 'mock' && mock.session !== null && !recordId))

  return (
    <div className={cx('app-root min-h-dvh', !isCkaFocus && 'pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-6')}>
      {!isCkaFocus && (
      <a
        href="#main-content"
        onClick={(e) => {
          // 주소의 해시는 화면 전환에 쓰므로 바꾸지 않고 초점만 옮긴다.
          e.preventDefault()
          mainRef.current?.focus()
          mainRef.current?.scrollIntoView({ block: 'start' })
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-40 focus:rounded-xl focus:bg-accent-solid focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-white"
      >
        본문 바로가기
      </a>
      )}
      {!isCkaFocus && (
      <header className="sticky top-0 z-20 h-14 border-b border-line/70 bg-surface/82 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-2 px-3 whitespace-nowrap md:px-4">
          <TrackSwitcher store={store} onSwitch={onSwitchTrack} />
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
                {VIEW_LABELS[tab.id]}
                {tab.id === 'mock' && mock.session && <InProgressDot />}
              </button>
            ))}
          </nav>
          <span
            className={cx(
              'ml-auto shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums md:ml-0',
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
      )}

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
      {store.recovery && !recoveryClosed && view !== 'manage' && (
        <div role="alert" className="border-b bg-warn-soft">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-1.5 text-sm md:px-4">
            <TriangleAlert size={18} aria-hidden className="shrink-0 text-warn" />
            <p className="flex-1">{recoveryMessage(store.recovery)}</p>
            <Button className="shrink-0" onClick={() => go('manage')}>
              확인하기
            </Button>
            <Button variant="ghost" aria-label="복구 안내 닫기" className="px-2" onClick={() => setRecoveryClosed(true)}>
              <X size={18} aria-hidden />
            </Button>
          </div>
        </div>
      )}
      {pwa.ready && mock.session === null && (
        <div role="status" className="border-b bg-accent-soft">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-1.5 text-sm md:px-4">
            <Download size={18} aria-hidden className="shrink-0 text-accent" />
            <p className="flex-1">새 버전이 준비되었습니다</p>
            <Button className="shrink-0" onClick={pwa.update}>
              지금 업데이트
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

      {/* key가 바뀌면 이전 시험에서 보이던 알림이 남지 않는다. */}
      {mock.session && <ExamTimeAlert key={mock.session.id} session={mock.session} />}

      <main
        ref={mainRef}
        id="main-content"
        tabIndex={-1}
        className={cx(
          'outline-none',
          isCkaFocus
            ? 'h-dvh w-full overflow-hidden p-0'
            : 'mx-auto max-w-6xl scroll-mt-14 px-3 py-3 md:px-4 md:py-4',
        )}
      >
        {view === 'dashboard' && (
          <DashboardView
            store={store}
            estimate={estimate}
            examInProgress={mock.session !== null}
            onPractice={startPractice}
            onOpenMock={openMock}
          />
        )}
        <div hidden={view !== 'practice'} className={cx(isCkaFocus && view === 'practice' && 'h-full')}>
          {loadedStore ? (
            <Suspense fallback={<ViewSkeleton />}>
              <PracticeView
                key={practice.key}
                store={loadedStore}
                active={view === 'practice'}
                initialFilters={practice.filters}
                focusId={practice.focusId}
                onPrint={setPrintExam}
                onExit={() => go('dashboard')}
                theme={theme}
              />
            </Suspense>
          ) : (
            waiting
          )}
        </div>
        {view === 'mock' && !loadedStore && waiting}
        {view === 'mock' && loadedStore && (
          <Suspense fallback={<ViewSkeleton />}>
            <MockExamView
              store={loadedStore}
              onPrint={setPrintExam}
              mock={mock}
              recordId={recordId}
              onExit={() => go('dashboard')}
              theme={theme}
              onSelectRecord={(id) => {
                setRecordId(id)
                window.scrollTo(0, 0)
              }}
              onReviewWrong={() => startPractice({ ...DEFAULT_FILTERS, mode: 'wrong' })}
            />
          </Suspense>
        )}
        {view === 'study' && !loadedStore && waiting}
        {view === 'study' && loadedStore && (
          <Suspense fallback={<ViewSkeleton />}>
            <StudyAidView cards={cards} store={loadedStore} />
          </Suspense>
        )}
        <div hidden={view !== 'manage'}>
          {manageOpened && (
            <Suspense fallback={<ViewSkeleton />}>
              <ManageView
                store={store}
                onSolve={(id) => startPractice({ ...DEFAULT_FILTERS, mode: 'custom' }, id)}
                onReset={(keepCustomQuestions) => {
                  store.reset(keepCustomQuestions)
                  mock.discard()
                  setRecordId(undefined)
                  clearPracticeSession(local)
                  setPractice((p) => ({ key: p.key + 1, filters: DEFAULT_FILTERS }))
                }}
              />
            </Suspense>
          )}
        </div>
      </main>

      {printExam && (
        <Suspense fallback={null}>
          <PrintExamSheet exam={printExam} track={store.track} onDone={() => setPrintExam(null)} />
        </Suspense>
      )}

      {!isCkaFocus && (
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
            {VIEW_LABELS[tab.id]}
          </button>
        ))}
      </nav>
      )}
    </div>
  )
}

function BankError({ onRetry }: { onRetry: () => void }) {
  return (
    <Panel>
      <EmptyState title="문제를 불러오지 못했습니다">
        <p className="text-sm text-muted">인터넷 연결을 확인하고 다시 시도하세요. 학습 기록은 그대로 있습니다.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={onRetry}>
            다시 시도
          </Button>
          <Button onClick={() => location.reload()}>새로고침</Button>
        </div>
      </EmptyState>
    </Panel>
  )
}

function ViewSkeleton() {
  return (
    <div role="status" aria-label="화면을 불러오는 중" className="space-y-3">
      <div className="h-12 animate-pulse rounded-2xl bg-sunken" />
      <div className="h-48 animate-pulse rounded-2xl bg-sunken" />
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
