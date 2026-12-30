import { describe, expect, it } from 'vitest'
import { CKA_CATEGORIES } from '../../data/categories.ts'
import { CKA } from '../../data/tracks/cka/index.ts'
import { CKA_MOCK_SETS } from '../../data/tracks/cka/mockSets.ts'
import { TRACKS } from '../../data/tracks.ts'
import {
  buildYamlEditorText,
  CKA_SNIPPETS,
  clusterContextOf,
  completeCkaCommand,
  evalCkaShell,
  extractChecklist,
  extractYamlAnswers,
  lintYamlEditor,
  searchCkaSnippets,
} from '../ckaSim.ts'
import { diffLines, diffTokens } from '../diff.ts'
import { examSetLabel } from '../format.ts'
import { gradeAnswer } from '../grading.ts'
import { APP_NAME, APP_TITLE } from '../route.ts'
import { buildWrongNotesMarkdown } from '../wrongNotes.ts'

const byId = new Map(CKA.questions.map((q) => [q.id, q]))

describe('Wave 11: CKA PSI 시뮬레이터 및 YAML 브리지', () => {
  it('컨텍스트 전환과 미전환 경고를 정확히 처리한다', () => {
    const q = byId.get('cka-wl-01')!
    const ctx = clusterContextOf(q)
    expect(ctx).toBe('k8s-c4-wl')

    // 전환 전 실행하면 경고가 포함된다.
    const warn = evalCkaShell('k rollout history deploy/web -n prod', q, 'default')
    expect(warn.tone).toBe('warn')
    expect(warn.output).toContain('지정 컨텍스트')

    // 컨텍스트 전환
    const switched = evalCkaShell(`kubectl config use-context ${ctx}`, q, 'default')
    expect(switched.nextContext).toBe(ctx)
    expect(switched.tone).toBe('ok')

    // 정답 명령 실행 (practice 채점 모드)
    const ok = evalCkaShell('k rollout undo deploy/web --to-revision=2 -n prod', q, ctx, { revealGrade: true })
    expect(ok.tone).toBe('ok')
    expect(ok.recordedAnswer).toContain('rollout undo')
    expect(gradeAnswer(ok.recordedAnswer!, q).isCorrect).toBe(true)
  })

  it('YAML 에디터 2-way 브리지가 20개 YAML 빈칸 문항을 모두 정확히 왕복한다', () => {
    const yamlQuestions = CKA.questions.filter((q) => q.type === 'yaml-blank')
    expect(yamlQuestions).toHaveLength(20)
    for (const q of yamlQuestions) {
      const expected = q.answers[0]!
      const edited = buildYamlEditorText(q, expected)
      expect(lintYamlEditor(edited).remainingBlanks, q.id).toEqual([])
      const extracted = extractYamlAnswers(edited, q.code!.content)
      expect(gradeAnswer(extracted, q).isCorrect, q.id).toBe(true)
    }
  })

  it('YAML 에디터가 Tab 문자를 오류로 감지하고 apply 시 차단한다', () => {
    const q = byId.get('cka-wl-04')!
    const bad = 'apiVersion: v1\n\tkind: Pod'
    expect(lintYamlEditor(bad).valid).toBe(false)
    const res = evalCkaShell('kubectl apply -f manifest.yaml', q, clusterContextOf(q), { yamlText: bad })
    expect(res.tone).toBe('err')
    expect(res.recordedAnswer).toBeUndefined()
  })

  it('Tab 자동완성과 공식 스니펫 검색, 체크리스트 추출이 동작한다', () => {
    const q = byId.get('cka-wl-01')!
    expect(completeCkaCommand('kubectl config u', q)).toBe(`kubectl config use-context ${clusterContextOf(q)}`)
    expect(completeCkaCommand('k run x --dry', q)).toBe('k run x --dry-run=client -o yaml')
    expect(CKA_SNIPPETS.length).toBeGreaterThanOrEqual(10)
    expect(searchCkaSnippets('etcd').length).toBeGreaterThanOrEqual(1)
    expect(extractChecklist(q.prompt).length).toBeGreaterThanOrEqual(2)
  })
})

describe('Wave 11: CKA 고정 17문항 세트 1~3회', () => {
  it('3회차가 모두 17문항(5:4:3:3:2)이고 서로 겹치지 않는다', () => {
    expect(CKA.mockSets).toHaveLength(3)
    expect(TRACKS.cka.features.fixedSets).toBe(true)
    const allIds: string[] = []
    for (const set of CKA_MOCK_SETS) {
      expect(set.questionIds).toHaveLength(17)
      expect(examSetLabel(set.id)).toBe(`고정 ${set.round}회`)
      const counts = CKA_CATEGORIES.map(
        (c) => set.questionIds.filter((id) => byId.get(id)?.category === c.id).length,
      )
      expect(counts).toEqual([5, 4, 3, 3, 2])
      allIds.push(...set.questionIds)
    }
    expect(new Set(allIds).size).toBe(51)
  })
})

describe('Wave 11: Diff 비교, 오답 노트, Nody Pass 브랜드', () => {
  it('토큰 Diff와 줄 Diff가 차이를 정확히 짚는다', () => {
    const tok = diffTokens('kubectl get pod -n dev', 'kubectl get pods -n prod')
    expect(tok.userSegments.some((s) => s.kind === 'removed' && s.text === 'dev')).toBe(true)
    expect(tok.expectedSegments.some((s) => s.kind === 'added' && s.text === 'prod')).toBe(true)

    const lines = diffLines('㉠ configMapKeyRef\n㉡ volumeMounts', '㉠ configMapRef\n㉡ volumeMounts')
    expect(lines[0]!.same).toBe(false)
    expect(lines[1]!.same).toBe(true)
  })

  it('오답 노트 Markdown에 문제·내 답·정답·공식 문서가 모두 들어간다', () => {
    const q = byId.get('cka-wl-01')!
    const md = buildWrongNotesMarkdown('CKA 오답 노트', TRACKS.cka, [{ question: q, userAnswer: 'k rollout undo deploy/web' }])
    expect(md).toContain('# CKA 오답 노트')
    expect(md).toContain(q.title)
    expect(md).toContain('k rollout undo deploy/web')
    expect(md).toContain(q.answers[0]!)
    expect(md).toContain(q.docsRef!.url)
  })

  it('브랜드가 Nody Pass로 통일되어 있다', () => {
    expect(APP_NAME).toBe('Nody Pass')
    expect(APP_TITLE).toBe('Nody Pass · 정처기 실기·필기·CKA')
  })
})
