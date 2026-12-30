import {
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileCode2,
  Flag,
  Play,
  RotateCcw,
  Save,
  Search,
  Terminal,
  XCircle,
} from 'lucide-react'
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { blankLabels, isBlankType, joinBlanks, splitBlanks } from '../lib/blanks.ts'
import {
  buildYamlEditorText,
  clusterContextOf,
  completeCkaCommand,
  EXTERNAL_LABS,
  extractChecklist,
  extractYamlAnswers,
  lintYamlEditor,
  searchCkaSnippets,
  type TerminalEntry,
} from '../lib/ckaSim.ts'
import {
  editableClusterFiles,
  evaluateClusterState,
  seedClusterForQuestion,
  type StateCheckItem,
} from '../lib/k8sScenarios.ts'
import { applyYamlToCluster, type EditorOpenRequest, runClusterShell } from '../lib/k8sShell.ts'
import type { Question } from '../types/exam.ts'
import { CodeBlock } from './CodeBlock.tsx'
import { PromptRenderer } from './PromptRenderer.tsx'
import { cx } from './ui.tsx'

type WsTab = 'term' | 'yaml' | 'docs'

export interface CkaExamMeta {
  index: number
  total: number
  points: number
  flagged: boolean
  onToggleFlag: () => void
  onPrev: () => void
  onNext: () => void
  onSubmit: () => void
}

function shortCwd(cwd: string): string {
  return cwd === '/home/candidate' ? '~' : cwd.startsWith('/home/candidate/') ? `~/${cwd.slice(16)}` : cwd
}

/**
 * PSI Bridge / killer.sh / KodeKloud 스타일의 CKA 좌우 분할 시험·실습 워크스페이스.
 * 브라우저 메모리 안에서 실제 VFS(ls/cat/grep/vi/>/|)와 인메모리 Kubernetes API 상태 머신,
 * `kubectl edit` / `apply -f` / `rollout` / `etcdctl` / `kubeadm` / `systemctl` / 상태 기반 채점을 0원으로 구동한다.
 */
export function CkaWorkspace({
  question,
  value,
  onChange,
  mode,
  examMeta,
  onSubmitAnswer,
}: {
  question: Question
  value: string
  onChange: (value: string) => void
  mode: 'mock' | 'practice'
  examMeta?: CkaExamMeta
  onSubmitAnswer?: () => void
}) {
  const isYaml = isBlankType(question.type) && Boolean(question.code)
  const isShort = question.type === 'short-answer'
  const requiredCtx = clusterContextOf(question)
  const checklist = useMemo(() => extractChecklist(question.prompt), [question.prompt])
  const labels = useMemo(
    () => (isYaml && question.code ? blankLabels(question.code.content) : []),
    [isYaml, question.code],
  )

  const clusterRef = useRef(seedClusterForQuestion(question, value))
  const [clusterTick, setClusterTick] = useState(0)
  const [tab, setTab] = useState<WsTab>(() => (isYaml ? 'yaml' : 'term'))
  const [yamlMode, setYamlMode] = useState<'editor' | 'blanks'>('editor')
  const [checked, setChecked] = useState<Record<number, boolean>>({})
  const [termInput, setTermInput] = useState('')
  const [cmdHistory, setCmdHistory] = useState<string[]>([])
  const [histPos, setHistPos] = useState(-1)
  const [entries, setEntries] = useState<TerminalEntry[]>(() => [
    {
      id: 0,
      context: 'default',
      command: '',
      output: `Nody Pass In-Memory K8s Cluster Ready (v1.37.2) — alias k=kubectl, $do="--dry-run=client -o yaml"\n실제 파일(ls/cat/grep/vi/>/|)과 kubectl/kubeadm/etcdctl/systemctl/helm이 클러스터 상태에 반영됩니다.\n지정 컨텍스트(${requiredCtx})로 전환한 뒤 작업하세요. (help 입력 시 전체 명령)`,
      tone: 'normal',
    },
  ])

  const initialEditorPath = isYaml ? '/home/candidate/manifest.yaml' : '/etc/kubernetes/manifests/etcd.yaml'
  const [editorPath, setEditorPath] = useState(initialEditorPath)
  const [editorMode, setEditorMode] = useState<'file' | 'k8s-edit'>('file')
  const [k8sEditTarget, setK8sEditTarget] = useState<EditorOpenRequest['k8sTarget']>()
  const [editorText, setEditorText] = useState(() => clusterRef.current.files[initialEditorPath] ?? '')
  const [editorDirty, setEditorDirty] = useState(false)
  const [stateChecks, setStateChecks] = useState<StateCheckItem[] | null>(null)
  const [docQuery, setDocQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const logRef = useRef<HTMLDivElement>(null)
  const termInputRef = useRef<HTMLInputElement>(null)
  const docSearchRef = useRef<HTMLInputElement>(null)
  const nextIdRef = useRef(1)

  const cluster = clusterRef.current
  const ctx = cluster.context
  const cwd = cluster.cwd
  const ctxMatched = ctx === requiredCtx
  const vfsFiles = useMemo(() => editableClusterFiles(clusterRef.current), [clusterTick])
  const yamlLint = useMemo(() => lintYamlEditor(editorText), [editorText])
  const snippets = useMemo(() => searchCkaSnippets(docQuery), [docQuery])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [entries])

  // Ctrl+K / Cmd+K 로 시험 화면 안에서 바로 K8s 공식 스니펫 검색 열기
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setTab('docs')
        setTimeout(() => docSearchRef.current?.focus(), 0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pushLog = (command: string, output: string, tone: TerminalEntry['tone'], usedCtx: string) => {
    setEntries((prev) => [
      ...prev,
      { id: nextIdRef.current++, context: usedCtx, command, output, tone },
    ])
  }

  /** 상태 기반 채점 결과를 동기화해 어떤 풀이 방식(명령형/YAML/edit)이든 정답을 자동 반영한다. */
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
    setTab('yaml')
  }

  const runShell = (raw: string) => {
    const cmd = raw.trim()
    if (!cmd) return
    setCmdHistory((prev) => [...prev, cmd])
    setHistPos(-1)

    const usedCtx = clusterRef.current.context
    const res = runClusterShell(clusterRef.current, cmd)
    setClusterTick((n) => n + 1)

    if (res.clear) {
      setEntries([])
      return
    }

    // 지정 컨텍스트 미전환 경고 안내 (config 전환 명령 제외)
    const isKubeCmd = /^(?:sudo\s+)?(?:kubectl|k|helm)\b/.test(cmd) && !/config\s+use-context/.test(cmd)
    const needsCtxWarn = isKubeCmd && usedCtx !== requiredCtx
    const warnLine = needsCtxWarn
      ? `[주의] 현재 컨텍스트("${usedCtx}")가 지정 컨텍스트("${requiredCtx}")와 다릅니다.\n`
      : ''

    pushLog(cmd, `${warnLine}${res.output}`, needsCtxWarn && res.tone === 'ok' ? 'warn' : res.tone, usedCtx)

    if (res.openEditor) {
      openFileInEditor(res.openEditor)
      return
    }

    // /home/candidate/manifest.yaml이 리다이렉션 등으로 바뀌었으면 에디터도 최신화
    if (editorMode === 'file' && clusterRef.current.files[editorPath] !== undefined && !editorDirty) {
      setEditorText(clusterRef.current.files[editorPath]!)
    }

    const evaluated = syncAnswerFromCluster(cmd)
    if (mode === 'practice' && evaluated.stateGraded && evaluated.passed && res.tone !== 'err') {
      pushLog('', '✓ [클러스터 상태 검증 통과] 모든 요구 조건이 충족되었습니다. 아래 채점 제출로 기록하세요.', 'ok', clusterRef.current.context)
    }
  }

  const saveEditor = (applyAfter = false) => {
    const c = clusterRef.current
    if (editorMode === 'k8s-edit' && k8sEditTarget) {
      const res = applyYamlToCluster(c, editorText, k8sEditTarget.namespace)
      setClusterTick((n) => n + 1)
      setEditorDirty(false)
      setTab('term')
      pushLog(`:wq (kubectl edit ${k8sEditTarget.kind.toLowerCase()}/${k8sEditTarget.name})`, res.output, res.tone, c.context)
      syncAnswerFromCluster()
      return
    }

    c.files[editorPath] = editorText
    setEditorDirty(false)
    setClusterTick((n) => n + 1)

    if (isYaml && question.code && editorPath === '/home/candidate/manifest.yaml') {
      onChange(extractYamlAnswers(editorText, question.code.content))
    }

    if (applyAfter) {
      setTab('term')
      runShell(`kubectl apply -f ${editorPath}`)
    } else {
      pushLog(`:w ${editorPath}`, `"${editorPath}" ${editorText.split('\n').length}L written`, 'ok', c.context)
      syncAnswerFromCluster()
    }
  }

  const resetCluster = () => {
    clusterRef.current = seedClusterForQuestion(question, isYaml ? '' : value)
    setClusterTick((n) => n + 1)
    setStateChecks(null)
    if (isYaml) {
      setEditorPath('/home/candidate/manifest.yaml')
      setEditorMode('file')
      setEditorText(clusterRef.current.files['/home/candidate/manifest.yaml'] ?? '')
      setEditorDirty(false)
      onChange('')
    }
    setEntries([
      {
        id: nextIdRef.current++,
        context: 'default',
        command: '',
        output: `클러스터와 파일시스템을 초기 상태로 재설정했습니다 (0.01초).`,
        tone: 'ok',
      },
    ])
  }

  const runStateCheck = () => {
    const evaluated = evaluateClusterState(clusterRef.current, question, value)
    setStateChecks(evaluated.checks)
    if (evaluated.passed && evaluated.canonicalAnswer) {
      onChange(evaluated.canonicalAnswer)
    }
  }

  const handleTermKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      setTermInput((cur) => completeCkaCommand(cur, question))
      return
    }
    if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
      e.preventDefault()
      const next = histPos < 0 ? cmdHistory.length - 1 : Math.max(0, histPos - 1)
      setHistPos(next)
      setTermInput(cmdHistory[next] ?? '')
      return
    }
    if (e.key === 'ArrowDown' && cmdHistory.length > 0) {
      e.preventDefault()
      if (histPos < 0) return
      const next = histPos + 1
      if (next >= cmdHistory.length) {
        setHistPos(-1)
        setTermInput('')
      } else {
        setHistPos(next)
        setTermInput(cmdHistory[next] ?? '')
      }
      return
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault()
      setEntries([])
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

  const copySnippet = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500)
  }

  const quickCommands = [
    `kubectl config use-context ${requiredCtx}`,
    'k get nodes -o wide',
    'k get pods -A',
    isYaml ? 'vi manifest.yaml' : 'ls -la /etc/kubernetes/manifests',
  ]

  const filledBlanksCount = blankCells.filter((c) => c.trim() !== '').length

  return (
    <div className="overflow-hidden rounded-2xl border border-[#273142] bg-[#0d1117] text-[#edf2f7] shadow-[0_8px_28px_rgba(0,0,0,0.22)]">
      {/* 상단 PSI 스타일 과제 바 */}
      {examMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#273142] bg-[#161d28] px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-[#1b64da]/20 px-2 py-0.5 text-xs font-bold text-[#60a5fa]">
              CKA 실전 클러스터
            </span>
            <span className="text-sm font-bold tabular-nums text-white">
              Task {examMeta.index + 1} / {examMeta.total}
            </span>
            <span className="rounded-md border border-[#2f3b4f] bg-[#131922] px-2 py-0.5 font-mono text-xs font-semibold text-[#a9b4c4] tabular-nums">
              Weight: {Math.round(examMeta.points * 100) / 100}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetCluster}
              title="클러스터와 파일시스템 초기 상태로 리셋"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#38465d] bg-[#131922] px-2.5 text-xs font-semibold text-[#cbd5e1] transition-colors hover:bg-[#1c2533] md:min-h-8"
            >
              <RotateCcw size={13} aria-hidden />
              초기화
            </button>
            <button
              type="button"
              aria-pressed={examMeta.flagged}
              onClick={examMeta.onToggleFlag}
              className={cx(
                'inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors md:min-h-8',
                examMeta.flagged
                  ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#fbbf24]'
                  : 'border-[#38465d] bg-[#131922] text-[#cbd5e1] hover:bg-[#1c2533]',
              )}
            >
              <Flag size={13} aria-hidden className={cx(examMeta.flagged && 'fill-current')} />
              다시 확인
            </button>
          </div>
        </div>
      )}

      {/* 좌우 분할 워크스페이스 */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,39%)_minmax(0,61%)]">
        {/* 좌측: 과제 지시서 + 컨텍스트 전환 + 요구사항 체크리스트 + 상태 점검 */}
        <aside className="flex flex-col gap-3 border-b border-[#273142] bg-[#131922] p-3.5 lg:max-h-[640px] lg:overflow-y-auto lg:border-r lg:border-b-0">
          {/* 필수 컨텍스트 전환 배너 */}
          <div className="rounded-xl border border-[#273142] bg-[#090c10] p-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className="text-[#94a3b8]">지정 클러스터 컨텍스트</span>
              <span
                className={cx(
                  'rounded-md px-1.5 py-0.5',
                  ctxMatched ? 'bg-[#22c55e]/15 text-[#4ade80]' : 'bg-[#f59e0b]/15 text-[#fbbf24]',
                )}
              >
                {ctxMatched ? `${requiredCtx} 활성` : '미전환'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <code className="min-w-0 flex-1 break-all font-mono text-xs font-semibold text-[#93c5fd]">
                kubectl config use-context {requiredCtx}
              </code>
              <button
                type="button"
                onClick={() => {
                  setTab('term')
                  runShell(`kubectl config use-context ${requiredCtx}`)
                }}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-[#38465d] bg-[#161d28] px-2.5 text-xs font-semibold text-[#edf2f7] transition-colors hover:border-[#60a5fa] hover:bg-[#1f2937] md:min-h-7"
              >
                <Play size={11} aria-hidden />
                실행
              </button>
            </div>
          </div>

          {/* 문제 본문 */}
          <div className="space-y-2 text-[13.5px] leading-relaxed text-[#e2e8f0]">
            <PromptRenderer text={question.prompt} />
          </div>

          {/* 체크 가능한 요구사항 목록 */}
          {checklist.length > 1 && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold tracking-wide text-[#7b889b]">
                진행 체크리스트 (클릭해 완료 표시)
              </p>
              <ul className="space-y-1.5">
                {checklist.map((item, idx) => {
                  const done = Boolean(checked[idx])
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        aria-pressed={done}
                        onClick={() => setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className={cx(
                          'flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs leading-relaxed transition-colors',
                          done
                            ? 'border-[#22c55e]/35 bg-[#22c55e]/5 text-[#94a3b8]'
                            : 'border-[#273142] bg-[#0d1117]/60 text-[#cbd5e1] hover:border-[#38465d]',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cx(
                            'mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold',
                            done ? 'border-[#22c55e] bg-[#22c55e] text-[#052e16]' : 'border-[#475569]',
                          )}
                        >
                          {done && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className={cx(done && 'line-through')}>{item}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {question.code && !isYaml && (
            <div className="rounded-xl border border-[#273142] bg-[#090c10] p-1">
              <CodeBlock code={question.code.content} language={question.code.language} />
            </div>
          )}

          {/* KodeKloud 스타일 상태 점검 결과 (연습 모드 전용) */}
          {mode === 'practice' && (
            <div className="rounded-xl border border-[#273142] bg-[#0d1117] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#94a3b8]">클러스터 상태 점검 (Check)</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={resetCluster}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[#38465d] bg-[#161d28] px-2 text-[11px] font-semibold text-[#cbd5e1] hover:text-white md:min-h-6"
                  >
                    <RotateCcw size={11} aria-hidden />
                    초기화
                  </button>
                  <button
                    type="button"
                    onClick={runStateCheck}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md bg-[#1b64da] px-2.5 text-[11px] font-bold text-white hover:bg-[#1552b8] md:min-h-6"
                  >
                    <CheckCircle2 size={12} aria-hidden />
                    상태 확인
                  </button>
                </div>
              </div>
              {stateChecks && (
                <ul className="mt-2 space-y-1 text-xs">
                  {stateChecks.map((item, i) => (
                    <li key={i} className={cx('flex items-center gap-1.5', item.ok ? 'text-[#4ade80]' : 'text-[#fbbf24]')}>
                      {item.ok ? <CheckCircle2 size={13} aria-hidden className="shrink-0" /> : <XCircle size={13} aria-hidden className="shrink-0" />}
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* 현재 저장된 제출 답안 */}
          <div className="rounded-xl border border-[#273142] bg-[#0d1117] px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className="text-[#94a3b8]">현재 제출 답안</span>
              <span className={value.trim() ? 'text-[#4ade80]' : 'text-[#7b889b]'}>
                {isYaml ? `${filledBlanksCount} / ${labels.length} 빈칸` : value.trim() ? '저장됨' : '미작성'}
              </span>
            </div>
            <p className="mt-1 break-all font-mono text-xs text-[#e2e8f0]">
              {value.trim() ? value : '(명령형·YAML apply·kubectl edit 어떤 방식으로 풀어도 클러스터 상태로 자동 기록됩니다)'}
            </p>
          </div>

          {/* 외부 실전 클러스터 바로가기 */}
          <div className="mt-auto space-y-1.5 border-t border-[#273142] pt-2.5">
            <p className="text-[11px] font-semibold text-[#7b889b]">외부 클러스터에서 추가 실습 (새 탭)</p>
            <div className="flex flex-wrap gap-1.5">
              {EXTERNAL_LABS.map((lab) => (
                <a
                  key={lab.url}
                  href={lab.url}
                  target="_blank"
                  rel="noopener"
                  title={lab.note}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#2f3b4f] bg-[#161d28] px-2.5 text-xs font-semibold text-[#93c5fd] transition-colors hover:border-[#60a5fa] hover:text-white md:min-h-7"
                >
                  {lab.label}
                  <ExternalLink size={11} aria-hidden />
                </a>
              ))}
            </div>
          </div>
        </aside>

        {/* 우측: 인메모리 Linux/K8s 터미널 / File·YAML 에디터 / 공식 스니펫 */}
        <section className="flex min-h-[480px] flex-col bg-[#090c10] lg:max-h-[640px]">
          <div
            role="tablist"
            aria-label="CKA 작업 도구"
            className="flex flex-wrap items-center gap-1 border-b border-[#273142] bg-[#161d28] px-2.5 pt-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'term'}
              onClick={() => {
                setTab('term')
                setTimeout(() => termInputRef.current?.focus(), 0)
              }}
              className={cx(
                'inline-flex min-h-10 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 text-xs font-semibold transition-colors md:min-h-8',
                tab === 'term'
                  ? 'relative top-px border-[#273142] bg-[#090c10] text-white'
                  : 'border-transparent text-[#8b96a5] hover:text-white',
              )}
            >
              <Terminal size={13} aria-hidden />
              Terminal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'yaml'}
              onClick={() => setTab('yaml')}
              className={cx(
                'inline-flex min-h-10 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 text-xs font-semibold transition-colors md:min-h-8',
                tab === 'yaml'
                  ? 'relative top-px border-[#273142] bg-[#090c10] text-white'
                  : 'border-transparent text-[#8b96a5] hover:text-white',
              )}
            >
              <FileCode2 size={13} aria-hidden />
              {editorMode === 'k8s-edit' ? `edit: ${editorPath}` : 'YAML / vi Editor'}
              {editorDirty && <span className="size-1.5 rounded-full bg-[#f59e0b]" aria-label="저장되지 않음" />}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'docs'}
              onClick={() => {
                setTab('docs')
                setTimeout(() => docSearchRef.current?.focus(), 0)
              }}
              className={cx(
                'inline-flex min-h-10 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 text-xs font-semibold transition-colors md:min-h-8',
                tab === 'docs'
                  ? 'relative top-px border-[#273142] bg-[#090c10] text-white'
                  : 'border-transparent text-[#8b96a5] hover:text-white',
              )}
            >
              <BookOpenText size={13} aria-hidden />
              K8s 스니펫
              <kbd className="hidden rounded border border-[#38465d] bg-[#131922] px-1 font-mono text-[10px] text-[#94a3b8] sm:inline">
                ⌘K
              </kbd>
            </button>
            <span className="ml-auto hidden pb-1.5 font-mono text-[11px] text-[#64748b] xl:inline">
              {cluster.clusterVersion} · {cluster.objects.length} objs
            </span>
          </div>

          {/* 1) 인메모리 셸 터미널 탭 */}
          {tab === 'term' && (
            <div className="flex min-h-0 flex-1 flex-col">
              {isShort && (
                <div className="border-b border-[#273142] bg-[#111827] px-3 py-2.5">
                  <label className="block text-[11px] font-bold text-[#93c5fd]" htmlFor={`cka-short-${question.id}`}>
                    단답 · 핵심 값 입력 (터미널로 파일·로그를 확인한 뒤 여기에 입력하세요)
                  </label>
                  <input
                    id={`cka-short-${question.id}`}
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing && onSubmitAnswer) {
                        e.preventDefault()
                        onSubmitAnswer()
                      }
                    }}
                    placeholder="답을 입력하세요"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-[#38465d] bg-[#090c10] px-3 font-mono text-sm text-white outline-none focus:border-[#60a5fa] md:min-h-9"
                  />
                </div>
              )}

              <div
                ref={logRef}
                onClick={() => termInputRef.current?.focus()}
                className="min-h-[270px] flex-1 cursor-text overflow-y-auto px-3.5 py-3 font-mono text-[12.5px] leading-relaxed"
              >
                {entries.map((entry) => (
                  <div key={entry.id} className="mb-2.5">
                    {entry.command && (
                      <div className="break-all">
                        <span className="font-bold text-[#4ade80]">candidate@</span>
                        <span className="font-bold text-[#60a5fa]">{entry.context}</span>
                        <span className="font-bold text-[#4ade80]">:~$</span>{' '}
                        <span className="text-white">{entry.command}</span>
                      </div>
                    )}
                    {entry.output && (
                      <pre
                        className={cx(
                          'mt-0.5 whitespace-pre-wrap break-words font-mono',
                          entry.tone === 'ok' && 'text-[#4ade80]',
                          entry.tone === 'warn' && 'text-[#fbbf24]',
                          entry.tone === 'err' && 'text-[#f87171]',
                          entry.tone === 'normal' && 'text-[#cbd5e1]',
                        )}
                      >
                        {entry.output}
                      </pre>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  runShell(termInput)
                  setTermInput('')
                }}
                className="flex items-center gap-2 border-t border-[#273142] bg-[#0c1017] px-3 py-2"
              >
                <span className="shrink-0 font-mono text-xs font-bold text-[#4ade80]">
                  candidate@<span className="text-[#60a5fa]">{ctx}</span>:{shortCwd(cwd)}$
                </span>
                <input
                  ref={termInputRef}
                  type="text"
                  aria-label="CKA 가상 터미널 명령 입력"
                  value={termInput}
                  onChange={(e) => setTermInput(e.target.value)}
                  onKeyDown={handleTermKey}
                  placeholder="kubectl / vi / cat / grep / kubeadm / etcdctl ..."
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-10 min-w-0 flex-1 bg-transparent font-mono text-base text-white outline-none placeholder:text-[#64748b] md:min-h-8 md:text-[13px]"
                />
                <button
                  type="submit"
                  className="min-h-10 shrink-0 rounded-lg bg-[#1b64da] px-3 text-xs font-bold text-white transition-colors hover:bg-[#1552b8] md:min-h-8"
                >
                  실행
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#273142] bg-[#161d28] px-3 py-2 text-[11px] text-[#8b96a5]">
                <span>빠른 입력:</span>
                {quickCommands.map((qc) => (
                  <button
                    key={qc}
                    type="button"
                    onClick={() => {
                      setTermInput(qc)
                      termInputRef.current?.focus()
                    }}
                    className="min-h-8 rounded border border-[#2f3b4f] bg-[#131922] px-2 font-mono text-[11px] text-[#cbd5e1] transition-colors hover:border-[#60a5fa] hover:text-white md:min-h-6"
                  >
                    {qc}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2) 파일 / YAML / vi 에디터 탭 */}
          {tab === 'yaml' && (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* VFS 파일 빠른 전환 바 */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#273142] bg-[#111722] px-3 py-1.5 text-[11px]">
                <span className="font-semibold text-[#7b889b]">파일:</span>
                {vfsFiles.map((filePath) => {
                  const active = editorMode === 'file' && editorPath === filePath
                  const shortName = filePath.replace('/home/candidate/', '~/')
                  return (
                    <button
                      key={filePath}
                      type="button"
                      onClick={() =>
                        openFileInEditor({
                          path: filePath,
                          content: clusterRef.current.files[filePath] ?? '',
                          mode: 'file',
                        })
                      }
                      className={cx(
                        'min-h-7 rounded border px-2 font-mono text-[11px] transition-colors md:min-h-6',
                        active
                          ? 'border-[#60a5fa] bg-[#1b64da]/20 text-white'
                          : 'border-[#273142] bg-[#161d28] text-[#94a3b8] hover:text-white',
                      )}
                    >
                      {shortName}
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#273142] bg-[#0e131b] px-3 py-2 text-xs">
                <span className={cx('font-mono text-[11.5px] font-semibold', yamlLint.valid ? 'text-[#4ade80]' : 'text-[#f87171]')}>
                  {yamlLint.valid ? '●' : '⚠'} {editorPath} · {yamlLint.message}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isYaml && editorPath === '/home/candidate/manifest.yaml' && (
                    <button
                      type="button"
                      onClick={() => setYamlMode((m) => (m === 'editor' ? 'blanks' : 'editor'))}
                      className="min-h-9 rounded-lg border border-[#38465d] bg-[#161d28] px-2.5 text-xs font-semibold text-[#cbd5e1] hover:border-[#60a5fa] hover:text-white md:min-h-7"
                    >
                      {yamlMode === 'editor' ? '빈칸 칸으로 입력' : '코드 에디터로 입력'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => saveEditor(false)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#38465d] bg-[#161d28] px-2.5 text-xs font-semibold text-[#edf2f7] hover:border-[#60a5fa] md:min-h-7"
                  >
                    <Save size={12} aria-hidden />
                    :w 저장
                  </button>
                  <button
                    type="button"
                    onClick={() => saveEditor(true)}
                    className="min-h-9 rounded-lg bg-[#1b64da] px-3 text-xs font-bold text-white hover:bg-[#1552b8] md:min-h-7"
                  >
                    {editorMode === 'k8s-edit' ? ':wq 클러스터 반영' : ':wq + kubectl apply'}
                  </button>
                </div>
              </div>

              {isYaml && yamlMode === 'blanks' && editorPath === '/home/candidate/manifest.yaml' ? (
                <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
                  {question.code && <CodeBlock code={question.code.content} language="yaml" />}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {labels.map((lbl, i) => (
                      <label key={lbl} className="flex items-center gap-2">
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#1b64da]/25 font-bold text-[#93c5fd]">
                          {lbl}
                        </span>
                        <input
                          type="text"
                          aria-label={`빈칸 ${lbl}`}
                          value={blankCells[i] ?? ''}
                          onChange={(e) => updateBlankCell(i, e.target.value)}
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          className="min-h-10 min-w-0 flex-1 rounded-lg border border-[#38465d] bg-[#131922] px-3 font-mono text-sm text-white outline-none focus:border-[#60a5fa] md:min-h-9"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid min-h-[320px] flex-1 grid-cols-[38px_minmax(0,1fr)] overflow-hidden bg-[#090c10]">
                  <div
                    aria-hidden
                    className="select-none overflow-hidden border-r border-[#273142] bg-[#0c1017] py-3 pr-2 text-right font-mono text-xs leading-[1.6] text-[#4b5563]"
                  >
                    {Array.from({ length: yamlLint.lineCount }, (_, i) => (
                      <div key={i}>{i + 1}</div>
                    ))}
                  </div>
                  <textarea
                    aria-label="YAML 매니페스트 에디터"
                    value={editorText}
                    onChange={(e) => handleEditorChange(e.target.value)}
                    onKeyDown={handleEditorKey}
                    spellCheck={false}
                    placeholder="# vi / YAML 에디터 — Ctrl+S 저장, Ctrl+Enter 저장 후 kubectl apply"
                    className="h-full w-full resize-none bg-transparent p-3 font-mono text-[13px] leading-[1.6] text-[#e2e8f0] outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#273142] bg-[#161d28] px-3 py-1.5 font-mono text-[11px] text-[#8b96a5]">
                <span>-- INSERT -- {editorPath}</span>
                <span>Tab: 2칸 공백 · Ctrl+S: :w 저장 · Ctrl+Enter: :wq 적용</span>
              </div>
            </div>
          )}

          {/* 3) 내장 K8s 공식 스니펫 드로어 탭 */}
          {tab === 'docs' && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-[#273142] bg-[#0e131b] p-2.5">
                <div className="relative">
                  <Search size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#64748b]" />
                  <input
                    ref={docSearchRef}
                    type="search"
                    value={docQuery}
                    onChange={(e) => setDocQuery(e.target.value)}
                    placeholder="스니펫 검색 (예: rollout, netpol, rbac, etcd, pv, hpa, kubelet...)"
                    className="min-h-10 w-full rounded-lg border border-[#38465d] bg-[#090c10] pr-3 pl-9 text-sm text-white outline-none focus:border-[#60a5fa] md:min-h-8 md:text-xs"
                  />
                </div>
              </div>
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                {snippets.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#8b96a5]">일치하는 스니펫이 없습니다.</p>
                ) : (
                  snippets.map((s) => (
                    <article key={s.id} className="overflow-hidden rounded-xl border border-[#273142] bg-[#131922]">
                      <div className="flex items-center justify-between gap-2 border-b border-[#273142] px-3 py-2">
                        <div className="min-w-0">
                          <span className="mr-1.5 rounded bg-[#1b64da]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#93c5fd]">
                            {s.category}
                          </span>
                          <b className="text-xs text-white">{s.title}</b>
                        </div>
                        <button
                          type="button"
                          onClick={() => copySnippet(s.id, s.code)}
                          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md border border-[#38465d] bg-[#161d28] px-2 text-[11px] font-semibold text-[#cbd5e1] hover:border-[#60a5fa] hover:text-white md:min-h-6"
                        >
                          {copiedId === s.id ? <Check size={11} aria-hidden /> : <Copy size={11} aria-hidden />}
                          {copiedId === s.id ? '복사됨' : '복사'}
                        </button>
                      </div>
                      <pre className="overflow-x-auto bg-[#090c10] p-2.5 font-mono text-[11.5px] leading-relaxed text-[#cbd5e1]">
                        {s.code}
                      </pre>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 하단 문항 이동 바 (모의고사 모드 전용) */}
      {examMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#273142] bg-[#161d28] px-3 py-2">
          <span className="hidden text-[11px] text-[#7b889b] md:inline">
            단축키: Alt+←/→ 문항 이동 · Alt+F 다시 확인 · ⌘K/Ctrl+K 공식 스니펫
          </span>
          <div className="flex w-full items-center justify-between gap-2 md:w-auto">
            <button
              type="button"
              disabled={examMeta.index === 0}
              onClick={examMeta.onPrev}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#38465d] bg-[#131922] px-3 text-xs font-semibold text-[#edf2f7] transition-colors hover:bg-[#1c2533] disabled:opacity-40 md:min-h-8"
            >
              <ChevronLeft size={15} aria-hidden />
              이전 문항
            </button>
            {examMeta.index === examMeta.total - 1 ? (
              <button
                type="button"
                onClick={examMeta.onSubmit}
                className="inline-flex min-h-11 items-center rounded-lg bg-[#1b64da] px-4 text-xs font-bold text-white hover:bg-[#1552b8] md:min-h-8"
              >
                시험 제출
              </button>
            ) : (
              <button
                type="button"
                onClick={examMeta.onNext}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-[#1b64da] px-3 text-xs font-bold text-white hover:bg-[#1552b8] md:min-h-8"
              >
                다음 문항
                <ChevronRight size={15} aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
