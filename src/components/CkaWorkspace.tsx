import {
  ArrowLeft,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileCode2,
  Flag,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Terminal,
  X,
  XCircle,
} from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORY_BY_ID, SUBCATEGORY_LABELS } from '../data/categories.ts'
import { blankLabels, isBlankType, joinBlanks, splitBlanks } from '../lib/blanks.ts'
import {
  buildYamlEditorText,
  clusterContextOf,
  completeCkaCommand,
  extractYamlAnswers,
  lintYamlEditor,
  searchCkaSnippets,
  type TerminalEntry,
} from '../lib/ckaSim.ts'
import type { K8sCluster } from '../lib/k8sCluster.ts'
import {
  editableClusterFiles,
  evaluateClusterState,
  seedClusterForQuestion,
  type StateCheckItem,
} from '../lib/k8sScenarios.ts'
import {
  applyYamlToCluster,
  completeClusterCommand,
  type EditorOpenRequest,
  runClusterShell,
} from '../lib/k8sShell.ts'
import type { Question } from '../types/exam.ts'
import { PromptRenderer } from './PromptRenderer.tsx'
import { cx } from './ui.tsx'

type RightPane = 'term' | 'vim' | 'docs'

export interface CkaNavItem {
  id: string
  title: string
  solved?: boolean
  wrong?: boolean
  flagged?: boolean
}

export interface CkaTopBarConfig {
  index: number
  total: number
  items: CkaNavItem[]
  weightLabel?: string
  flagged?: boolean
  flagLabel?: string
  onToggleFlag?: () => void
  onSelectIndex: (index: number) => void
  onPrev: () => void
  onNext: () => void
  canPrev: boolean
  canNext: boolean
  onExit: () => void
  timerNode?: ReactNode
  filterTrigger?: ReactNode
  primaryActionLabel: string
  onPrimaryAction: () => void
  primaryDisabled?: boolean
  themeToggle?: { dark: boolean; toggle: () => void }
}

interface TermTab {
  id: number
  label: string
  entries: TerminalEntry[]
  history: string[]
}

function shortCwd(cwd: string): string {
  return cwd === '/home/candidate' ? '~' : cwd.startsWith('/home/candidate/') ? `~/${cwd.slice(16)}` : cwd
}

function initialTerminalBanner(requiredCtx: string): TerminalEntry {
  return {
    id: 0,
    context: 'default',
    command: '',
    output: `Linux cka-controlplane 6.8.0-k8s #1 SMP PREEMPT_DYNAMIC x86_64  (Kubernetes v1.37.2)\nalias k=kubectl  |  $do="--dry-run=client -o yaml"  |  context: ${requiredCtx}  |  help 입력 시 명령 안내`,
    tone: 'normal',
  }
}

/**
 * 실제 CNCF CKA 시험 환경(PSI Bridge + XFCE Remote Desktop)을 1:1로 구현한
 * 100dvh 풀스크린 집중 워크스페이스.
 * - 외곽 앱 크롬과 중복 카드를 완전히 제거하고, 44px 단일 상단 PSI 바와
 *   드래그 리사이즈 가능한 좌(지문)·우(인라인 TTY / Vim / kubernetes.io Docs) 2분할로 구성한다.
 */
export function CkaWorkspace({
  question,
  value,
  onChange,
  mode,
  externalCluster,
  onResetExternalCluster,
  topBar,
  leftExtras,
  footerCenter,
  graded = false,
  drawerOverlay,
}: {
  question: Question
  value: string
  onChange: (value: string) => void
  mode: 'mock' | 'practice'
  /** 모의고사에서 문항 전환 후 돌아와도 클러스터 상태를 유지하기 위해 외부 인스턴스를 주입할 수 있다. */
  externalCluster?: K8sCluster
  onResetExternalCluster?: () => K8sCluster
  topBar: CkaTopBarConfig
  leftExtras?: ReactNode
  footerCenter?: ReactNode
  graded?: boolean
  drawerOverlay?: ReactNode
}) {
  const isYaml = isBlankType(question.type) && Boolean(question.code)
  const isShort = question.type === 'short-answer'
  const requiredCtx = clusterContextOf(question)
  const labels = useMemo(
    () => (isYaml && question.code ? blankLabels(question.code.content) : []),
    [isYaml, question.code],
  )

  const clusterRef = useRef<K8sCluster>(externalCluster ?? seedClusterForQuestion(question, value))
  const [clusterTick, setClusterTick] = useState(0)
  const [pane, setPane] = useState<RightPane>('term')
  const [yamlMode, setYamlMode] = useState<'editor' | 'blanks'>('editor')
  const [mobilePane, setMobilePane] = useState<'task' | 'desktop'>('task')
  const [leftPct, setLeftPct] = useState(35)
  const [dragging, setDragging] = useState(false)
  const [showNav, setShowNav] = useState(false)

  // 멀티 터미널 탭 (실제 XFCE xfce4-terminal 탭처럼 클러스터·VFS 공유)
  const nextEntryIdRef = useRef(1)
  const nextTabIdRef = useRef(2)
  const [termTabs, setTermTabs] = useState<TermTab[]>(() => [
    { id: 1, label: 'Terminal 1', entries: [initialTerminalBanner(requiredCtx)], history: [] },
  ])
  const [activeTermId, setActiveTermId] = useState(1)
  const [termInput, setTermInput] = useState('')
  const [histPos, setHistPos] = useState(-1)

  const initialEditorPath = isYaml ? '/home/candidate/manifest.yaml' : '/etc/kubernetes/manifests/etcd.yaml'
  const [editorPath, setEditorPath] = useState(initialEditorPath)
  const [editorMode, setEditorMode] = useState<'file' | 'k8s-edit'>('file')
  const [k8sEditTarget, setK8sEditTarget] = useState<EditorOpenRequest['k8sTarget']>()
  const [editorText, setEditorText] = useState(() => clusterRef.current.files[initialEditorPath] ?? '')
  const [editorDirty, setEditorDirty] = useState(false)
  const [stateChecks, setStateChecks] = useState<StateCheckItem[] | null>(null)
  const [docQuery, setDocQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const bodyRef = useRef<HTMLDivElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const termInputRef = useRef<HTMLInputElement>(null)
  const docSearchRef = useRef<HTMLInputElement>(null)
  const vimGutterRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLDivElement>(null)

  const cluster = clusterRef.current
  const ctx = cluster.context
  const cwd = cluster.cwd
  const ctxMatched = ctx === requiredCtx
  const activeTab = termTabs.find((t) => t.id === activeTermId) ?? termTabs[0]!
  const vfsFiles = useMemo(() => editableClusterFiles(clusterRef.current), [clusterTick])
  const yamlLint = useMemo(() => lintYamlEditor(editorText), [editorText])
  const snippets = useMemo(() => searchCkaSnippets(docQuery), [docQuery])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [activeTab.entries, activeTermId, pane])

  // 드래그 리사이저
  useEffect(() => {
    if (!dragging) return
    const onMove = (e: MouseEvent) => {
      const rect = bodyRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return
      const pct = Math.min(54, Math.max(25, ((e.clientX - rect.left) / rect.width) * 100))
      setLeftPct(pct)
    }
    const onUp = () => setDragging(false)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [dragging])

  // 문항 드롭다운 바깥 클릭 시 닫기
  useEffect(() => {
    if (!showNav) return
    const onDown = (e: MouseEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setShowNav(false)
    }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [showNav])

  // Ctrl+K / Cmd+K -> kubernetes.io Docs 즉시 검색
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPane('docs')
        setMobilePane('desktop')
        setTimeout(() => docSearchRef.current?.focus(), 0)
      } else if (e.key === 'Escape' && showNav) {
        setShowNav(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showNav])

  const appendEntry = (command: string, output: string, tone: TerminalEntry['tone'], usedCtx: string, recordCmd?: string) => {
    const entry: TerminalEntry = {
      id: nextEntryIdRef.current++,
      context: usedCtx,
      command,
      output,
      tone,
    }
    setTermTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              entries: [...t.entries, entry],
              history: recordCmd ? [...t.history, recordCmd] : t.history,
            }
          : t,
      ),
    )
  }

  const clearActiveTerm = () => {
    setTermTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, entries: [] } : t)))
  }

  const addTermTab = () => {
    if (termTabs.length >= 3) return
    const id = nextTabIdRef.current++
    setTermTabs((prev) => [
      ...prev,
      { id, label: `Terminal ${id}`, entries: [initialTerminalBanner(requiredCtx)], history: [] },
    ])
    setActiveTermId(id)
    setPane('term')
    setTimeout(() => termInputRef.current?.focus(), 0)
  }

  const closeTermTab = (id: number) => {
    if (termTabs.length <= 1) return
    const remaining = termTabs.filter((t) => t.id !== id)
    setTermTabs(remaining)
    if (activeTermId === id) setActiveTermId(remaining[0]!.id)
  }

  /** 상태 기반 채점 결과를 동기화해 어떤 방식(명령형/YAML/edit)으로 풀어도 답안을 자동 기록한다. */
  const syncAnswerFromCluster = (lastRawCmd?: string) => {
    const evaluated = evaluateClusterState(clusterRef.current, question, value)
    if (mode === 'practice' && evaluated.stateGraded && evaluated.passed) {
      setStateChecks(evaluated.checks)
    }
    if (evaluated.passed && evaluated.canonicalAnswer) {
      onChange(evaluated.canonicalAnswer)
      return evaluated
    }
    if (
      lastRawCmd &&
      (question.type === 'cli-command' || question.type === 'short-answer') &&
      !/^(?:clear|help|ls|cd|pwd|cat|grep|vi|vim|nano|alias|export|env|kubectl\s+config|k\s+config)\b/.test(lastRawCmd.trim())
    ) {
      onChange(lastRawCmd.trim())
    }
    return evaluated
  }

  const openFileInEditor = (req: EditorOpenRequest) => {
    setEditorPath(req.path)
    setEditorText(req.content)
    setEditorMode(req.mode)
    setK8sEditTarget(req.k8sTarget)
    setEditorDirty(false)
    setYamlMode('editor')
    setPane('vim')
    setMobilePane('desktop')
  }

  const runShell = (raw: string) => {
    const cmd = raw.trim()
    const usedCtx = clusterRef.current.context
    if (!cmd) {
      appendEntry('', '', 'normal', usedCtx)
      return
    }
    setHistPos(-1)

    const res = runClusterShell(clusterRef.current, cmd)
    setClusterTick((n) => n + 1)

    if (res.clear) {
      clearActiveTerm()
      return
    }

    const isKubeCmd = /^(?:sudo\s+)?(?:kubectl|k|helm)\b/.test(cmd) && !/config\s+use-context/.test(cmd)
    const needsCtxWarn = isKubeCmd && usedCtx !== requiredCtx
    const warnLine = needsCtxWarn
      ? `[주의] 현재 컨텍스트("${usedCtx}")가 지정 컨텍스트("${requiredCtx}")와 다릅니다.\n`
      : ''

    appendEntry(cmd, `${warnLine}${res.output}`, needsCtxWarn && res.tone === 'ok' ? 'warn' : res.tone, usedCtx, cmd)

    if (res.openEditor) {
      openFileInEditor(res.openEditor)
      return
    }

    if (editorMode === 'file' && clusterRef.current.files[editorPath] !== undefined && !editorDirty) {
      setEditorText(clusterRef.current.files[editorPath]!)
    }

    const evaluated = syncAnswerFromCluster(cmd)
    if (mode === 'practice' && evaluated.stateGraded && evaluated.passed && res.tone !== 'err') {
      appendEntry('', '✓ 클러스터 상태 검증 통과 — 상단 채점 제출 버튼으로 기록할 수 있습니다.', 'ok', clusterRef.current.context)
    }
  }

  const saveEditor = (applyAfter = false) => {
    const c = clusterRef.current
    if (editorMode === 'k8s-edit' && k8sEditTarget) {
      const res = applyYamlToCluster(c, editorText, k8sEditTarget.namespace)
      setClusterTick((n) => n + 1)
      setEditorDirty(false)
      setPane('term')
      appendEntry(`:wq (kubectl edit ${k8sEditTarget.kind.toLowerCase()}/${k8sEditTarget.name})`, res.output, res.tone, c.context)
      syncAnswerFromCluster()
      setTimeout(() => termInputRef.current?.focus(), 0)
      return
    }

    c.files[editorPath] = editorText
    setEditorDirty(false)
    setClusterTick((n) => n + 1)

    if (isYaml && question.code && editorPath === '/home/candidate/manifest.yaml') {
      onChange(extractYamlAnswers(editorText, question.code.content))
    }

    if (applyAfter) {
      setPane('term')
      runShell(`kubectl apply -f ${editorPath}`)
      setTimeout(() => termInputRef.current?.focus(), 0)
    } else {
      appendEntry(`:w ${editorPath}`, `"${editorPath}" ${editorText.split('\n').length}L written`, 'ok', c.context)
      syncAnswerFromCluster()
    }
  }

  const quitEditorWithoutSaving = () => {
    setEditorDirty(false)
    if (editorMode === 'file' && clusterRef.current.files[editorPath] !== undefined) {
      setEditorText(clusterRef.current.files[editorPath]!)
    }
    setPane('term')
    appendEntry(':q!', '저장하지 않고 에디터를 닫았습니다.', 'normal', clusterRef.current.context)
    setTimeout(() => termInputRef.current?.focus(), 0)
  }

  const resetCluster = () => {
    clusterRef.current = onResetExternalCluster
      ? onResetExternalCluster()
      : seedClusterForQuestion(question, isYaml ? '' : value)
    setClusterTick((n) => n + 1)
    setStateChecks(null)
    if (isYaml) {
      setEditorPath('/home/candidate/manifest.yaml')
      setEditorMode('file')
      setEditorText(clusterRef.current.files['/home/candidate/manifest.yaml'] ?? '')
      setEditorDirty(false)
      onChange('')
    }
    setTermTabs([
      {
        id: 1,
        label: 'Terminal 1',
        entries: [
          {
            id: nextEntryIdRef.current++,
            context: 'default',
            command: '',
            output: '클러스터와 파일시스템이 초기 상태로 재설정되었습니다 (0.01s).',
            tone: 'ok',
          },
        ],
        history: [],
      },
    ])
    setActiveTermId(1)
    setPane('term')
    setTimeout(() => termInputRef.current?.focus(), 0)
  }

  const runStateCheck = () => {
    const evaluated = evaluateClusterState(clusterRef.current, question, value)
    setStateChecks(evaluated.checks)
    setMobilePane('task')
    if (evaluated.passed && evaluated.canonicalAnswer) {
      onChange(evaluated.canonicalAnswer)
    }
  }

  const handleTermKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      setTermInput((cur) => completeClusterCommand(cur, clusterRef.current) ?? completeCkaCommand(cur, question))
      return
    }
    if (e.key === 'ArrowUp' && activeTab.history.length > 0) {
      e.preventDefault()
      const next = histPos < 0 ? activeTab.history.length - 1 : Math.max(0, histPos - 1)
      setHistPos(next)
      setTermInput(activeTab.history[next] ?? '')
      return
    }
    if (e.key === 'ArrowDown' && activeTab.history.length > 0) {
      e.preventDefault()
      if (histPos < 0) return
      const next = histPos + 1
      if (next >= activeTab.history.length) {
        setHistPos(-1)
        setTermInput('')
      } else {
        setHistPos(next)
        setTermInput(activeTab.history[next] ?? '')
      }
      return
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault()
      clearActiveTerm()
      return
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault()
      appendEntry(`${termInput}^C`, '', 'normal', clusterRef.current.context)
      setTermInput('')
      setHistPos(-1)
      return
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'u') {
      e.preventDefault()
      setTermInput('')
    }
  }

  const handleEditorChange = (nextText: string) => {
    setEditorText(nextText)
    setEditorDirty(true)
    if (isYaml && question.code && editorPath === '/home/candidate/manifest.yaml') {
      clusterRef.current.files[editorPath] = nextText
      onChange(extractYamlAnswers(nextText, question.code.content))
    }
  }

  const handleEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      const el = e.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd
      const updated = editorText.slice(0, start) + '  ' + editorText.slice(end)
      handleEditorChange(updated)
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2
      })
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      saveEditor(editorMode === 'k8s-edit')
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      saveEditor(true)
    }
  }

  const blankCells = useMemo(() => splitBlanks(value, labels.length), [value, labels.length])
  const updateBlankCell = (index: number, nextCell: string) => {
    const nextJoined = joinBlanks(blankCells.map((c, i) => (i === index ? nextCell : c)))
    onChange(nextJoined)
    if (isYaml) {
      const nextYaml = buildYamlEditorText(question, nextJoined)
      clusterRef.current.files['/home/candidate/manifest.yaml'] = nextYaml
      if (editorPath === '/home/candidate/manifest.yaml') setEditorText(nextYaml)
    }
  }

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500)
  }

  const lineCount = Math.max(1, editorText.split('\n').length)
  const catLabel = CATEGORY_BY_ID[question.category]?.label ?? 'CKA'
  const subLabel = SUBCATEGORY_LABELS[question.subcategory] ?? ''

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#FAFBFD] text-slate-900 dark:bg-[#0B0E14] dark:text-slate-100">
      {/* 1. 단일 44px PSI Bridge 상단 시험 바 (대기업 Pro 툴 스타일) */}
      <header className="z-30 flex h-11 shrink-0 items-center justify-between gap-1 border-b border-slate-200/90 bg-white/95 px-2 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#111620] sm:gap-2 md:px-3.5">
        <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={topBar.onExit}
            aria-label="대시보드로 나가기"
            className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-[12.5px] font-medium whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100 sm:px-2"
          >
            <ArrowLeft size={15} aria-hidden />
            <span className="hidden sm:inline">나가기</span>
          </button>

          <span className="hidden h-4 w-px bg-slate-200 dark:bg-white/[0.08] sm:inline-block" aria-hidden />

          {/* Question X of N 드롭다운 */}
          <div className="relative shrink-0" ref={navRef}>
            <button
              type="button"
              aria-expanded={showNav}
              onClick={() => setShowNav((s) => !s)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200/90 bg-slate-50/80 px-2 text-[12px] font-semibold whitespace-nowrap text-slate-800 tabular-nums transition-colors hover:bg-slate-100 dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.08] sm:gap-1.5 sm:px-2.5 sm:text-[12.5px]"
            >
              <span>
                <span className="hidden sm:inline">Question </span>
                {topBar.index + 1}/{topBar.total}
              </span>
              <ChevronDown size={13} aria-hidden className={cx('text-slate-400 transition-transform', showNav && 'rotate-180')} />
            </button>

            {showNav && (
              <div className="absolute top-10 left-0 z-40 w-[min(340px,calc(100vw-24px))] rounded-xl border border-slate-200 bg-white p-3 shadow-[0_16px_48px_rgba(0,0,0,0.16)] dark:border-white/[0.1] dark:bg-[#141A26] dark:shadow-[0_20px_56px_rgba(0,0,0,0.6)]">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">전체 문항 ({topBar.total})</span>
                  <span className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1"><span className="size-1.5 rounded-full bg-emerald-500" />완료</span>
                    <span className="inline-flex items-center gap-1"><span className="size-1.5 rounded-full bg-amber-400" />Flag</span>
                  </span>
                </div>
                <div className="grid max-h-60 grid-cols-6 gap-1.5 overflow-y-auto pr-0.5">
                  {topBar.items.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      title={`${i + 1}. ${item.title}`}
                      onClick={() => {
                        topBar.onSelectIndex(i)
                        setShowNav(false)
                      }}
                      className={cx(
                        'relative flex h-9 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-colors',
                        i === topBar.index
                          ? 'border-blue-500 bg-blue-600 text-white shadow-xs'
                          : item.wrong
                            ? 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                            : item.solved
                              ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-white/[0.08]',
                      )}
                    >
                      {i + 1}
                      {item.flagged && (
                        <span className="absolute top-1 right-1 size-1.5 rounded-full bg-amber-400" aria-hidden />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {topBar.weightLabel && (
            <span className="hidden rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-500 tabular-nums dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-slate-400 lg:inline-flex">
              {topBar.weightLabel}
            </span>
          )}
        </div>

        {/* 중앙: 모의고사 타이머 또는 연습모드 필터 버튼 */}
        <div className="flex items-center gap-2">
          {topBar.timerNode}
          {topBar.filterTrigger}
        </div>

        {/* 우측: 테마 · Flag · Reset · Check · Primary CTA */}
        <div className="flex items-center gap-1.5">
          {topBar.themeToggle && (
            <button
              type="button"
              onClick={topBar.themeToggle.toggle}
              aria-label={topBar.themeToggle.dark ? '라이트 모드로 전환' : '다크 모드로 전환'}
              className="hidden h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100 sm:inline-flex"
            >
              {topBar.themeToggle.dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
            </button>
          )}

          {topBar.onToggleFlag && (
            <button
              type="button"
              aria-pressed={topBar.flagged}
              onClick={topBar.onToggleFlag}
              title={mode === 'mock' ? '다시 확인 표시 (Alt+F)' : '북마크'}
              className={cx(
                'inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors',
                topBar.flagged
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-600 dark:text-amber-300'
                  : 'border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-white/[0.07]',
              )}
            >
              <Flag size={13} aria-hidden className={cx(topBar.flagged && 'fill-current')} />
              <span className="hidden md:inline">{topBar.flagLabel ?? 'Flag'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={resetCluster}
            title="클러스터·파일시스템 초기 상태로 재설정 (0.01s)"
            className="hidden h-8 items-center gap-1 rounded-md border border-slate-200/90 bg-white px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-white/[0.07] sm:inline-flex"
          >
            <RotateCcw size={13} aria-hidden />
            <span className="hidden lg:inline">Reset</span>
          </button>

          {mode === 'practice' && !graded && (
            <button
              type="button"
              onClick={runStateCheck}
              title="현재 클러스터 상태 점검 (Check)"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-blue-500/35 bg-blue-500/10 px-2 text-xs font-semibold whitespace-nowrap text-blue-600 transition-colors hover:bg-blue-500/18 dark:text-blue-300 sm:px-2.5"
            >
              <CheckCircle2 size={13} aria-hidden />
              <span>Check</span>
            </button>
          )}

          <button
            type="button"
            disabled={topBar.primaryDisabled}
            onClick={topBar.onPrimaryAction}
            className="inline-flex h-8 shrink-0 items-center rounded-md bg-blue-600 px-2.5 text-xs font-semibold whitespace-nowrap text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-colors hover:bg-blue-500 disabled:opacity-50 sm:px-3"
          >
            {topBar.primaryActionLabel}
          </button>
        </div>
      </header>

      {/* 모바일 전용 2탭 스위처 (문제 지문 / 터미널 · 에디터) */}
      <div className="grid h-10 shrink-0 grid-cols-2 border-b border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#0E131C] md:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('task')}
          className={cx(
            'rounded-md text-xs font-semibold transition-colors',
            mobilePane === 'task'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-white/[0.1] dark:text-white'
              : 'text-slate-500 dark:text-slate-400',
          )}
        >
          문제 지문
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('desktop')}
          className={cx(
            'rounded-md text-xs font-semibold transition-colors',
            mobilePane === 'desktop'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-white/[0.1] dark:text-white'
              : 'text-slate-500 dark:text-slate-400',
          )}
        >
          터미널 · 에디터
        </button>
      </div>

      {/* 2. 메인 좌우 2분할 (드래그 리사이즈) */}
      <div ref={bodyRef} className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* 좌측: 차분한 PSI 문제 시트 */}
        <section
          aria-label="문제 지문"
          style={{ width: undefined }}
          className={cx(
            'flex min-h-0 flex-col border-slate-200/90 bg-[#FAFBFD] dark:border-white/[0.08] dark:bg-[#0F131B] md:shrink-0 md:border-r',
            mobilePane === 'task' ? 'flex w-full' : 'hidden md:flex',
          )}
          data-left-pane
        >
          {/* 데스크톱에서만 inline width 적용 */}
          <style>{`@media (min-width: 768px) { [data-left-pane] { width: ${leftPct}%; } }`}</style>

          {/* 1줄 컨텍스트 전환 바 */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-100/75 px-4 py-2 dark:border-white/[0.07] dark:bg-[#0B0F17]">
            <code className="min-w-0 truncate font-mono text-[11.5px] font-medium text-blue-700 dark:text-sky-300">
              kubectl config use-context {requiredCtx}
            </code>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => copyText('ctx', `kubectl config use-context ${requiredCtx}`)}
                aria-label="컨텍스트 명령 복사"
                className="inline-flex h-6 items-center gap-1 rounded border border-slate-300/80 bg-white px-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
              >
                {copiedId === 'ctx' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPane('term')
                  setMobilePane('desktop')
                  runShell(`kubectl config use-context ${requiredCtx}`)
                  setTimeout(() => termInputRef.current?.focus(), 0)
                }}
                className={cx(
                  'inline-flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors',
                  ctxMatched
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300/90 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.12]',
                )}
              >
                {ctxMatched ? '활성 ✓' : '전환'}
              </button>
            </div>
          </div>

          {/* 지문 본문 (중첩 카드 없이 여유 있는 읽기 공간) */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <div className="mb-1.5 flex items-center gap-2 text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              <span>{catLabel}</span>
              {subLabel && (
                <>
                  <span aria-hidden>·</span>
                  <span>{subLabel}</span>
                </>
              )}
            </div>

            <h1 className="mb-4 text-[17px] leading-snug font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-50">
              {question.title}
            </h1>

            <div className="text-[14px] leading-[1.75] text-slate-700 dark:text-slate-300">
              <PromptRenderer text={question.prompt} />
            </div>

            {/* 단답형 문항일 때만 깔끔한 인라인 답안 입력란 제공 */}
            {isShort && !graded && (
              <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-white/[0.07]">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  최종 답안
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="터미널에서 확인한 값이나 명령을 입력"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-[13px] text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/[0.12] dark:bg-[#0B0E14] dark:text-slate-100"
                  />
                </label>
              </div>
            )}

            {/* Check 버튼 클릭 시에만 펼쳐지는 상태 점검 결과 */}
            {mode === 'practice' && stateChecks && (
              <div className="mt-5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-white/[0.08] dark:bg-[#131926]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">클러스터 상태 점검 결과</span>
                  <button
                    type="button"
                    onClick={() => setStateChecks(null)}
                    aria-label="점검 결과 닫기"
                    className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X size={13} />
                  </button>
                </div>
                <ul className="space-y-1.5">
                  {stateChecks.map((chk, idx) => (
                    <li
                      key={idx}
                      className={cx(
                        'flex items-start gap-2 text-xs leading-relaxed',
                        chk.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {chk.ok ? (
                        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                      ) : (
                        <XCircle size={14} className="mt-0.5 shrink-0" />
                      )}
                      <span>{chk.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 힌트 / 채점 결과 / 해설 슬롯 */}
            {leftExtras && <div className="mt-5 space-y-4">{leftExtras}</div>}
          </div>

          {/* 좌측 하단 고정 네비게이션 */}
          <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t border-slate-200/80 bg-white/80 px-3.5 dark:border-white/[0.07] dark:bg-[#0D1119]">
            <button
              type="button"
              disabled={!topBar.canPrev}
              onClick={topBar.onPrev}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
            >
              <ChevronLeft size={14} aria-hidden />
              이전
            </button>

            <div className="flex items-center gap-1.5">{footerCenter}</div>

            <button
              type="button"
              disabled={!topBar.canNext}
              onClick={topBar.onNext}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
            >
              다음
              <ChevronRight size={14} aria-hidden />
            </button>
          </footer>
        </section>

        {/* 드래그 리사이저 핸들 */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="좌우 패널 너비 조절"
          onMouseDown={() => setDragging(true)}
          onDoubleClick={() => setLeftPct(35)}
          title="드래그해 너비 조절 (더블클릭 초기화)"
          className={cx(
            'z-10 -mx-[2px] hidden w-[5px] shrink-0 cursor-col-resize transition-colors md:block',
            dragging ? 'bg-blue-500/60' : 'hover:bg-blue-500/40',
          )}
        />

        {/* 우측: XFCE 프로 데스크톱 워크스페이스 (항상 집중도 높은 다크 옵시디언) */}
        <section
          aria-label="리눅스 터미널 및 에디터"
          className={cx(
            'min-h-0 min-w-0 flex-1 flex-col bg-[#090C12] text-slate-100',
            mobilePane === 'desktop' ? 'flex' : 'hidden md:flex',
          )}
        >
          {/* 36px XFCE 창 탭바 */}
          <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#121722] px-2">
            <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
              {termTabs.map((t) => {
                const isActive = pane === 'term' && activeTab.id === t.id
                return (
                  <div
                    key={t.id}
                    className={cx(
                      'group inline-flex h-7 shrink-0 items-center rounded-md border text-[12px] transition-colors',
                      isActive
                        ? 'border-white/[0.12] bg-[#090C12] font-semibold text-white'
                        : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-200',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTermId(t.id)
                        setPane('term')
                        setTimeout(() => termInputRef.current?.focus(), 0)
                      }}
                      className="inline-flex h-full items-center gap-1.5 px-2.5"
                    >
                      <Terminal size={12} aria-hidden className={isActive ? 'text-emerald-400' : 'text-slate-500'} />
                      <span>{t.label}</span>
                    </button>
                    {termTabs.length > 1 && (
                      <button
                        type="button"
                        aria-label={`${t.label} 닫기`}
                        onClick={() => closeTermTab(t.id)}
                        className="mr-1 rounded p-0.5 text-slate-500 hover:bg-white/10 hover:text-slate-200"
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                )
              })}

              {termTabs.length < 3 && (
                <button
                  type="button"
                  onClick={addTermTab}
                  title="새 터미널 탭 열기"
                  aria-label="새 터미널 탭 열기"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-100"
                >
                  <Plus size={13} aria-hidden />
                </button>
              )}

              <span className="mx-1 h-3.5 w-px shrink-0 bg-white/[0.08]" aria-hidden />

              <button
                type="button"
                onClick={() => setPane('vim')}
                className={cx(
                  'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[12px] transition-colors',
                  pane === 'vim'
                    ? 'border-white/[0.12] bg-[#090C12] font-semibold text-white'
                    : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-200',
                )}
              >
                <FileCode2 size={12} aria-hidden className={pane === 'vim' ? 'text-sky-400' : 'text-slate-500'} />
                <span>vi / Editor</span>
                {editorDirty && <span className="size-1.5 rounded-full bg-amber-400" aria-label="저장 안 됨" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPane('docs')
                  setTimeout(() => docSearchRef.current?.focus(), 0)
                }}
                className={cx(
                  'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[12px] transition-colors',
                  pane === 'docs'
                    ? 'border-white/[0.12] bg-[#090C12] font-semibold text-white'
                    : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-200',
                )}
              >
                <BookOpenText size={12} aria-hidden className={pane === 'docs' ? 'text-blue-400' : 'text-slate-500'} />
                <span>kubernetes.io</span>
                <kbd className="hidden rounded border border-white/[0.1] bg-white/[0.04] px-1 font-mono text-[10px] text-slate-400 lg:inline">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* 우측 클러스터 상태 요약 */}
            <div className="hidden shrink-0 items-center gap-2 font-mono text-[11px] text-slate-500 sm:flex">
              <span
                className={cx(
                  'rounded px-1.5 py-0.5',
                  ctxMatched ? 'bg-emerald-500/12 text-emerald-300' : 'bg-blue-500/12 text-blue-300',
                )}
              >
                {ctx}
              </span>
              <span className="hidden lg:inline">{cluster.clusterVersion} · {cluster.objects.length} objs</span>
            </div>
          </div>

          {/* 2-A. 진짜 인라인 TTY 터미널 캔버스 */}
          {pane === 'term' && (
            <div
              ref={logRef}
              onClick={() => {
                // 텍스트를 드래그해 복사하는 중에는 강제로 포커스를 빼앗지 않는다.
                if (!window.getSelection()?.toString()) termInputRef.current?.focus()
              }}
              className="min-h-0 flex-1 cursor-text overflow-y-auto bg-[#090C12] px-4 py-3.5 font-mono text-[13px] leading-[1.65] text-slate-200"
            >
              <div className="space-y-2">
                {activeTab.entries.map((entry) => (
                  <div key={entry.id}>
                    {entry.command && (
                      <div className="flex flex-wrap items-baseline gap-1.5 break-all">
                        <span className="select-none">
                          <span className="font-semibold text-emerald-400">candidate@{entry.context}</span>
                          <span className="text-slate-500">:</span>
                          <span className="font-semibold text-sky-400">{shortCwd(cwd)}</span>
                          <span className="text-slate-400">$</span>
                        </span>
                        <span className="text-white">{entry.command}</span>
                      </div>
                    )}
                    {entry.output && (
                      <pre
                        className={cx(
                          'mt-0.5 whitespace-pre-wrap break-words font-mono text-[12.5px] leading-[1.6]',
                          entry.tone === 'ok' && 'text-emerald-300',
                          entry.tone === 'err' && 'text-rose-300',
                          entry.tone === 'warn' && 'text-amber-300',
                          entry.tone === 'normal' && (entry.command ? 'text-slate-300' : 'text-slate-500'),
                        )}
                      >
                        {entry.output}
                      </pre>
                    )}
                  </div>
                ))}

                {/* 마지막 출력 바로 아래 인라인 프롬프트 (분리된 폼 입력창·버튼 제거) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const next = termInput
                    setTermInput('')
                    runShell(next)
                  }}
                  className="flex items-center gap-1.5 pt-0.5"
                >
                  <span className="shrink-0 select-none">
                    <span className="font-semibold text-emerald-400">candidate@{ctx}</span>
                    <span className="text-slate-500">:</span>
                    <span className="font-semibold text-sky-400">{shortCwd(cwd)}</span>
                    <span className="text-slate-400">$</span>
                  </span>
                  <input
                    ref={termInputRef}
                    type="text"
                    value={termInput}
                    onChange={(e) => setTermInput(e.target.value)}
                    onKeyDown={handleTermKey}
                    aria-label="CKA 가상 터미널 명령 입력"
                    placeholder=""
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-white caret-emerald-400 outline-none"
                  />
                </form>
              </div>
            </div>
          )}

          {/* 2-B. 풀스크린 Vim / kubectl edit 에디터 */}
          {pane === 'vim' && (
            <div className="flex min-h-0 flex-1 flex-col bg-[#0B0F17]">
              {/* 파일 전환 스트립 (파일 모드일 때만 깔끔하게 표시) */}
              {editorMode === 'file' && vfsFiles.length > 0 && (
                <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-[#0F141E] px-3 py-1.5">
                  {vfsFiles.slice(0, 6).map((f) => {
                    const activeFile = editorPath === f
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          setEditorPath(f)
                          setEditorText(clusterRef.current.files[f] ?? '')
                          setEditorDirty(false)
                        }}
                        className={cx(
                          'shrink-0 rounded px-2 py-0.5 font-mono text-[11px] transition-colors',
                          activeFile
                            ? 'bg-blue-500/20 text-sky-300 ring-1 ring-blue-500/40'
                            : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200',
                        )}
                      >
                        {f.replace('/home/candidate/', '~/')}
                      </button>
                    )
                  })}
                </div>
              )}

              {yamlMode === 'blanks' && isYaml && labels.length > 0 ? (
                <div className="min-h-0 flex-1 overflow-y-auto p-5">
                  <div className="mx-auto max-w-xl space-y-3">
                    <p className="text-xs text-slate-400">
                      YAML의 핵심 빈칸만 빠르게 채울 수 있습니다. 입력 내용은 <code className="text-sky-300">~/manifest.yaml</code>과 실시간 동기화됩니다.
                    </p>
                    {labels.map((label, idx) => (
                      <label key={label} className="block">
                        <span className="mb-1 block font-mono text-xs text-slate-300">{label}</span>
                        <input
                          type="text"
                          value={blankCells[idx] ?? ''}
                          onChange={(e) => updateBlankCell(idx, e.target.value)}
                          spellCheck={false}
                          autoComplete="off"
                          className="h-9 w-full rounded-lg border border-white/[0.12] bg-[#090C12] px-3 font-mono text-[13px] text-white outline-none focus:border-blue-500"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 overflow-hidden">
                  <div
                    ref={vimGutterRef}
                    aria-hidden
                    className="w-10 shrink-0 select-none overflow-hidden border-r border-white/[0.06] bg-[#090C12] py-3 pr-2.5 text-right font-mono text-[12px] leading-[1.65] text-slate-600"
                  >
                    {Array.from({ length: lineCount }, (_, i) => (
                      <div key={i}>{i + 1}</div>
                    ))}
                  </div>
                  <textarea
                    value={editorText}
                    onChange={(e) => handleEditorChange(e.target.value)}
                    onKeyDown={handleEditorKey}
                    onScroll={(e) => {
                      if (vimGutterRef.current) vimGutterRef.current.scrollTop = e.currentTarget.scrollTop
                    }}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    aria-label="YAML 및 vi 파일 에디터"
                    className="min-h-0 flex-1 resize-none bg-[#0B0F17] px-3.5 py-3 font-mono text-[13px] leading-[1.65] text-slate-100 outline-none"
                  />
                </div>
              )}

              {/* Vim 하단 상태바 */}
              <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] bg-[#121825] px-3 font-mono text-[11.5px] text-slate-400">
                <div className="flex min-w-0 items-center gap-2.5 truncate">
                  <span className="font-semibold text-emerald-400">-- INSERT --</span>
                  <span className="truncate text-slate-300">
                    {editorMode === 'k8s-edit' && k8sEditTarget
                      ? `kubectl edit ${k8sEditTarget.kind.toLowerCase()}/${k8sEditTarget.name}`
                      : editorPath}
                  </span>
                  <span className="hidden text-slate-500 sm:inline">{lineCount}L</span>
                  {yamlLint.valid ? (
                    <span className="hidden text-emerald-400/90 lg:inline">YAML OK</span>
                  ) : (
                    <span className="truncate text-amber-300">{yamlLint.message}</span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isYaml && labels.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setYamlMode((m) => (m === 'editor' ? 'blanks' : 'editor'))}
                      className="h-6 rounded border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] text-slate-300 hover:bg-white/[0.1]"
                    >
                      {yamlMode === 'editor' ? '빈칸 모드' : '전체 YAML'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={quitEditorWithoutSaving}
                    className="h-6 rounded border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] text-slate-300 hover:bg-white/[0.1]"
                  >
                    :q!
                  </button>
                  <button
                    type="button"
                    onClick={() => saveEditor(false)}
                    title="Ctrl+S"
                    className="h-6 rounded border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] text-slate-200 hover:bg-white/[0.1]"
                  >
                    :w
                  </button>
                  <button
                    type="button"
                    onClick={() => saveEditor(true)}
                    title="Ctrl+Enter"
                    className="h-6 rounded bg-blue-600 px-2.5 text-[11px] font-semibold text-white hover:bg-blue-500"
                  >
                    :wq + apply
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2-C. 내장 kubernetes.io 공식 문서 브라우저 탭 (PSI Firefox 재현) */}
          {pane === 'docs' && (
            <div className="flex min-h-0 flex-1 flex-col bg-[#0D1119]">
              <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.08] bg-[#121825] px-3 py-2">
                <span className="hidden rounded border border-white/[0.08] bg-[#090C12] px-2 py-1 font-mono text-[11px] text-sky-400 sm:inline">
                  https://kubernetes.io/docs/
                </span>
                <div className="relative flex-1">
                  <Search size={13} aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-500" />
                  <input
                    ref={docSearchRef}
                    type="search"
                    value={docQuery}
                    onChange={(e) => setDocQuery(e.target.value)}
                    placeholder="공식 문서·YAML 템플릿 검색 (예: rbac, networkpolicy, etcd, gateway, logs)"
                    className="h-8 w-full rounded-md border border-white/[0.1] bg-[#090C12] pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5">
                {snippets.map((snip) => {
                  const singleLine = !snip.code.includes('\n')
                  return (
                    <article
                      key={snip.id}
                      className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#121824]"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-xs font-semibold text-slate-100">{snip.title}</h3>
                          <span className="text-[11px] text-slate-400">{snip.category}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {singleLine && (
                            <button
                              type="button"
                              onClick={() => {
                                setPane('term')
                                setTermInput(snip.code)
                                setTimeout(() => termInputRef.current?.focus(), 0)
                              }}
                              className="h-6 rounded border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] text-slate-300 hover:bg-white/[0.1]"
                            >
                              터미널에 붙여넣기
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => copyText(snip.id, snip.code)}
                            className="inline-flex h-6 items-center gap-1 rounded border border-white/[0.1] bg-white/[0.04] px-2 text-[11px] text-slate-200 hover:bg-white/[0.1]"
                          >
                            {copiedId === snip.id ? (
                              <>
                                <Check size={11} className="text-emerald-400" />
                                복사됨
                              </>
                            ) : (
                              <>
                                <Copy size={11} />
                                복사
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                      <pre className="overflow-x-auto bg-[#090C12] px-3 py-2.5 font-mono text-[12px] leading-[1.6] text-slate-300">
                        {snip.code}
                      </pre>
                    </article>
                  )
                })}
                {snippets.length === 0 && (
                  <p className="py-8 text-center text-xs text-slate-500">일치하는 Kubernetes 문서 스니펫이 없습니다.</p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* 연습모드 필터 슬라이드오버 드로어 등 오버레이 슬롯 */}
        {drawerOverlay}
      </div>
    </div>
  )
}
