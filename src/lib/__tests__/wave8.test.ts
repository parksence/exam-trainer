import { describe, expect, it } from 'vitest'
import { CATEGORIES, CKA_CATEGORIES, WRITTEN_CATEGORIES } from '../../data/categories.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import { CKA } from '../../data/tracks/cka/index.ts'
import { EIP_WRITTEN } from '../../data/tracks/eipWritten/index.ts'
import { loadedTrack, loadTrack } from '../../data/tracks/loader.ts'
import { TRACK_META } from '../../data/tracks/meta.ts'
import { TRACK_IDS, TRACKS } from '../../data/tracks.ts'
import type { CategoryId, ExamTrackId, MockExamRecord, Question } from '../../types/exam.ts'
import { emptyForm, toDraft, toForm, validateDraft } from '../customForm.ts'
import { answerSpace, printedAnswer } from '../examPrint.ts'
import { gradeAnswer } from '../grading.ts'
import { highlight } from '../highlight.ts'
import { compareCli, normalizeResource, tokenize } from '../kubectl.ts'
import { gradeSession, type MockSession, toggleSelfOverride } from '../mock.ts'
import { loadPracticeSession, saveDraft } from '../practiceSession.ts'
import { APP_TITLE, pageTitle, parseRoute, routeHash, VIEW_IDS } from '../route.ts'
import { decodeMultiShareCode, encodeMultiShareCode, encodeShareCode } from '../shareCode.ts'
import {
  createRng,
  estimateScore,
  fitCounts,
  generateMockExam,
  judge,
  questionPoints,
  recordAttempt,
  summarizeMockExam,
} from '../srs.ts'
import {
  addCustomQuestion,
  type AppState,
  BACKUP_KEY,
  emptyMultiState,
  emptyState,
  LEGACY_FLASHCARD_KEY,
  loadMultiStateWithReport,
  mergeMultiStates,
  mergeTrackState,
  type MultiTrackState,
  overwriteTracks,
  parseMultiExport,
  saveMultiState,
  SCHEMA_VERSION,
  serializeMultiState,
  serializeState,
  STORAGE_KEY,
  validateQuestion,
  withTrack,
} from '../storage.ts'
import { trackStorage } from '../trackStorage.ts'
import { summarizeTrack } from '../trackSummary.ts'

/** 과목마다 한 문항씩 고른 작은 시험 */
/** 영역마다 첫 문항 하나씩. 문항이 늘어도 배점 계산이 달라지지 않는다. */
const CKA_FIVE = CKA.questions.filter((q) => q.id.endsWith('-01'))
const WRITTEN_FOUR = EIP_WRITTEN.questions.filter((q) => q.id.endsWith('-01'))

const NOW = new Date('2026-12-30T09:00:00.000Z')
const LATER = new Date('2026-12-31T09:00:00.000Z')

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}

const exam = (categories: readonly { id: CategoryId }[], id = 'exam-1'): MockExamRecord => ({
  id,
  startedAt: NOW.toISOString(),
  completedAt: NOW.toISOString(),
  durationSec: 60,
  score: 70,
  passed: true,
  categoryScores: Object.fromEntries(
    categories.map((c) => [c.id, { correct: 1, total: 2 }]),
  ) as MockExamRecord['categoryScores'],
  answers: [{ questionId: 'q-1', userAnswer: '1', isCorrect: true }],
})

/** 모든 항목이 하나 이상 들어 있는 실기 기록 */
function practicalState(): AppState {
  const { state } = addCustomQuestion(
    emptyState(),
    { ...toDraft(emptyForm(TRACKS['eip-practical'])), title: '직접', prompt: '지문', answers: ['답'], hints: ['a', 'b'], explanation: '해설' },
    NOW,
  )
  return {
    ...state,
    progress: {
      'prog-c-01': { ...recordAttempt(undefined, 'prog-c-01', 'correct', NOW), note: '메모', bookmarked: true },
      'sql-01': recordAttempt(undefined, 'sql-01', 'wrong', NOW),
    },
    mockExams: [{ ...exam(CATEGORIES), setId: 'set-1' }],
    flashcards: { 'card-1': { status: 'known', box: 2, nextReviewAt: NOW.toISOString(), updatedAt: NOW.toISOString() } },
    studyPlan: { examDate: '2027-04-18', dailyLimit: 20 },
    pinnedSheets: ['sheet-os'],
    activityLog: { '2026-12-30': 2 },
  }
}

const withProgress = (track: ExamTrackId, id: string, at = NOW): MultiTrackState =>
  withTrack(emptyMultiState(), track, {
    ...emptyState(),
    progress: { [id]: recordAttempt(undefined, id, 'correct', at) },
  })

const v1File = () => {
  const { app, exportedAt, progress, customQuestions, mockExams } = JSON.parse(serializeState(practicalState(), NOW))
  return JSON.stringify({ app, version: 1, exportedAt, progress, customQuestions, mockExams })
}

describe('v1, v2에서 v3으로 옮기기', () => {
  it('v2 저장 데이터를 한 항목도 잃지 않고 실기 트랙으로 옮기고 바로 v3으로 저장한다', () => {
    const before = practicalState()
    const storage = memoryStorage({ [STORAGE_KEY]: serializeState(before, NOW) })
    const { state, report } = loadMultiStateWithReport(storage)
    expect(report).toBeNull()
    expect(state.activeTrack).toBe('eip-practical')
    expect(JSON.parse(JSON.stringify(state.tracks['eip-practical']))).toEqual(JSON.parse(JSON.stringify(before)))
    expect(state.tracks['eip-written']).toEqual(emptyState())
    expect(state.tracks.cka).toEqual(emptyState())
    expect(JSON.parse(storage.map.get(STORAGE_KEY)!).version).toBe(SCHEMA_VERSION)
    // 다시 읽어도 같다.
    expect(loadMultiStateWithReport(storage)).toEqual({ state, report: null })
  })

  it('v1 저장 데이터와 따로 저장하던 카드 상태도 실기 트랙으로 옮긴다', () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: v1File(),
      [LEGACY_FLASHCARD_KEY]: JSON.stringify({ 'card-old': 'known' }),
    })
    const { state } = loadMultiStateWithReport(storage)
    const practical = state.tracks['eip-practical']
    expect(practical.progress).toEqual(practicalState().progress)
    expect(practical.mockExams).toHaveLength(1)
    expect(practical.customQuestions).toHaveLength(1)
    expect(practical.flashcards['card-old']?.status).toBe('known')
    expect(storage.map.has(LEGACY_FLASHCARD_KEY)).toBe(false)
  })

  it('새 형식으로 저장하지 못하면 예전 데이터를 그대로 두고 옮긴 상태로 동작한다', () => {
    const raw = serializeState(practicalState(), NOW)
    const storage = memoryStorage({ [STORAGE_KEY]: raw })
    const full = { ...storage, setItem: () => { throw new Error('QuotaExceededError') } }
    const { state } = loadMultiStateWithReport(full)
    expect(Object.keys(state.tracks['eip-practical'].progress)).toHaveLength(2)
    expect(storage.map.get(STORAGE_KEY)).toBe(raw)
  })

  it('일부가 손상된 v2와 v3 데이터는 유효한 항목만 되살리고 원본을 보관한다', () => {
    const v2 = JSON.parse(serializeState(practicalState(), NOW))
    v2.progress['sql-01'].box = 9
    const raw2 = JSON.stringify(v2)
    const storage2 = memoryStorage({ [STORAGE_KEY]: raw2 })
    const two = loadMultiStateWithReport(storage2)
    expect(two.report).toMatchObject({ quarantined: 1, unreadable: false, kept: true })
    expect(Object.keys(two.state.tracks['eip-practical'].progress)).toEqual(['prog-c-01'])
    expect(storage2.map.get(BACKUP_KEY)).toBe(raw2)

    const v3 = JSON.parse(serializeMultiState(withProgress('cka', 'cka-ts-01')))
    v3.tracks.cka.mockExams = [exam(CATEGORIES)]
    const three = loadMultiStateWithReport(memoryStorage({ [STORAGE_KEY]: JSON.stringify(v3) }))
    expect(three.report).toMatchObject({ quarantined: 1, recovered: 1 })
    expect(three.report!.errors[0]).toMatch(/^CKA mockExams\[0\]/)
    expect(three.state.tracks.cka.progress['cka-ts-01']).toBeDefined()
  })

  it('저장된 것이 없으면 빈 상태로 시작하고, 마지막 트랙을 기억한다', () => {
    const storage = memoryStorage()
    expect(loadMultiStateWithReport(storage).state).toEqual(emptyMultiState())
    expect(storage.map.size).toBe(0)
    saveMultiState({ ...withProgress('cka', 'cka-ts-01'), activeTrack: 'cka' }, storage)
    expect(loadMultiStateWithReport(storage).state.activeTrack).toBe('cka')
  })
})

describe('v3 가져오기와 병합', () => {
  it('v1, v2 백업은 실기 트랙만 담은 것으로 읽는다', () => {
    for (const json of [v1File(), serializeState(practicalState(), NOW)]) {
      const result = parseMultiExport(json)
      if (!result.ok) throw new Error(result.errors.join())
      expect(result.included).toEqual(['eip-practical'])
      expect(Object.keys(result.state.tracks['eip-practical'].progress)).toEqual(['prog-c-01', 'sql-01'])
    }
  })

  it('v3 파일은 세 트랙을 모두 왕복한다', () => {
    let state = withTrack(emptyMultiState(), 'eip-practical', practicalState())
    state = withTrack(state, 'eip-written', withProgress('eip-written', 'wr-db-01').tracks['eip-written'])
    state = withTrack(state, 'cka', { ...emptyState(), mockExams: [exam(CKA_CATEGORIES)] })
    const result = parseMultiExport(serializeMultiState(state, NOW, 2))
    if (!result.ok) throw new Error(result.errors.join())
    expect(result.included).toEqual(TRACK_IDS)
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(JSON.parse(JSON.stringify(state)))
  })

  it('잘못된 v3 파일은 이유와 함께 거절한다', () => {
    const file = () => JSON.parse(serializeMultiState(emptyMultiState(), NOW))
    const errorsOf = (change: (f: ReturnType<typeof file>) => void) => {
      const f = file()
      change(f)
      const result = parseMultiExport(JSON.stringify(f))
      return result.ok ? [] : result.errors
    }
    expect(errorsOf(() => {})).toEqual([])
    expect(errorsOf((f) => (f.activeTrack = 'x'))).toHaveLength(1)
    expect(errorsOf((f) => (f.tracks.toefl = f.tracks.cka))).toEqual(['tracks.toefl: 알 수 없는 시험입니다'])
    expect(errorsOf((f) => delete f.tracks)).toHaveLength(1)
    expect(errorsOf((f) => (f.version = 4))).toEqual(['지원하지 않는 버전입니다: 4'])
    // 실기 영역의 문제가 CKA 트랙에 들어 있으면 받지 않는다.
    expect(errorsOf((f) => (f.tracks.cka.customQuestions = practicalState().customQuestions))[0]).toContain('다른 시험의 영역')
  })

  it('트랙마다 따로 병합하고 보고 있는 트랙은 바꾸지 않는다', () => {
    const current: MultiTrackState = {
      activeTrack: 'cka',
      tracks: {
        'eip-practical': practicalState(),
        'eip-written': withProgress('eip-written', 'wr-db-01').tracks['eip-written'],
        cka: withProgress('cka', 'cka-ts-01').tracks.cka,
      },
    }
    const incoming = withTrack(
      withProgress('cka', 'cka-ts-01', LATER),
      'eip-written',
      withProgress('eip-written', 'wr-sw-01').tracks['eip-written'],
    )
    const merged = mergeMultiStates(current, incoming)
    expect(merged.activeTrack).toBe('cka')
    expect(merged.tracks.cka.progress['cka-ts-01']!.lastAttemptAt).toBe(LATER.toISOString())
    expect(Object.keys(merged.tracks['eip-written'].progress).sort()).toEqual(['wr-db-01', 'wr-sw-01'])
    expect(merged.tracks['eip-practical']).toEqual(mergeTrackState(practicalStateOf(current), emptyState()))
    // 같은 데이터를 다시 합쳐도 달라지지 않는다.
    expect(mergeMultiStates(merged, incoming)).toEqual(merged)
  })

  it('예전 백업으로 덮어써도 필기와 CKA 기록은 남는다', () => {
    const current = withTrack(withProgress('cka', 'cka-ts-01'), 'eip-practical', practicalState())
    const old = parseMultiExport(serializeState(emptyState(), NOW))
    if (!old.ok) throw new Error(old.errors.join())
    const next = overwriteTracks(current, old.state, old.included)
    expect(next.tracks['eip-practical'].progress).toEqual({})
    expect(next.tracks.cka).toBe(current.tracks.cka)
  })

  it('ET3 코드는 세 트랙을 담고, 예전 ET2 코드는 실기로 읽는다', async () => {
    const state = withTrack(withProgress('cka', 'cka-ts-01'), 'eip-practical', practicalState())
    const code = await encodeMultiShareCode(state, NOW)
    expect(code).toMatch(/^ET3Z:/)
    const three = await decodeMultiShareCode(`${code.slice(0, 40)}\n ${code.slice(40)}`)
    if (!three.ok) throw new Error(three.errors.join())
    expect(three.included).toEqual(TRACK_IDS)
    expect(JSON.parse(JSON.stringify(three.state))).toEqual(JSON.parse(JSON.stringify(state)))

    const plain = `ET2R:${btoa(String.fromCharCode(...new TextEncoder().encode(serializeState(practicalState(), NOW)))).replace(/=+$/, '').replaceAll('+', '-').replaceAll('/', '_')}`
    for (const old of [await encodeShareCode(practicalState(), NOW), plain]) {
      const two = await decodeMultiShareCode(old)
      if (!two.ok) throw new Error(two.errors.join())
      expect(two.included).toEqual(['eip-practical'])
      expect(two.state.tracks['eip-practical'].progress).toEqual(practicalState().progress)
    }
    expect(await decodeMultiShareCode(code.slice(0, 60))).toMatchObject({ ok: false })
    expect(await decodeMultiShareCode('ET9Z:abc')).toMatchObject({ ok: false })
  })

  it('풀던 답안은 트랙마다 따로 두고 실기는 예전 키를 그대로 쓴다', () => {
    const base = memoryStorage()
    saveDraft('q-1', '실기 답', trackStorage('eip-practical', base))
    saveDraft('q-1', 'CKA 답', trackStorage('cka', base))
    expect([...base.map.keys()]).toEqual(['exam-trainer:practice-drafts', 'exam-trainer:practice-drafts:cka'])
    expect(loadPracticeSession(trackStorage('cka', base)).drafts).toEqual({ 'q-1': 'CKA 답' })
  })
})

const practicalStateOf = (s: MultiTrackState) => s.tracks['eip-practical']

describe('kubectl 동치 채점', () => {
  const ok = (user: string, ...answers: string[]) => expect(compareCli(user, answers), user).toMatchObject({ isCorrect: true })
  const no = (user: string, answer: string, feedback: RegExp) => {
    const result = compareCli(user, [answer])
    expect(result.isCorrect, user).toBe(false)
    expect(result.feedback, user).toMatch(feedback)
    return result
  }

  it('별칭, 단축 리소스, 플래그의 표기와 순서가 달라도 같은 명령으로 본다', () => {
    const answer = 'kubectl get pods -n kube-system -o wide --selector=app=web'
    ok('k get po --output=wide -l app=web --namespace kube-system', answer)
    ok('$ kubectl -nkube-system get pod -owide -lapp=web', answer)
    ok('kubectl  get pods -n "kube-system" -o \\\n wide -l \'app=web\'', answer)
    ok('k create deploy web --replicas 3 --image nginx:1.27', 'kubectl create deployment web --image=nginx:1.27 --replicas=3')
    ok('k get po -A', 'kubectl get pods --all-namespaces')
    ok('k get po -A=true', 'kubectl get pods --all-namespaces')
    ok('k get svc,po', 'kubectl get pods,services')
    ok('k get deployments.apps web', 'kubectl get deploy/web')
    ok('k rollout undo deployment web', 'kubectl rollout undo deploy/web')
    ok('k delete pod/a pod/b', 'kubectl delete po a b')
    ok('k create role r --resource=po,svc --verb=list --verb=get', 'kubectl create role r --verb=get,list --resource=services,pods')
    ok('k auth can-i create deploy --as=dev', 'kubectl auth can-i create deployments --as dev')
    ok('k explain po.spec.containers', 'kubectl explain pod.spec.containers')
    ok('k create deploy web --image=nginx —dry-run=client -o yaml', 'kubectl create deployment web --image=nginx --dry-run=client -o yaml')
  })

  it('요구한 단축명을 모두 같은 리소스로 맞춘다', () => {
    const groups =
      'po/pod/pods svc/service/services deploy/deployment/deployments ns/namespace/namespaces cm/configmap/configmaps ' +
      'netpol/networkpolicy/networkpolicies pv/persistentvolume pvc/persistentvolumeclaim sa/serviceaccount ing/ingress ' +
      'no/node/nodes rs/replicaset ds/daemonset sts/statefulset cj/cronjob sc/storageclass httproute/httproutes gw/gateway/gateways'
    for (const group of groups.split(' ')) {
      expect(new Set(group.split('/').map(normalizeResource)).size, group).toBe(1)
    }
    expect(normalizeResource('pv')).not.toBe(normalizeResource('pvc'))
  })

  it('같은 글자의 플래그를 서브커맨드에 맞게 읽는다', () => {
    ok('k logs -f web -c app', 'kubectl logs web --container=app --follow')
    ok('k logs web -p', 'kubectl logs pod/web --previous')
    ok('k apply -f a.yaml', 'kubectl apply --filename=a.yaml')
    ok('k exec -it web -- ls -l /tmp', 'kubectl exec web --stdin --tty -- ls -l /tmp')
    ok(`k patch deploy web -p '{"spec": {"replicas": 3}}'`, `kubectl patch deployment web --patch='{"spec":{"replicas":3}}'`)
    no('k exec web -it -- ls /tmp', 'kubectl exec -it web -- ls -l /tmp', /-- 뒤/)
    no('k exec web ls', 'kubectl exec web -- ls', /-- 뒤에 써야/)
  })

  it('다른 도구, 파이프, 환경 변수도 비교한다', () => {
    ok('ETCDCTL_API=3 etcdctl snapshot save /b.db --cert=a --key b', 'ETCDCTL_API=3 etcdctl --key=b --cert a snapshot save /b.db')
    ok('helm upgrade -i web ./chart -f v.yaml -n dev', 'helm upgrade web ./chart --install --values=v.yaml --namespace dev')
    ok("k get po -o json | jq '.items'", 'kubectl get pods -ojson | jq .items')
    ok('k get po > a.txt', 'kubectl get pods >a.txt')
    no('k get po', 'kubectl get pods > a.txt', /리다이렉션/)
    no('helm list', 'kubectl get pods', /도구/)
  })

  it('무엇이 틀렸는지 알려 주되 정답의 값은 적지 않는다', () => {
    const answer = 'kubectl scale deployment/web --replicas=7 -n prod-blue'
    expect(no('k scale deploy web -n prod-blue', answer, /빠진 플래그.*--replicas/).hint).toBe('missing-flag')
    expect(no('k scale deploy web --replicas=3 -n prod-blue', answer, /값이 다른 플래그.*--replicas/).hint).toBe('flag-value')
    expect(no('k scale deploy web --replicas=7 -n prod-blue --force', answer, /필요 없는 플래그.*--force/).hint).toBe('extra-flag')
    expect(no('k get deploy web --replicas=7 -n prod-blue', answer, /서브커맨드/).hint).toBe('subcommand')
    expect(no('k scale sts web --replicas=7 -n prod-blue', answer, /리소스 종류/).hint).toBe('argument')
    no('k scale deploy api --replicas=7 -n prod-blue', answer, /인자의 값/)
    no('k scale deploy --replicas=7 -n prod-blue', answer, /인자가 빠졌/)
    no('k scale deploy web x --replicas=7 -n prod-blue', answer, /필요 없는 인자/)
    no('k rollout restart deploy web', 'kubectl rollout status deploy web', /세부 동작/)
    no('k run a --image=b --dry-run client', 'kubectl run a --image=b --dry-run=client', /등호/)
    no('kubectl', answer, /서브커맨드가 빠졌/)
    expect(no("k get po -l 'app=web", answer, /따옴표/).hint).toBe('syntax')
    for (const wrong of ['k scale deploy web', 'k get po', 'k scale rs x --replicas=1', 'ls', '|', '--', '-n', "''"]) {
      const { feedback, isCorrect, similarity } = compareCli(wrong, [answer])
      expect(isCorrect).toBe(false)
      expect(similarity).toBeLessThan(1)
      for (const secret of ['7', 'prod-blue', 'web', 'deployment', 'scale ']) {
        // scale을 직접 쓴 경우가 아니면 서브커맨드 이름도 알려 주지 않는다.
        expect(feedback, `${wrong}: ${secret}`).not.toContain(secret)
      }
    }
  })

  it('위치 인자의 순서와 대소문자, 이름은 정확해야 한다', () => {
    no('k label po env=prod web', 'kubectl label pod web env=prod', /순서/)
    no('k get po Web', 'kubectl get pod web', /인자/)
    no('k get pv data', 'kubectl get pvc data', /리소스/)
    expect(tokenize('a "b c"\'d\' e|f 2>&1')!.map((t) => t.text)).toEqual(['a', 'b cd', 'e', '|', 'f', '2>&1'])
  })
})

describe('4지선다와 YAML 빈칸', () => {
  const written = EIP_WRITTEN.questions
  const yaml = CKA.questions.find((q) => q.id === 'cka-net-01')!

  it('고른 번호가 정답과 정확히 같아야 한다', () => {
    for (const q of written) {
      for (const n of ['1', '2', '3', '4']) {
        expect(gradeAnswer(n, q).isCorrect, `${q.id} ${n}`).toBe(n === q.answers[0])
      }
      for (const bad of ['0', '5', '12', q.choices![Number(q.answers[0]) - 1]!]) {
        expect(gradeAnswer(bad, q).isCorrect).toBe(false)
      }
      expect(gradeAnswer('', q)).toMatchObject({ hint: 'empty', feedback: '보기를 고르세요.' })
    }
  })

  it('보기와 정답 번호의 형식을 검사한다', () => {
    const q = written[0]!
    const errorsOf = (patch: Partial<Question>) => validateQuestion({ ...q, ...patch })
    expect(errorsOf({})).toEqual([])
    expect(errorsOf({ choices: ['a', 'b', 'c'] })).toHaveLength(1)
    expect(errorsOf({ choices: ['a', 'a', 'c', 'd'] })).toHaveLength(1)
    expect(errorsOf({ answers: ['5'] })).toHaveLength(1)
    expect(errorsOf({ choiceExplanations: ['a'] })).toHaveLength(1)
    expect(errorsOf({ matchMode: 'normalized-text' })).toHaveLength(1)
    expect(errorsOf({ track: 'cka' })).toHaveLength(1)
    expect(errorsOf({ docsRef: { label: 'x', url: 'javascript:alert(1)' } })).toHaveLength(1)
    expect(errorsOf({ docsRef: { label: 'x', url: 'https://kubernetes.io/docs/' } })).toEqual([])
  })

  it('YAML 빈칸은 칸의 위치대로 채점하고 대소문자를 구분한다', () => {
    expect(gradeAnswer('podSelector, Ingress, from', yaml).isCorrect).toBe(true)
    expect(gradeAnswer('Ingress, podSelector, from', yaml)).toMatchObject({ isCorrect: false, hint: 'missing-keyword' })
    expect(gradeAnswer('podselector, ingress, from', yaml).hint).toBe('letter-case')
    expect(answerSpace(yaml)).toEqual({ kind: 'blanks', labels: ['㉠', '㉡', '㉢'] })
    expect(printedAnswer(yaml)).toBe('㉠ podSelector   ㉡ Ingress   ㉢ from')
    expect(printedAnswer(written[0]!)).toBe('3. 0, 1, 100, 101')
  })

  it('직접 만든 4지선다와 명령 문제도 저장하고 다시 고칠 수 있다', () => {
    const base = { title: 't', prompt: 'p', hint1: 'a', hint2: 'b', explanation: 'e' }
    const form = { ...emptyForm(TRACKS['eip-written']), ...base, answer: '2', choices: ['가', '나', '다', '라'] }
    const draft = toDraft(form)
    expect(form.matchMode).toBe('choice-index')
    expect(validateDraft(draft)).toEqual([])
    expect(validateDraft({ ...draft, choices: ['가', '', '다', '라'] })).toEqual(['서로 다른 보기 4개를 모두 입력하세요'])
    expect(toForm({ ...draft, id: 'x', source: 'custom' })).toMatchObject({ choices: form.choices, answer: '2' })
    const cli = toDraft({ ...emptyForm(TRACKS.cka), ...base, answer: 'kubectl get pods' })
    expect(cli.matchMode).toBe('cli-equivalent')
    expect(validateDraft(cli)).toEqual([])
  })

  it('YAML과 Bash를 나눠도 원래 글자가 그대로 남는다', () => {
    const typeOf = (code: string, language: 'yaml' | 'bash', text: string) =>
      highlight(code, language).flat().find((t) => t.text === text)?.type
    const y = 'name: "web" # 주석\nreplicas: 3\nready: true\nnone: null\nurl: http://a/b#c'
    const b = "# 주석\nkubectl get po -A --watch | grep 'x' > a.txt"
    for (const [code, language] of [[y, 'yaml'], [b, 'bash'], [yaml.code!.content, 'yaml'], [yaml.localLab!, 'bash']] as const) {
      expect(highlight(code, language).map((l) => l.map((t) => t.text).join('')).join('\n')).toBe(code)
    }
    expect(['name', '"web"', '# 주석', '3', 'true', 'null'].map((t) => typeOf(y, 'yaml', t))).toEqual([
      'keyword', 'string', 'comment', 'number', 'number', 'number',
    ])
    expect(['kubectl', '-A', "'x'", '|', '# 주석'].map((t) => typeOf(b, 'bash', t))).toEqual([
      'keyword', 'number', 'string', 'keyword', 'comment',
    ])
  })
})

describe('트랙별 합격 판정', () => {
  const written = TRACKS['eip-written']
  const cka = TRACKS.cka
  /** 영역마다 [맞힌 수, 문항 수] */
  const scores = (ids: readonly CategoryId[], values: Array<[number, number]>) =>
    Object.fromEntries(ids.map((id, i) => [id, { correct: values[i]![0], total: values[i]![1] }]))
  const W = WRITTEN_CATEGORIES.map((c) => c.id)
  const C = CKA_CATEGORIES.map((c) => c.id)

  it('평균 65점이어도 한 과목이 35점이면 과락으로 불합격이다', () => {
    const verdict = judge(scores(W, [[7, 20], [15, 20], [15, 20], [15, 20]]), written)
    expect(verdict).toEqual({ score: 65, passed: false, failedCategories: ['w-sw-dev'] })
  })

  it('과락 기준인 40점은 넘긴 것이고, 과락이 없어도 평균 60점이 필요하다', () => {
    expect(judge(scores(W, [[8, 20], [14, 20], [13, 20], [13, 20]]), written)).toEqual({ score: 60, passed: true })
    expect(judge(scores(W, [[11, 20], [12, 20], [12, 20], [12, 20]]), written)).toEqual({ score: 59, passed: false })
  })

  it('CKA는 영역별 비중을 적용해 66점부터 합격이다', () => {
    // 30 + 25 + 0.5*20 = 65, 한 문항 배점이 커지면 66점을 넘는다.
    expect(judge(scores(C, [[6, 6], [5, 5], [2, 4], [0, 3], [0, 2]]), cka)).toEqual({ score: 65, passed: false })
    expect(judge(scores(C, [[6, 6], [5, 5], [2, 4], [1, 3], [0, 2]]), cka)).toEqual({ score: 70, passed: true })
    expect(judge({ ...scores(C, [[33, 50], [33, 50], [33, 50], [33, 50], [33, 50]]) }, cka)).toEqual({ score: 66, passed: true })
    // 출제하지 않은 영역은 배점에서 뺀다.
    expect(judge(scores(C, [[1, 1], [0, 1], [0, 0], [0, 0], [0, 0]]), cka).score).toBe(55)
  })

  it('기준을 넘기지 않으면 실기 60점 기준 그대로이다', () => {
    const ids = CATEGORIES.map((c) => c.id)
    expect(judge(scores(ids, [[0, 8], [3, 3], [4, 4], [5, 5]]))).toEqual({ score: 60, passed: true })
    expect(estimateScore(QUESTIONS, {}, NOW)).toEqual(estimateScore(QUESTIONS, {}, NOW, TRACKS['eip-practical']))
    expect(estimateScore(QUESTIONS, {}, NOW)).not.toHaveProperty('failedCategories')
  })

  it('한 문항의 배점을 모두 더하면 100점이다', () => {
    const asked = C.flatMap((id) => Array.from({ length: cka.defaultExamCounts[id]! }, () => id))
    expect(asked.reduce((sum, id) => sum + questionPoints(asked, id, cka), 0)).toBeCloseTo(100)
    expect(questionPoints(asked, 'cka-troubleshoot', cka)).toBeCloseTo(5)
    expect(questionPoints(['w-db', 'w-db', 'w-prog'], 'w-db', written)).toBeCloseTo(100 / 3)
  })

  it('예상 점수도 과목별로 과락을 알린다', () => {
    const progress = Object.fromEntries(
      EIP_WRITTEN.questions.map((q) => [
        q.id,
        recordAttempt(undefined, q.id, q.category === 'w-db' ? 'wrong' : 'correct', NOW),
      ]),
    )
    expect(estimateScore(EIP_WRITTEN.questions, progress, NOW, written)).toMatchObject({
      score: 75,
      passed: false,
      failedCategories: ['w-db'],
    })
    const all = Object.fromEntries(CKA.questions.map((q) => [q.id, recordAttempt(undefined, q.id, 'correct', NOW)]))
    const estimate = estimateScore(CKA.questions, all, NOW, cka)
    expect(estimate).toMatchObject({ score: 100, passed: true })
    expect(C.map((id) => estimate.categories[id]!.maxPoints)).toEqual([30, 25, 20, 15, 10])
  })

  it('응시부터 채점까지 트랙 기준을 적용하고, 자가 정답으로 과락이 풀리면 표시를 지운다', () => {
    const byId = new Map(CKA_FIVE.map((q) => [q.id, q]))
    const session: MockSession = {
      id: 'exam-cka',
      startedAt: NOW.toISOString(),
      limitSec: null,
      questionIds: CKA_FIVE.map((q) => q.id),
      answers: {
        'cka-ts-01': 'k logs -p api -c app -n payments',
        'cka-arch-01': 'k create role pod-reader --verb=get,list,watch --resource=po --namespace dev',
        'cka-net-01': 'podSelector, Ingress, from',
      },
      flags: [],
      current: 0,
    }
    const { record, progress } = gradeSession(session, byId, {}, LATER, undefined, cka)
    expect(record).toMatchObject({ score: 75, passed: true })
    expect(record.categoryScores['cka-storage']).toEqual({ correct: 0, total: 1 })
    expect(Object.keys(record.categoryScores).sort()).toEqual([...C].sort())
    expect(Object.keys(progress)).toHaveLength(5)

    const answers = WRITTEN_FOUR.map((q) => ({
      questionId: q.id,
      userAnswer: q.answers[0]!,
      isCorrect: q.category !== 'w-db',
    }))
    const failed = summarizeMockExam(
      { id: 'exam-w', startedAt: NOW, completedAt: LATER, questions: WRITTEN_FOUR, answers },
      written,
    )
    expect(failed).toMatchObject({ score: 75, passed: false, failedCategories: ['w-db'] })
    const accepted = toggleSelfOverride(failed, 'wr-db-01', 'w-db', written)
    expect(accepted).toMatchObject({ score: 100, passed: true })
    expect(accepted).not.toHaveProperty('failedCategories')
    expect(toggleSelfOverride(accepted, 'wr-db-01', 'w-db', written)).toMatchObject({ failedCategories: ['w-db'] })

    // 과락 표시까지 백업으로 왕복한다.
    const state = withTrack(emptyMultiState(), 'eip-written', { ...emptyState(), mockExams: [failed] })
    const restored = parseMultiExport(serializeMultiState(state))
    expect(restored.ok && restored.state.tracks['eip-written'].mockExams).toEqual([failed])
  })
})

describe('트랙 설정과 학습 자료', () => {
  it('합격선과 과락, 비중이 시험 기준과 같다', () => {
    const rule = (id: ExamTrackId) => [TRACKS[id].passScore, TRACKS[id].minCategoryScore, TRACKS[id].examDurationMin]
    expect(rule('eip-practical')).toEqual([60, undefined, 150])
    expect(rule('eip-written')).toEqual([60, 40, 120])
    expect(rule('cka')).toEqual([66, undefined, 120])
    expect(Object.values(TRACKS.cka.categoryWeights!)).toEqual([30, 25, 20, 15, 10])
    expect(Object.values(TRACKS['eip-written'].defaultExamCounts)).toEqual([20, 20, 20, 20])
    expect(CATEGORIES.map((c) => c.id)).toEqual(['programming', 'sql-db', 'network-security', 'sw-engineering'])
  })

  it('트랙의 자료를 따로 받고 목록 정보와 문제가 일치한다', async () => {
    expect(loadedTrack('cka')).toBeUndefined()
    const contents = await Promise.all(TRACK_IDS.map(loadTrack))
    expect(contents.map((c) => c.questions.length)).toEqual([118, 80, 60])
    expect(contents.map((c) => [c.flashcards.length, c.cheatsheets.length])).toEqual([[76, 10], [40, 4], [40, 5]])
    expect(contents[0]!.mockSets).toHaveLength(5)
    expect(loadedTrack('cka')).toBe(contents[2])
    TRACK_IDS.forEach((id, i) => {
      expect(TRACK_META[id].map((q) => [q.id, q.type, q.category])).toEqual(
        contents[i]!.questions.map((q) => [q.id, q.type, q.category]),
      )
    })
    expect(new Set(EIP_WRITTEN.questions.map((q) => q.category)).size).toBe(4)
    expect(new Set(CKA.questions.map((q) => q.category)).size).toBe(5)
  })

  it('준비된 문제만큼만 출제하고 영역을 섞는다', () => {
    const counts = fitCounts(TRACKS.cka.defaultExamCounts, CKA_FIVE)
    const picked = generateMockExam(CKA_FIVE, { rng: createRng(1), counts })
    expect(picked.map((q) => q.id).sort()).toEqual(CKA_FIVE.map((q) => q.id).sort())
    expect(fitCounts(TRACKS['eip-practical'].defaultExamCounts, QUESTIONS)).toEqual(TRACKS['eip-practical'].defaultExamCounts)
  })

  it('트랙 카드의 통계는 그 트랙의 기록만 센다', () => {
    const { tracks } = withProgress('cka', 'cka-ts-01')
    expect(summarizeTrack('cka', tracks.cka, NOW)).toMatchObject({ solved: 1, total: 60 })
    expect(summarizeTrack('eip-written', tracks['eip-written'], NOW)).toMatchObject({ solved: 0, total: 80 })
  })
})

describe('트랙별 주소', () => {
  it('트랙이 없던 때의 주소는 마지막 트랙과 관계없이 실기로 연다', () => {
    for (const view of VIEW_IDS) expect(parseRoute(`#${view}`, 'cka')).toEqual({ track: 'eip-practical', view })
  })

  it('트랙과 화면을 왕복한다', () => {
    for (const track of TRACK_IDS) {
      for (const view of VIEW_IDS) expect(parseRoute(routeHash({ track, view }))).toEqual({ track, view })
    }
    expect(routeHash({ track: 'cka', view: 'mock' })).toBe('#cka/mock')
  })

  it('해시가 없거나 모르는 주소면 대시보드를 연다', () => {
    expect(parseRoute('')).toEqual({ track: 'eip-practical', view: 'dashboard' })
    expect(parseRoute('', 'cka')).toEqual({ track: 'cka', view: 'dashboard' })
    expect(parseRoute('#cka')).toEqual({ track: 'cka', view: 'dashboard' })
    expect(parseRoute('#eip-written/none')).toEqual({ track: 'eip-written', view: 'dashboard' })
    expect(parseRoute('#nothing/practice')).toEqual({ track: 'eip-practical', view: 'dashboard' })
  })

  it('제목에 트랙과 화면을 함께 쓴다', () => {
    expect(APP_TITLE).toBe('IT 자격증 합격 트레이너 · 정처기 실기·필기·CKA')
    expect(pageTitle({ track: 'eip-practical', view: 'dashboard' })).toBe(APP_TITLE)
    expect(pageTitle({ track: 'eip-written', view: 'practice' })).toBe('정처기 필기 · 문제풀이 · IT 자격증 합격 트레이너')
  })
})
