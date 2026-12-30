import { describe, expect, it } from 'vitest'
import { parseAllDocuments } from 'yaml'
import { CKA_CATEGORIES } from '../../data/categories.ts'
import { CHEATSHEETS } from '../../data/cheatsheets.ts'
import { FLASHCARDS } from '../../data/flashcards.ts'
import { QUESTIONS } from '../../data/questions/index.ts'
import { CKA } from '../../data/tracks/cka/index.ts'
import { EIP_WRITTEN } from '../../data/tracks/eipWritten/index.ts'
import { TRACKS } from '../../data/tracks.ts'
import indexCss from '../../index.css?raw'
import type { ExamCounts } from '../../types/exam.ts'
import { blankLabels, fillBlanks } from '../blanks.ts'
import { gradeAnswer } from '../grading.ts'
import { compareCli } from '../kubectl.ts'
import { gradeSession, type MockSession } from '../mock.ts'
import { renderIndexPage, renderSheetPage, renderSitemap, SITE, themeCss } from '../seo.ts'
import { createRng, fitCounts, generateMockExam, judge, questionPoints, scaleCounts } from '../srs.ts'
import { validateQuestion } from '../storage.ts'

const NOW = new Date('2026-12-30T09:00:00.000Z')
const LATER = new Date('2026-12-30T10:00:00.000Z')
const track = TRACKS.cka
const { questions, flashcards, cheatsheets } = CKA
const byId = new Map(questions.map((q) => [q.id, q]))
const DOMAINS = CKA_CATEGORIES.map((c) => c.id)
const countsOf = (items: ReadonlyArray<{ category: string }>) =>
  DOMAINS.map((id) => items.filter((i) => i.category === id).length)
const [full, quick] = track.examSizes!
const sizeCounts = (size: { total: number; counts?: ExamCounts }) =>
  size.counts ?? scaleCounts(track.defaultExamCounts, size.total)

describe('CKA 학습 자료', () => {
  it('60문항이 시험 비중과 같은 비율로 나뉜다', () => {
    expect(countsOf(questions)).toEqual([18, 15, 12, 9, 6])
    expect(countsOf(questions).map((n) => (n / questions.length) * 100)).toEqual(Object.values(track.categoryWeights!))
    expect(['cli-command', 'yaml-blank', 'short-answer'].map((t) => questions.filter((q) => q.type === t).length)).toEqual([24, 20, 16])
    expect(questions.filter((q) => q.subcategory === 'cka-gateway').length).toBeGreaterThanOrEqual(3)
    expect(new Set(questions.map((q) => q.id)).size).toBe(60)
  })

  it('모든 문항이 형식에 맞고 공식 문서와 검색어가 있다', () => {
    for (const q of questions) {
      expect(validateQuestion(q), q.id).toEqual([])
      expect(q.docsRef!.url, q.id).toMatch(/^https:\/\/(kubernetes\.io\/docs|helm\.sh\/docs|gateway-api\.sigs\.k8s\.io)\//)
      expect(q.docsRef!.keywords, q.id).toBeTruthy()
    }
    const labs = questions.flatMap((q) => q.localLab ?? [])
    expect(labs.length).toBeGreaterThanOrEqual(30)
    for (const lab of labs) {
      expect(lab).toContain('kind create cluster --name cka-lab --wait 2m\n')
      expect(lab.endsWith('\nkind delete cluster --name cka-lab')).toBe(true)
      // 입력을 기다리는 명령은 함께 붙여 넣은 다음 줄을 삼키고, --watch는 끝나지 않는다.
      expect(lab).not.toMatch(/^kubectl (?:(?! -- ).)* (-it|-i|--watch|-w)( |$)/m)
    }
  })

  it('카드는 영역마다 8장, 치트시트는 5개이다', () => {
    expect(countsOf(flashcards)).toEqual([8, 8, 8, 8, 8])
    expect(cheatsheets.map((s) => s.id)).toEqual([
      'sheet-cka-kubectl',
      'sheet-cka-cluster',
      'sheet-cka-network',
      'sheet-cka-workloads',
      'sheet-cka-troubleshoot',
    ])
  })

  it('세 시험을 합치면 258문항, 카드 156장, 치트시트 19개이다', () => {
    expect(QUESTIONS.length + EIP_WRITTEN.questions.length + questions.length).toBe(258)
    expect(FLASHCARDS.length + EIP_WRITTEN.flashcards.length + flashcards.length).toBe(156)
    expect(CHEATSHEETS.length + EIP_WRITTEN.cheatsheets.length + cheatsheets.length).toBe(19)
  })
})

describe('YAML 빈칸과 명령', () => {
  const blanks = questions.filter((q) => q.type === 'yaml-blank')

  it.each(blanks.map((q) => [q.id, q] as const))('%s의 정답을 채우면 올바른 매니페스트가 된다', (_, q) => {
    const answers = q.answers[0]!.split(',').map((a) => a.trim())
    const source = fillBlanks(q.code!.content, answers)
    expect(blankLabels(source)).toEqual([])
    for (const doc of parseAllDocuments(source)) {
      expect(doc.errors).toEqual([])
      const resource = doc.toJS()
      expect(resource.apiVersion).toMatch(/^([a-z0-9.]+\/)?v\d+$/)
      expect(resource.kind).toMatch(/^[A-Z]/)
      expect(resource.metadata.name).toBeTruthy()
    }
    expect(gradeAnswer(answers.join(', '), q).isCorrect).toBe(true)
    // 칸이 서로 바뀌면 오답이다.
    expect(gradeAnswer([...answers].reverse().join(', '), q).isCorrect).toBe(false)
  })

  it('가중치와 기본 거부 정책이 뜻한 값으로 채워진다', () => {
    const filled = (id: string) => {
      const q = byId.get(id)!
      return parseAllDocuments(fillBlanks(q.code!.content, q.answers[0]!.split(',').map((a) => a.trim())))[0]!.toJS()
    }
    expect(filled('cka-net-10').spec.rules[0].backendRefs.map((b: { weight: number }) => b.weight)).toEqual([90, 10])
    expect(filled('cka-net-02').spec.podSelector).toEqual({})
    const probe = filled('cka-ts-08').spec.containers[0].startupProbe
    expect(probe.periodSeconds * probe.failureThreshold).toBe(120)
  })

  it('sudo를 붙인 명령도 같은 명령으로 본다', () => {
    const { answers } = byId.get('cka-arch-10')!
    expect(compareCli('sudo etcdutl --data-dir /var/lib/etcd-restore snapshot restore /opt/backup/etcd.db', answers).isCorrect).toBe(true)
    expect(compareCli('sudo etcdctl snapshot restore /opt/backup/etcd.db --data-dir=/var/lib/etcd-restore', answers).isCorrect).toBe(false)
    expect(compareCli('sudo', answers).isCorrect).toBe(false)
  })
})

describe('CKA 모의고사', () => {
  it('20문항 120분은 6:5:4:3:2, 10문항 60분은 3:3:2:1:1이다', () => {
    expect(track.examSizes!.map((s) => [s.total, s.minutes])).toEqual([[20, 120], [10, 60]])
    expect(DOMAINS.map((id) => sizeCounts(full!)[id])).toEqual([6, 5, 4, 3, 2])
    expect(DOMAINS.map((id) => sizeCounts(quick!)[id])).toEqual([3, 3, 2, 1, 1])
    for (const size of track.examSizes!) {
      const counts = sizeCounts(size)
      expect(fitCounts(counts, questions)).toEqual(counts)
      const picked = generateMockExam(questions, { rng: createRng(7), counts })
      expect(picked).toHaveLength(size.total)
      expect(countsOf(picked)).toEqual(DOMAINS.map((id) => counts[id]))
      const points = DOMAINS.map((id) => questionPoints(picked.map((q) => q.category), id, track) * counts[id]!)
      expect(points.map((p) => Math.round(p))).toEqual([30, 25, 20, 15, 10])
    }
  })

  it('66점부터 합격이고 과락은 없다', () => {
    const sit = (correct: number[]) => {
      const picked = generateMockExam(questions, { rng: createRng(3), counts: sizeCounts(full!) })
      const left = new Map(DOMAINS.map((id, i) => [id, correct[i]!]))
      const session: MockSession = {
        id: 'exam-cka',
        startedAt: NOW.toISOString(),
        limitSec: 7200,
        questionIds: picked.map((q) => q.id),
        answers: Object.fromEntries(
          picked.flatMap((q) => {
            const n = left.get(q.category)!
            left.set(q.category, n - 1)
            return n > 0 ? [[q.id, q.answers[0]!]] : []
          }),
        ),
        flags: [],
        current: 0,
      }
      return gradeSession(session, byId, {}, LATER, undefined, track).record
    }
    // 20문항이면 모든 문항이 5점이라 13문항은 65점, 14문항은 70점이다.
    expect(sit([6, 5, 2, 0, 0])).toMatchObject({ score: 65, passed: false })
    expect(sit([6, 5, 3, 0, 0])).toMatchObject({ score: 70, passed: true })
    expect(sit([6, 5, 3, 0, 0]).failedCategories).toBeUndefined()
    expect(sit([6, 5, 4, 3, 2])).toMatchObject({ score: 100, passed: true })
  })

  it('합격선 바로 위와 아래를 가른다', () => {
    const at = (correct: number) =>
      judge({ 'cka-troubleshoot': { correct, total: 100 }, 'cka-arch': { correct, total: 100 }, 'cka-net': { correct, total: 100 }, 'cka-workloads': { correct, total: 100 }, 'cka-storage': { correct, total: 100 } }, track)
    expect(at(65)).toMatchObject({ score: 65, passed: false })
    expect(at(66)).toMatchObject({ score: 66, passed: true })
  })

  it('응시 화면에 시험에서 볼 수 있는 문서 세 곳을 보여 준다', () => {
    expect(track.features.openBookDocs!.flatMap((d) => d.hud ?? [])).toEqual(['Kubernetes 문서', 'Gateway API', 'Helm'])
  })
})

describe('통합 정적 페이지', () => {
  const theme = themeCss(indexCss)
  const groups = [
    { track: TRACKS['eip-practical'], sheets: CHEATSHEETS },
    { track: TRACKS['eip-written'], sheets: EIP_WRITTEN.cheatsheets },
    { track: TRACKS.cka, sheets: cheatsheets },
  ]

  it('사이트맵에 서로 다른 주소 21개가 있다', () => {
    const urls = [...renderSitemap(groups.flatMap((g) => g.sheets)).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]!)
    expect(urls).toHaveLength(21)
    expect(new Set(urls).size).toBe(21)
    expect(urls.slice(0, 2)).toEqual([`${SITE}/`, `${SITE}/cheatsheets/`])
    expect(urls).toContain(`${SITE}/cheatsheets/sheet-w-db/`)
    expect(urls).toContain(`${SITE}/cheatsheets/sheet-cka-network/`)
  })

  it('목차가 시험 세 개로 나뉘고 치트시트 19개로 이어진다', () => {
    const html = renderIndexPage(groups, theme)
    const sections = html.split('<section class="track"').slice(1)
    expect(sections.map((s) => s.match(/id="([^"]+)"/)![1])).toEqual(['eip-practical', 'eip-written', 'cka'])
    expect(sections.map((s) => s.match(/href="\/cheatsheets\/sheet-/g)!.length)).toEqual([10, 4, 5])
  })

  it('페이지마다 자기 시험의 이름과 앱 주소를 쓴다', () => {
    for (const { track: t, sheets } of groups.slice(1)) {
      for (const sheet of sheets) {
        const html = renderSheetPage(sheet, sheets, t, theme)
        expect(html).toContain(`· ${t.name} 요약집</title>`)
        expect(html).toContain(`href="/#${t.id}/practice"`)
        expect(html).toContain(`href="/#${t.id}/study"`)
        expect(html).not.toMatch(/정보처리기사 실기|href="\/#practice"|\*\*|undefined/)
      }
    }
  })
})
