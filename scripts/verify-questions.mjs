// 문제 은행 검증: 코드 문제는 실제로 컴파일·실행하고, SQL과 계산 문제는 독립적으로 다시 계산한다.
// Node의 TypeScript 타입 제거 기능으로 src의 .ts 파일을 직접 불러온다 (Node 22.18 이상).
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual, promisify } from 'node:util'
import { parseAllDocuments } from 'yaml'
import { CHEATSHEETS } from '../src/data/cheatsheets.ts'
import { FLASHCARDS } from '../src/data/flashcards.ts'
import { MOCK_SET_COUNTS, MOCK_SETS } from '../src/data/mockSets.ts'
import { NCS_DOMAINS } from '../src/data/ncsDomains.ts'
import { ALL_CATEGORIES, CATEGORIES } from '../src/data/categories.ts'
import { CKA } from '../src/data/tracks/cka/index.ts'
import { EIP_WRITTEN } from '../src/data/tracks/eipWritten/index.ts'
import { TRACK_META } from '../src/data/tracks/meta.ts'
import { TRACKS } from '../src/data/tracks.ts'
import { QUESTIONS } from '../src/data/questions/index.ts'
import { blankLabels, fillBlanks } from '../src/lib/blanks.ts'
import { QUESTION_META } from '../src/data/questions/meta.ts'
import { compareCli, tokenize } from '../src/lib/kubectl.ts'
import { evaluateRubric, gradeAnswer, parseKeywordGroups } from '../src/lib/grading.ts'
import { SUBCATEGORIES_BY_CATEGORY, validateQuestion } from '../src/lib/storage.ts'
import { TREND_TAG } from '../src/lib/tags.ts'
import { varSteps } from '../src/lib/trace.ts'
import { buildIndexSource, buildTrackIndexSource, INDEX_PATH, TRACK_INDEX_PATH } from './generate-question-index.mjs'
import { computeCalculations, computeWrittenChoices, runSql, SQL_FIXTURES, SQL_WRITING_CHECKS } from './reference-answers.mjs'

const errors = []
const fail = (where, message) => errors.push(`${where}: ${message}`)

// ---------- 1. 코드 문제 실행 ----------

const MIN_CODE = { c: 13, java: 13, python: 13 }
/** 변수 값을 직접 채우며 추적할 수 있는 문제의 언어별 최소 개수 */
const MIN_TRACED = 4

const execute = promisify(execFile)

async function run(command, args, cwd) {
  const { stdout } = await execute(command, args, { cwd, encoding: 'utf8', timeout: 60_000 })
  return stdout
}

/** clang을 먼저 쓰고, 없으면 gcc나 cc로 대신한다. */
async function findCompiler() {
  for (const command of ['clang', 'gcc', 'cc']) {
    try {
      await run(command, ['--version'])
      return command
    } catch {
      // 다음 후보를 찾는다.
    }
  }
  return undefined
}
const C_COMPILER = await findCompiler()

const RUNNERS = {
  async c(dir, source) {
    writeFileSync(join(dir, 'main.c'), source)
    if (!C_COMPILER) throw new Error('C 컴파일러(clang, gcc, cc)를 찾지 못했습니다')
    // 경고는 오류로, 정의되지 않은 동작과 메모리 오류는 실행 중단으로 처리한다.
    // break가 빠진 switch는 출제 의도이므로 gcc의 -Wextra에 든 fallthrough 경고만 끈다.
    await run(C_COMPILER, ['-std=c11', '-Wall', '-Wextra', '-Werror', '-Wno-implicit-fallthrough', '-fsanitize=address,undefined', '-fno-sanitize-recover=all', 'main.c', '-o', 'main'], dir)
    return run(join(dir, 'main'), [], dir)
  },
  async java(dir, source) {
    writeFileSync(join(dir, 'Main.java'), source)
    // 인스턴스로 static 메서드를 호출하는 것은 출제 의도이므로 static 경고만 끈다.
    await run('javac', ['-encoding', 'UTF-8', '-Xlint:all,-static', '-Werror', 'Main.java'], dir)
    return run('java', ['-Dstdout.encoding=UTF-8', '-cp', dir, 'Main'], dir)
  },
  async python(dir, source) {
    writeFileSync(join(dir, 'main.py'), source)
    return run('python3', ['-W', 'error', 'main.py'], dir)
  },
}

const REQUIRED_SNIPPETS = {
  c: ['#include <stdio.h>', 'int main(void)'],
  java: ['public class Main', 'public static void main(String[] args)'],
  python: ['print('],
}

const codeQuestions = QUESTIONS.filter((q) => q.type === 'code-trace')
const passed = { c: 0, java: 0, python: 0 }
const root = mkdtempSync(join(tmpdir(), 'verify-questions-'))

async function verifyCode(q) {
  const language = q.code?.language
  const runner = RUNNERS[language]
  if (!runner || language !== q.subcategory) {
    fail(q.id, `실행할 수 없는 언어이거나 subcategory와 다릅니다 (${language})`)
    return
  }
  for (const snippet of REQUIRED_SNIPPETS[language]) {
    if (!q.code.content.includes(snippet)) fail(q.id, `코드에 "${snippet}"가 없습니다`)
  }
  const dir = join(root, q.id)
  mkdirSync(dir)
  try {
    // 프로그램 끝의 줄바꿈 하나만 제외하고 글자 단위로 비교한다.
    const stdout = (await runner(dir, `${q.code.content}\n`)).replace(/\n$/, '')
    if (stdout === q.answers[0]) {
      passed[language] += 1
      console.log(`  통과 ${q.id}`)
    } else {
      fail(q.id, `출력 불일치\n    실제: ${JSON.stringify(stdout)}\n    정답: ${JSON.stringify(q.answers[0])}`)
    }
  } catch (error) {
    fail(q.id, `컴파일 또는 실행 실패\n${error.stderr || error.message}`)
  }
}

// ---------- 1-2. 코드 빈칸 치환 실행 ----------

const MIN_BLANKS = 3
const blankQuestions = QUESTIONS.filter((q) => q.type === 'code-blank')
let blankPassed = 0
let variantCount = 0

/** 대표 정답으로 채운 답안과, 한 칸만 다른 허용 정답으로 바꾼 답안을 모두 만든다. */
function blankVariants(q) {
  const first = q.answers[0].split(',').map((a) => a.trim())
  const variants = new Map([[first.join(), first]])
  for (const row of q.answers.slice(1)) {
    row.split(',').forEach((cell, i) => {
      for (const option of cell.split('|').map((a) => a.trim())) {
        const variant = first.with(i, option)
        variants.set(variant.join(), variant)
      }
    })
  }
  return [...variants.values()]
}

async function verifyBlanks(q) {
  const runner = RUNNERS[q.code?.language]
  if (!runner || q.code.language !== q.subcategory) return fail(q.id, '실행할 수 없는 언어이거나 subcategory와 다릅니다')
  if (!q.expectedOutput) return fail(q.id, 'expectedOutput이 없습니다')
  for (const snippet of REQUIRED_SNIPPETS[q.code.language]) {
    if (!q.code.content.includes(snippet)) fail(q.id, `코드에 "${snippet}"가 없습니다`)
  }
  let ok = true
  for (const [i, answers] of blankVariants(q).entries()) {
    const source = fillBlanks(q.code.content, answers)
    const dir = join(root, `${q.id}-${i}`)
    mkdirSync(dir)
    try {
      if (blankLabels(source).length > 0) throw new Error('채우지 못한 빈칸이 있습니다')
      const stdout = (await runner(dir, `${source}\n`)).replace(/\n$/, '')
      if (stdout !== q.expectedOutput) {
        throw new Error(`출력 불일치\n    실제: ${JSON.stringify(stdout)}\n    기대: ${JSON.stringify(q.expectedOutput)}`)
      }
      if (!gradeAnswer(answers.join(', '), q).isCorrect) throw new Error('채점에서 오답 처리됩니다')
      variantCount += 1
    } catch (error) {
      ok = false
      fail(q.id, `빈칸 [${answers.join(' / ')}]: ${error.stderr || error.message}`)
    }
  }
  if (ok) {
    blankPassed += 1
    console.log(`  통과 ${q.id}`)
  }
}

// ---------- 1-3. 4지선다의 코드와 SQL 실행 ----------

const NEW_TRACKS = { 'eip-written': EIP_WRITTEN, cka: CKA }
const newQuestions = Object.values(NEW_TRACKS).flatMap((t) => t.questions)
const choiceCode = newQuestions.filter((q) => q.type === 'multiple-choice' && q.code)
let choicePassed = 0

/** 코드가 있는 4지선다는 실행 결과가 정답 보기와 같고 다른 보기와는 달라야 한다. */
async function verifyChoice(q) {
  const expected = q.choices[Number(q.answers[0]) - 1]
  const language = q.code.language
  const dir = join(root, q.id)
  mkdirSync(dir)
  try {
    let actual
    if (language === 'sql') {
      if (!SQL_FIXTURES[q.id]) throw new Error('SQL 검증용 테이블이 없습니다')
      // 보기는 한 행의 값을 쉼표로 나눠 적는다.
      actual = runSql(SQL_FIXTURES[q.id], q.code.content).replaceAll(' ', ', ')
    } else if (RUNNERS[language]) {
      actual = (await RUNNERS[language](dir, `${q.code.content}\n`)).replace(/\n$/, '')
    } else throw new Error(`실행할 수 없는 언어입니다 (${language})`)
    if (actual !== expected) throw new Error(`실행 결과 ${JSON.stringify(actual)}, 정답 보기 ${JSON.stringify(expected)}`)
    choicePassed += 1
  } catch (error) {
    fail(q.id, `4지선다 검증 실패: ${error.stderr || error.message}`)
  }
}

try {
  // 문제끼리 서로 영향을 주지 않으므로 몇 개씩 동시에 실행한다.
  const pending = [...codeQuestions.map((q) => () => verifyCode(q)), ...blankQuestions.map((q) => () => verifyBlanks(q)), ...choiceCode.map((q) => () => verifyChoice(q))]
  const worker = async () => {
    while (pending.length > 0) await pending.shift()()
  }
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker))
} finally {
  rmSync(root, { recursive: true, force: true })
}
for (const [language, count] of Object.entries(MIN_CODE)) {
  const actual = codeQuestions.filter((q) => q.subcategory === language).length
  if (actual < count) fail(language, `코드 문제 수 ${actual}개 (최소 ${count}개)`)
  const blanks = blankQuestions.filter((q) => q.subcategory === language).length
  if (blanks < MIN_BLANKS) fail(language, `코드 빈칸 문제 수 ${blanks}개 (최소 ${MIN_BLANKS}개)`)
  const traced = codeQuestions.filter((q) => q.subcategory === language && varSteps(q).length > 0).length
  if (traced < MIN_TRACED) fail(language, `직접 추적할 수 있는 문제가 ${traced}개입니다 (최소 ${MIN_TRACED}개)`)
}

// ---------- 2. SQL 실행 결과와 계산 문제 ----------

let sqlPassed = 0
const sqlQuestions = QUESTIONS.filter((q) => q.type === 'sql-output')
for (const q of sqlQuestions) {
  const fixture = SQL_FIXTURES[q.id]
  if (!fixture) {
    fail(q.id, 'SQL 검증용 테이블이 없습니다')
    continue
  }
  try {
    const actual = runSql(fixture, q.code.content)
    if (actual === q.answers[0]) sqlPassed += 1
    else fail(q.id, `SQL 결과 불일치: 실제 ${JSON.stringify(actual)}, 정답 ${JSON.stringify(q.answers[0])}`)
  } catch (error) {
    fail(q.id, `SQL 실행 실패: ${error.message}`)
  }
}

let writingPassed = 0
const writingChecks = Object.entries(SQL_WRITING_CHECKS)
for (const [id, check] of writingChecks) {
  try {
    const problem = check(QUESTIONS.find((q) => q.id === id))
    if (problem === null) writingPassed += 1
    else fail(id, problem)
  } catch (error) {
    fail(id, `SQL 작성형 검증 실패: ${error.message}`)
  }
}

let calculationPassed = 0
const calculated = computeCalculations()
const calculationQuestions = QUESTIONS.filter((q) => q.type === 'calculation')
for (const q of calculationQuestions) {
  if (calculated[q.id] === q.answers[0]) calculationPassed += 1
  else fail(q.id, `계산 결과 불일치: 실제 ${calculated[q.id]}, 정답 ${q.answers[0]}`)
}

// ---------- 3. 스키마와 글쓰기 규칙 ----------

const MIN_PER_CATEGORY = {
  programming: 48,
  'sql-db': 25,
  'network-security': 20,
  'sw-engineering': 25,
}
const MIN_ESSAYS = 6
const MIN_FLASHCARDS = 76
/** 최신기출경향 태그가 붙은 문제의 최소 개수 */
const MIN_TREND = 18
/** 첫 화면에서 받는 문제 인덱스의 최대 크기 */
const MAX_INDEX_KB = 12
const REQUIRED_SHEETS = [
  'sheet-coupling-cohesion',
  'sheet-normalization',
  'sheet-design-pattern',
  'sheet-testing',
  'sheet-network',
  'sheet-security',
  'sheet-os',
  'sheet-2027-trend',
]

function checkUnique(items, label) {
  const seen = new Set()
  for (const { id } of items) {
    if (seen.has(id)) fail(label, `ID 중복: ${id}`)
    seen.add(id)
  }
}

/** 객체 안의 모든 문자열에서 굵게 표시, 로컬 경로, 빈 문자열을 찾는다. */
function checkTexts(where, value, isCode = false) {
  if (typeof value === 'string') {
    if (value.trim() === '') fail(where, '빈 문자열이 있습니다')
    if (!isCode && value.includes('**')) fail(where, `굵게 표시가 있습니다: ${value.slice(0, 40)}`)
    if (/\/Users\/|\/home\/|[A-Z]:\\Users/.test(value)) fail(where, '로컬 절대 경로가 있습니다')
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) checkTexts(where, child, isCode || key === 'code')
  }
}

checkUnique(QUESTIONS, '문제')
checkUnique(FLASHCARDS, '플래시카드')
checkUnique(CHEATSHEETS, '치트시트')

for (const c of CATEGORIES) {
  const actual = QUESTIONS.filter((q) => q.category === c.id).length
  const minimum = MIN_PER_CATEGORY[c.id]
  if (actual < minimum) fail(c.id, `문제 수 ${actual}개 (최소 ${minimum}개)`)
  if (c.subcategories.join() !== SUBCATEGORIES_BY_CATEGORY[c.id].join()) {
    fail(c.id, '카테고리 메타데이터와 저장소 검증 목록의 subcategory가 다릅니다')
  }
}

const trendCount = QUESTIONS.filter((q) => q.tags.includes(TREND_TAG)).length
if (trendCount < MIN_TREND) fail(TREND_TAG, `${trendCount}개 (최소 ${MIN_TREND}개)`)

const essays = QUESTIONS.filter((q) => q.type === 'essay')
if (essays.length < MIN_ESSAYS) fail('약술형', `${essays.length}개 (최소 ${MIN_ESSAYS}개)`)
for (const q of essays) {
  const groups = parseKeywordGroups(q.answers[1] ?? '')
  if (groups.length < 3) fail(q.id, '필수 키워드가 3개 이상 필요합니다')
  if (q.rubricKeywords?.length !== groups.length) fail(q.id, 'rubricKeywords와 키워드 그룹의 수가 다릅니다')
  const missing = evaluateRubric(q.answers[0], q).filter((item) => !item.matched)
  if (missing.length > 0) fail(q.id, `모범 답안에 없는 키워드: ${missing.map((m) => m.label).join(', ')}`)
  // 지문을 그대로 옮겨 적은 답이 정답 처리되면 채점 기준이 느슨한 것이다.
  if (gradeAnswer(q.prompt, q).isCorrect) fail(q.id, '지문만 베껴 써도 정답 처리됩니다')
}

for (const q of QUESTIONS) {
  for (const message of validateQuestion(q)) fail(q.id, message)
  checkTexts(q.id, q)
  if (q.source !== 'builtin') fail(q.id, 'source가 builtin이 아닙니다')
  if (q.tags.length === 0) fail(q.id, 'tags가 비어 있습니다')
  if (q.explanation.length < 40) fail(q.id, '해설이 너무 짧습니다')
  if (new Set(q.answers).size !== q.answers.length) fail(q.id, '정답 목록에 중복이 있습니다')
  if ((q.type === 'code-trace' || q.type === 'code-blank' || q.type === 'calculation') && !(q.traceSteps?.length >= 3)) {
    fail(q.id, 'traceSteps가 3단계 이상 필요합니다')
  }
  if (q.type === 'code-trace' || q.type === 'code-blank') {
    const lines = q.code.content.split('\n')
    if (lines.length < 5 || lines.length > 40) fail(q.id, `코드 줄 수가 범위를 벗어났습니다 (${lines.length}줄)`)
    if (lines.some((line) => /\s$/.test(line))) fail(q.id, '코드 줄 끝에 공백이 있습니다')
    for (const step of q.traceSteps ?? []) {
      if (!step.line) fail(q.id, `traceSteps "${step.title}"에 줄 번호가 없습니다`)
      else if (!lines[step.line - 1]?.trim()) fail(q.id, `traceSteps "${step.title}"가 빈 줄을 가리킵니다`)
    }
    // 풀이에 적은 값과 직접 추적의 정답이 어긋나지 않는지 확인한다.
    for (const step of varSteps(q)) {
      for (const [name, value] of Object.entries(step.vars)) {
        if (!`${step.state} ${step.note ?? ''}`.includes(value)) fail(q.id, `"${step.title}"의 ${name} = ${value}가 풀이에 없습니다`)
      }
    }
  }
  // 힌트가 대표 정답을 그대로 노출하지 않는지 확인한다. 한두 글자 정답은 우연히 겹칠 수 있어 제외한다.
  if (q.answers[0].length > 2 && q.hints.some((h) => h.includes(q.answers[0]))) {
    fail(q.id, '힌트에 정답이 들어 있습니다')
  }
  if (q.type === 'code-blank') {
    for (const answer of q.answers[0].split(',').map((a) => a.trim())) {
      if (answer.length > 2 && [q.prompt, ...q.hints].some((text) => text.includes(answer))) {
        fail(q.id, `지문이나 힌트에 빈칸의 정답이 들어 있습니다: ${answer}`)
      }
    }
  }
  const alternatives = q.matchMode === 'keyword-all' ? q.answers.slice(0, 1) : q.answers
  for (const answer of alternatives) {
    if (!gradeAnswer(answer, q).isCorrect) fail(q.id, `등록된 정답이 채점에서 오답 처리됩니다: ${answer}`)
  }
}

if (FLASHCARDS.length < MIN_FLASHCARDS) fail('플래시카드', `${FLASHCARDS.length}장 (최소 ${MIN_FLASHCARDS}장)`)
for (const card of FLASHCARDS) {
  checkTexts(card.id, card)
  if (!card.front || !card.back || card.tags.length === 0) fail(card.id, '필수 항목이 비어 있습니다')
  if (!SUBCATEGORIES_BY_CATEGORY[card.category]?.includes(card.subcategory)) {
    fail(card.id, 'subcategory가 category에 속하지 않습니다')
  }
}
for (const c of CATEGORIES) {
  const count = FLASHCARDS.filter((card) => card.category === c.id).length
  if (count < 8) fail('플래시카드', `${c.label} 카드가 부족합니다 (${count}장)`)
}

for (const id of REQUIRED_SHEETS) {
  if (!CHEATSHEETS.some((s) => s.id === id)) fail('치트시트', `${id}가 없습니다`)
}
for (const sheet of CHEATSHEETS) {
  checkTexts(sheet.id, sheet)
  if (!(sheet.category in SUBCATEGORIES_BY_CATEGORY)) fail(sheet.id, 'category가 올바르지 않습니다')
  if (sheet.sections.length === 0 || sheet.pitfalls.length === 0) fail(sheet.id, '내용이 비어 있습니다')
  for (const section of sheet.sections) {
    if (!section.items?.length && !section.table?.rows.length) fail(sheet.id, `"${section.heading}"이 비어 있습니다`)
    // 핵심 가리기는 첫 열의 이름으로 칸을 구분한다.
    const names = (section.table?.rows ?? []).map((row) => row[0])
    if (new Set(names).size !== names.length) fail(sheet.id, `"${section.heading}" 표의 첫 열에 같은 값이 있습니다`)
    for (const row of section.table?.rows ?? []) {
      if (row.length !== section.table.headers.length) fail(sheet.id, `"${section.heading}" 표의 열 수가 다릅니다`)
    }
  }
}

// ---------- 4. 고정 모의고사와 주요항목 매핑 ----------

const EXPECTED_SETS = 5
if (MOCK_SETS.length !== EXPECTED_SETS) fail('고정 모의고사', `${MOCK_SETS.length}세트 (필요 ${EXPECTED_SETS}세트)`)
const questionById = new Map(QUESTIONS.map((q) => [q.id, q]))
const usedIn = new Map()
for (const [i, set] of MOCK_SETS.entries()) {
  if (set.id !== `set-${i + 1}` || set.round !== i + 1) fail(set.id, '회차 id나 순서가 올바르지 않습니다')
  if (set.questionIds.length !== 20) fail(set.id, `문항 수 ${set.questionIds.length}개 (필요 20개)`)
  for (const id of set.questionIds) {
    if (!questionById.has(id)) fail(set.id, `존재하지 않는 문제: ${id}`)
    if (usedIn.has(id)) fail(set.id, `${usedIn.get(id)}과 겹치는 문제: ${id}`)
    usedIn.set(id, set.id)
  }
  for (const c of CATEGORIES) {
    const actual = set.questionIds.filter((id) => questionById.get(id)?.category === c.id).length
    if (actual !== MOCK_SET_COUNTS[c.id] || actual !== c.examCount) {
      fail(set.id, `${c.label} ${actual}문항 (필요 ${c.examCount}문항)`)
    }
  }
}

if (NCS_DOMAINS.length !== 12) fail('주요항목', `${NCS_DOMAINS.length}개 (필요 12개)`)
let mapped = 0
for (const [label, items, key] of [['문제', QUESTIONS, 'questionIds'], ['카드', FLASHCARDS, 'cardIds']]) {
  const known = new Set(items.map((item) => item.id))
  const seen = new Set()
  for (const domain of NCS_DOMAINS) {
    if (key === 'questionIds' && domain.questionIds.length === 0) fail(domain.id, '문제가 없습니다')
    for (const id of domain[key]) {
      if (!known.has(id)) fail(domain.id, `존재하지 않는 ${label}: ${id}`)
      if (seen.has(id)) fail(domain.id, `두 번 넣은 ${label}: ${id}`)
      seen.add(id)
    }
  }
  for (const id of known) {
    if (seen.has(id)) mapped += 1
    else fail(id, `주요항목이 정해지지 않은 ${label}입니다`)
  }
}

// ---------- 5. 첫 화면용 문제 인덱스 ----------

if (buildIndexSource(QUESTIONS) !== readFileSync(INDEX_PATH, 'utf8')) {
  fail('문제 인덱스', '문제와 다릅니다. `pnpm generate:index`로 다시 만드세요')
}
let indexed = 0
if (QUESTION_META.length !== QUESTIONS.length) fail('문제 인덱스', `${QUESTION_META.length}문항 (필요 ${QUESTIONS.length}문항)`)
for (const [i, q] of QUESTIONS.entries()) {
  const { id, category, subcategory, type, difficulty, title, tags, source } = q
  const expected = { id, category, subcategory, type, difficulty, title, tags, source }
  if (isDeepStrictEqual(QUESTION_META[i], expected)) indexed += 1
  else fail(q.id, '문제 인덱스의 내용이나 순서가 다릅니다')
}
const indexKb = statSync(INDEX_PATH).size / 1024
if (indexKb > MAX_INDEX_KB) fail('문제 인덱스', `${indexKb.toFixed(1)}KB (최대 ${MAX_INDEX_KB}KB)`)

// ---------- 6. 필기와 CKA 트랙 ----------

checkUnique([...QUESTIONS, ...newQuestions], '모든 트랙의 문제')
checkUnique([...FLASHCARDS, ...Object.values(NEW_TRACKS).flatMap((t) => t.flashcards)], '모든 트랙의 카드')
checkUnique([...CHEATSHEETS, ...Object.values(NEW_TRACKS).flatMap((t) => t.cheatsheets)], '모든 트랙의 치트시트')
if (ALL_CATEGORIES.length !== Object.values(TRACKS).reduce((sum, t) => sum + t.categories.length, 0)) {
  fail('트랙', '영역이 빠졌거나 두 트랙에 겹쳐 있습니다')
}
for (const [id, content] of Object.entries(NEW_TRACKS)) {
  const track = TRACKS[id]
  const weights = Object.values(track.categoryWeights ?? {})
  if (weights.length > 0 && weights.reduce((a, b) => a + b, 0) !== 100) fail(id, '영역 비중의 합이 100이 아닙니다')
  for (const c of track.categories) {
    for (const [label, items] of [['문제', content.questions], ['암기 카드', content.flashcards]]) {
      if (!items.some((item) => item.category === c.id)) fail(id, `${c.label} 영역에 ${label}가 없습니다`)
    }
  }
  if (content.cheatsheets.length === 0) fail(id, '치트시트가 없습니다')
  for (const q of content.questions) {
    for (const message of validateQuestion(q)) fail(q.id, message)
    checkTexts(q.id, q)
    if (q.track !== id) fail(q.id, 'track이 빠졌거나 다릅니다')
    if (q.source !== 'builtin' || q.tags.length === 0) fail(q.id, 'source나 tags가 올바르지 않습니다')
    if (!track.questionTypes.includes(q.type)) fail(q.id, `이 시험에 없는 유형입니다 (${q.type})`)
    if (q.explanation.length < 40) fail(q.id, '해설이 너무 짧습니다')
    if (q.type === 'multiple-choice' && !q.choiceExplanations) fail(q.id, '보기별 해설이 없습니다')
    if (id === 'cka' && !q.docsRef) fail(q.id, '공식 문서 링크가 없습니다')
    const shown = q.type === 'multiple-choice' ? q.choices[Number(q.answers[0]) - 1] : q.answers[0]
    if (q.hints.some((h) => h.toLowerCase().includes(shown.toLowerCase()))) fail(q.id, '힌트에 정답이 들어 있습니다')
    for (const answer of q.matchMode === 'keyword-all' ? q.answers.slice(0, 1) : q.answers) {
      if (!gradeAnswer(answer, q).isCorrect) fail(q.id, `등록된 정답이 채점에서 오답 처리됩니다: ${answer}`)
    }
  }
  for (const card of content.flashcards) {
    checkTexts(card.id, card)
    if (!SUBCATEGORIES_BY_CATEGORY[card.category]?.includes(card.subcategory)) fail(card.id, 'subcategory가 category에 속하지 않습니다')
  }
  for (const sheet of content.cheatsheets) {
    checkTexts(sheet.id, sheet)
    if (!track.categories.some((c) => c.id === sheet.category)) fail(sheet.id, 'category가 올바르지 않습니다')
    for (const { heading, table } of sheet.sections) {
      if (table && table.rows.some((row) => row.length !== table.headers.length)) fail(sheet.id, `"${heading}" 표의 열 수가 다릅니다`)
      if (table && new Set(table.rows.map((row) => row[0])).size !== table.rows.length) fail(sheet.id, `"${heading}" 표의 첫 열에 같은 값이 있습니다`)
    }
  }
  if (TRACK_META[id].map((q) => q.id).join() !== content.questions.map((q) => q.id).join()) fail(id, '목록 정보가 문제와 다릅니다')
}
if (buildTrackIndexSource() !== readFileSync(TRACK_INDEX_PATH, 'utf8')) {
  fail('트랙 인덱스', '문제와 다릅니다. `pnpm generate:index`로 다시 만드세요')
}

// ---------- 7. 필기 80문항 ----------

const WRITTEN_PER_SUBJECT = 20
const WRITTEN_CARDS_PER_SUBJECT = 10
const WRITTEN_SHEETS = ['sheet-w-sw-dev', 'sheet-w-db', 'sheet-w-prog', 'sheet-w-sys-mgmt']
/** 정답 번호 하나가 80문항에서 나오는 횟수의 범위 */
const ANSWER_RANGE = [16, 24]
/** 실행해서 확인하는 문항의 최소 개수 */
const MIN_WRITTEN_RUN = 8

const answerCounts = [0, 0, 0, 0]
for (const c of TRACKS['eip-written'].categories) {
  const questions = EIP_WRITTEN.questions.filter((q) => q.category === c.id)
  const cards = EIP_WRITTEN.flashcards.filter((card) => card.category === c.id)
  if (questions.length !== WRITTEN_PER_SUBJECT) fail(c.id, `문제 ${questions.length}개 (필요 ${WRITTEN_PER_SUBJECT}개)`)
  if (cards.length !== WRITTEN_CARDS_PER_SUBJECT) fail(c.id, `카드 ${cards.length}장 (필요 ${WRITTEN_CARDS_PER_SUBJECT}장)`)
  for (const s of c.subcategories) {
    if (!questions.some((q) => q.subcategory === s)) fail(c.id, `${s} 문제가 없습니다`)
  }
}
for (const q of EIP_WRITTEN.questions) {
  if (q.type !== 'multiple-choice' || q.matchMode !== 'choice-index') fail(q.id, '필기는 4지선다만 넣을 수 있습니다')
  if (q.choices?.length !== 4 || q.choiceExplanations?.length !== 4) fail(q.id, '보기와 보기별 해설이 4개씩 필요합니다')
  else if (new Set(q.choiceExplanations).size !== 4) fail(q.id, '보기별 해설에 같은 내용이 있습니다')
  if (q.hints.length !== 2) fail(q.id, `힌트 ${q.hints.length}개 (필요 2개)`)
  if (q.answers.length !== 1 || !/^[1-4]$/.test(q.answers[0])) fail(q.id, '정답은 1~4 가운데 하나여야 합니다')
  else answerCounts[Number(q.answers[0]) - 1] += 1
  // 보기의 순서를 바꾸면 어긋나므로 번호로 보기를 가리키지 않는다.
  if ([q.explanation, ...(q.choiceExplanations ?? [])].some((t) => /[1-4]번 보기|보기 [1-4]번/.test(t))) fail(q.id, '해설에서 보기 번호를 가리킵니다')
}
for (const [i, count] of answerCounts.entries()) {
  if (count < ANSWER_RANGE[0] || count > ANSWER_RANGE[1]) fail('필기 정답 분포', `${i + 1}번이 ${count}개 (${ANSWER_RANGE.join('~')}개 필요)`)
}
if (EIP_WRITTEN.cheatsheets.map((s) => s.id).join() !== WRITTEN_SHEETS.join()) fail('필기 치트시트', `필요한 것: ${WRITTEN_SHEETS.join(', ')}`)
for (const sheet of EIP_WRITTEN.cheatsheets) {
  if (sheet.sections.length === 0 || sheet.pitfalls.length === 0) fail(sheet.id, '내용이 비어 있습니다')
}
const writtenRun = choiceCode.filter((q) => q.track === 'eip-written').length
if (writtenRun < MIN_WRITTEN_RUN) fail('필기 실행 문항', `${writtenRun}개 (최소 ${MIN_WRITTEN_RUN}개)`)

let writtenCalculated = 0
const writtenChoices = Object.entries(computeWrittenChoices())
for (const [id, expected] of writtenChoices) {
  const q = EIP_WRITTEN.questions.find((item) => item.id === id)
  const actual = q?.choices[Number(q.answers[0]) - 1]
  if (actual === expected) writtenCalculated += 1
  else fail(id, `계산 결과 불일치: 실제 ${expected}, 정답 보기 ${actual}`)
}

// ---------- 8. CKA 60문항 ----------

const CKA_QUESTIONS = { 'cka-troubleshoot': 18, 'cka-arch': 15, 'cka-net': 12, 'cka-workloads': 9, 'cka-storage': 6 }
const CKA_TYPES = { 'cli-command': 24, 'yaml-blank': 20, 'short-answer': 16 }
const CKA_CARDS_PER_CATEGORY = 8
const CKA_SHEETS = ['sheet-cka-kubectl', 'sheet-cka-cluster', 'sheet-cka-network', 'sheet-cka-workloads', 'sheet-cka-troubleshoot']
const MIN_LABS = 30
const MIN_GATEWAY = 3
const DOCS_URL = /^https:\/\/(kubernetes\.io\/docs|helm\.sh\/docs|gateway-api\.sigs\.k8s\.io)\//
/** 문항에 나오는 리소스의 apiVersion */
const API_VERSIONS = {
  ClusterRole: 'rbac.authorization.k8s.io/v1',
  ClusterRoleBinding: 'rbac.authorization.k8s.io/v1',
  DaemonSet: 'apps/v1',
  Deployment: 'apps/v1',
  Gateway: 'gateway.networking.k8s.io/v1',
  HTTPRoute: 'gateway.networking.k8s.io/v1',
  HorizontalPodAutoscaler: 'autoscaling/v2',
  Ingress: 'networking.k8s.io/v1',
  NetworkPolicy: 'networking.k8s.io/v1',
  PersistentVolume: 'v1',
  PersistentVolumeClaim: 'v1',
  Pod: 'v1',
  Service: 'v1',
  StorageClass: 'storage.k8s.io/v1',
}

/** YAML을 파서로 읽어 문법 오류와 쿠버네티스 필수 필드를 확인한다. 문제가 있으면 예외를 던진다. */
function checkManifest(source) {
  const documents = parseAllDocuments(source)
  if (documents.length === 0) throw new Error('YAML 문서가 없습니다')
  for (const document of documents) {
    const problem = document.errors[0] ?? document.warnings[0]
    if (problem) throw new Error(`YAML 오류: ${problem.message}`)
    const resource = document.toJS()
    // Kustomization은 클러스터에 만드는 리소스가 아니라 이름이 없다.
    if (resource?.kind === 'Kustomization') continue
    if (!resource?.metadata?.name) throw new Error('metadata.name이 없습니다')
    if (!API_VERSIONS[resource.kind]) throw new Error(`모르는 kind입니다: ${resource.kind}`)
    if (resource.apiVersion !== API_VERSIONS[resource.kind]) {
      throw new Error(`${resource.kind}의 apiVersion이 ${API_VERSIONS[resource.kind]}이 아닙니다: ${resource.apiVersion}`)
    }
  }
}

const ckaPassed = { yaml: 0, cli: 0, lab: 0 }
let yamlVariants = 0
const attempt = (where, check) => {
  try {
    check()
    return true
  } catch (error) {
    fail(where, error.message)
    return false
  }
}
const countBy = (items, key) => Object.fromEntries([...Map.groupBy(items, (i) => i[key])].map(([k, v]) => [k, v.length]))
if (!isDeepStrictEqual(countBy(CKA.questions, 'category'), CKA_QUESTIONS)) fail('CKA 영역별 문제 수', JSON.stringify(countBy(CKA.questions, 'category')))
if (!isDeepStrictEqual(countBy(CKA.questions, 'type'), CKA_TYPES)) fail('CKA 유형별 문제 수', JSON.stringify(countBy(CKA.questions, 'type')))
for (const c of TRACKS.cka.categories) {
  const cards = CKA.flashcards.filter((card) => card.category === c.id).length
  if (cards !== CKA_CARDS_PER_CATEGORY) fail(c.id, `카드 ${cards}장 (필요 ${CKA_CARDS_PER_CATEGORY}장)`)
  for (const s of c.subcategories) {
    if (!CKA.questions.some((q) => q.subcategory === s)) fail(c.id, `${s} 문제가 없습니다`)
  }
}
if (CKA.cheatsheets.map((s) => s.id).join() !== CKA_SHEETS.join()) fail('CKA 치트시트', `필요한 것: ${CKA_SHEETS.join(', ')}`)
for (const sheet of CKA.cheatsheets) {
  if (sheet.sections.length === 0 || sheet.pitfalls.length === 0) fail(sheet.id, '내용이 비어 있습니다')
}
const gatewayCount = CKA.questions.filter((q) => q.subcategory === 'cka-gateway').length
if (gatewayCount < MIN_GATEWAY) fail('Gateway API', `문제 ${gatewayCount}개 (최소 ${MIN_GATEWAY}개)`)

for (const q of CKA.questions) {
  if (!DOCS_URL.test(q.docsRef?.url ?? '') || !q.docsRef.keywords) fail(q.id, '허용된 공식 문서 주소와 검색어가 필요합니다')
  if (q.type === 'yaml-blank') {
    if (q.code.language !== 'yaml' || !q.ordered) fail(q.id, 'YAML 코드와 ordered가 필요합니다')
    for (const cell of q.answers[0].split(',').map((a) => a.trim())) {
      if (cell.length > 3 && q.hints.some((h) => h.includes(cell))) fail(q.id, `힌트에 정답이 들어 있습니다: ${cell}`)
    }
    const ok = blankVariants(q).every((answers) =>
      attempt(q.id, () => {
        const source = fillBlanks(q.code.content, answers)
        if (blankLabels(source).length > 0) throw new Error('채우지 못한 빈칸이 있습니다')
        checkManifest(source)
        if (!gradeAnswer(answers.join(', '), q).isCorrect) throw new Error(`채점에서 오답 처리됩니다: ${answers.join(', ')}`)
        yamlVariants += 1
      }),
    )
    if (ok) ckaPassed.yaml += 1
  } else if (q.code?.language === 'yaml') {
    attempt(q.id, () => checkManifest(q.code.content.replace('( ? )', 'Always')))
  }
  if (q.type === 'cli-command') {
    const ok = q.answers.every((answer) =>
      attempt(q.id, () => {
        if (tokenize(answer) === null) throw new Error(`명령을 해석하지 못합니다: ${answer}`)
        for (const variant of [answer, answer.replace(/^kubectl /, 'k '), `sudo ${answer}`]) {
          const result = compareCli(variant, q.answers)
          if (!result.isCorrect) throw new Error(`자기 정답과 다릅니다: ${variant} (${result.feedback})`)
        }
        // 플래그를 하나라도 빼면 오답이어야 한다.
        const shorter = answer.replace(/ --?[a-z][\w-]*(?:[= ][^-\s]\S*)?$/, '')
        if (shorter !== answer && !q.answers.includes(shorter) && compareCli(shorter, q.answers).isCorrect) {
          throw new Error(`플래그가 빠져도 정답이 됩니다: ${shorter}`)
        }
      }),
    )
    if (ok) ckaPassed.cli += 1
  }
}

// 실습 스크립트는 실행하지 않고 셸 문법과 안에 든 YAML만 확인한다.
const labs = CKA.questions.filter((q) => q.localLab)
if (labs.length < MIN_LABS) fail('CKA 실습', `${labs.length}개 (최소 ${MIN_LABS}개)`)
await Promise.all(
  labs.map(async (q) => {
    try {
      await run('bash', ['-n', '-c', q.localLab])
      for (const [, source] of q.localLab.matchAll(/kubectl apply [^\n]*-f - <<'EOF'\n(.*?)\nEOF(?:\n|$)/gs)) checkManifest(source)
      if (!q.localLab.startsWith('# 연습용 클러스터') || !q.localLab.endsWith('kind delete cluster --name cka-lab')) {
        throw new Error('실습 클러스터를 만들고 지우는 줄이 없습니다')
      }
      ckaPassed.lab += 1
    } catch (error) {
      fail(q.id, `실습 스크립트: ${error.stderr || error.message}`)
    }
  }),
)

const TOTALS = { 문제: 258, 카드: 156, 치트시트: 19 }
const totals = {
  문제: QUESTIONS.length + EIP_WRITTEN.questions.length + CKA.questions.length,
  카드: FLASHCARDS.length + EIP_WRITTEN.flashcards.length + CKA.flashcards.length,
  치트시트: CHEATSHEETS.length + EIP_WRITTEN.cheatsheets.length + CKA.cheatsheets.length,
}
if (!isDeepStrictEqual(totals, TOTALS)) fail('전체 수량', `${JSON.stringify(totals)} (필요 ${JSON.stringify(TOTALS)})`)

// ---------- 결과 ----------

const total = (language) => codeQuestions.filter((q) => q.subcategory === language).length
console.log(
  `\n코드 실행: C ${passed.c}/${total('c')}, Java ${passed.java}/${total('java')}, Python ${passed.python}/${total('python')}` +
    ` (합계 ${passed.c + passed.java + passed.python}/${codeQuestions.length})`,
)
console.log(`코드 빈칸 치환 실행: ${blankPassed}/${blankQuestions.length} (허용 정답을 포함한 조합 ${variantCount}개)`)
console.log(`SQL 실행: ${sqlPassed}/${sqlQuestions.length}, SQL 작성: ${writingPassed}/${writingChecks.length}, 계산 재검증: ${calculationPassed}/${calculationQuestions.length}`)
console.log(`고정 모의고사: ${MOCK_SETS.length}세트 ${usedIn.size}문항, 주요항목 매핑: ${mapped}/${QUESTIONS.length + FLASHCARDS.length}건`)
console.log(`문제 인덱스 일치: ${indexed}/${QUESTIONS.length} (${indexKb.toFixed(1)}KB)`)
console.log(`스키마 검사: 문제 ${QUESTIONS.length}개(약술형 ${essays.length}개, 최신 경향 ${trendCount}개), 플래시카드 ${FLASHCARDS.length}장, 치트시트 ${CHEATSHEETS.length}개`)
console.log(
  `필기: 문제 ${EIP_WRITTEN.questions.length}개, 플래시카드 ${EIP_WRITTEN.flashcards.length}장, 치트시트 ${EIP_WRITTEN.cheatsheets.length}개, ` +
    `정답 번호 분포 ${answerCounts.join('/')}, 코드·SQL 실행 ${choicePassed}/${choiceCode.length}, 계산 재검증 ${writtenCalculated}/${writtenChoices.length}`,
)
console.log(
  `CKA: 문제 ${CKA.questions.length}개, 플래시카드 ${CKA.flashcards.length}장, 치트시트 ${CKA.cheatsheets.length}개, ` +
    `YAML 파싱 ${ckaPassed.yaml}/${CKA_TYPES['yaml-blank']} (조합 ${yamlVariants}개), CLI 동치 ${ckaPassed.cli}/${CKA_TYPES['cli-command']}, ` +
    `실습 스크립트 문법 ${ckaPassed.lab}/${labs.length}`,
)
console.log(`전체: 문제 ${totals.문제}개, 플래시카드 ${totals.카드}장, 치트시트 ${totals.치트시트}개`)
if (errors.length > 0) {
  console.error(`\n오류 ${errors.length}건\n${errors.map((e) => `- ${e}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log('오류 0건')
}
