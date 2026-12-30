// 문제 은행 검증: 코드 문제는 실제로 컴파일·실행하고, SQL과 계산 문제는 독립적으로 다시 계산한다.
// Node의 TypeScript 타입 제거 기능으로 src의 .ts 파일을 직접 불러온다 (Node 22.18 이상).
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CHEATSHEETS } from '../src/data/cheatsheets.ts'
import { FLASHCARDS } from '../src/data/flashcards.ts'
import { CATEGORIES, QUESTIONS } from '../src/data/questions/index.ts'
import { gradeAnswer } from '../src/lib/grading.ts'
import { SUBCATEGORIES_BY_CATEGORY, validateQuestion } from '../src/lib/storage.ts'
import { computeCalculations, runSql, SQL_FIXTURES } from './reference-answers.mjs'

const errors = []
const fail = (where, message) => errors.push(`${where}: ${message}`)

// ---------- 1. 코드 문제 실행 ----------

const EXPECTED_CODE = { c: 8, java: 8, python: 8 }

function run(command, args, cwd) {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout: 60_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/** clang을 먼저 쓰고, 없으면 gcc나 cc로 대신한다. */
const C_COMPILER = ['clang', 'gcc', 'cc'].find((command) => {
  try {
    run(command, ['--version'])
    return true
  } catch {
    return false
  }
})

const RUNNERS = {
  c(dir, source) {
    writeFileSync(join(dir, 'main.c'), source)
    if (!C_COMPILER) throw new Error('C 컴파일러(clang, gcc, cc)를 찾지 못했습니다')
    // 경고는 오류로, 정의되지 않은 동작과 메모리 오류는 실행 중단으로 처리한다.
    // break가 빠진 switch는 출제 의도이므로 gcc의 -Wextra에 든 fallthrough 경고만 끈다.
    run(C_COMPILER, ['-std=c11', '-Wall', '-Wextra', '-Werror', '-Wno-implicit-fallthrough', '-fsanitize=address,undefined', '-fno-sanitize-recover=all', 'main.c', '-o', 'main'], dir)
    return run(join(dir, 'main'), [], dir)
  },
  java(dir, source) {
    writeFileSync(join(dir, 'Main.java'), source)
    // 인스턴스로 static 메서드를 호출하는 것은 출제 의도이므로 static 경고만 끈다.
    run('javac', ['-encoding', 'UTF-8', '-Xlint:all,-static', '-Werror', 'Main.java'], dir)
    return run('java', ['-Dstdout.encoding=UTF-8', '-cp', dir, 'Main'], dir)
  },
  python(dir, source) {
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
try {
  for (const q of codeQuestions) {
    const language = q.code?.language
    const runner = RUNNERS[language]
    if (!runner || language !== q.subcategory) {
      fail(q.id, `실행할 수 없는 언어이거나 subcategory와 다릅니다 (${language})`)
      continue
    }
    for (const snippet of REQUIRED_SNIPPETS[language]) {
      if (!q.code.content.includes(snippet)) fail(q.id, `코드에 "${snippet}"가 없습니다`)
    }
    const dir = join(root, q.id)
    mkdirSync(dir)
    try {
      // 프로그램 끝의 줄바꿈 하나만 제외하고 글자 단위로 비교한다.
      const stdout = runner(dir, `${q.code.content}\n`).replace(/\n$/, '')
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
} finally {
  rmSync(root, { recursive: true, force: true })
}
for (const [language, count] of Object.entries(EXPECTED_CODE)) {
  const actual = codeQuestions.filter((q) => q.subcategory === language).length
  if (actual !== count) fail(language, `코드 문제 수 ${actual}개 (기대 ${count}개)`)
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

let calculationPassed = 0
const calculated = computeCalculations()
const calculationQuestions = QUESTIONS.filter((q) => q.type === 'calculation')
for (const q of calculationQuestions) {
  if (calculated[q.id] === q.answers[0]) calculationPassed += 1
  else fail(q.id, `계산 결과 불일치: 실제 ${calculated[q.id]}, 정답 ${q.answers[0]}`)
}

// ---------- 3. 스키마와 글쓰기 규칙 ----------

const EXPECTED_PER_CATEGORY = {
  programming: 24,
  'sql-db': 12,
  'network-security': 12,
  'sw-engineering': 12,
}
const MIN_FLASHCARDS = 40
const REQUIRED_SHEETS = [
  'sheet-coupling-cohesion',
  'sheet-normalization',
  'sheet-design-pattern',
  'sheet-testing',
  'sheet-network',
  'sheet-security',
  'sheet-os',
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
  const expected = EXPECTED_PER_CATEGORY[c.id]
  if (actual !== expected) fail(c.id, `문제 수 ${actual}개 (기대 ${expected}개)`)
  if (c.subcategories.join() !== SUBCATEGORIES_BY_CATEGORY[c.id].join()) {
    fail(c.id, '카테고리 메타데이터와 저장소 검증 목록의 subcategory가 다릅니다')
  }
}

for (const q of QUESTIONS) {
  for (const message of validateQuestion(q)) fail(q.id, message)
  checkTexts(q.id, q)
  if (q.source !== 'builtin') fail(q.id, 'source가 builtin이 아닙니다')
  if (q.tags.length === 0) fail(q.id, 'tags가 비어 있습니다')
  if (q.explanation.length < 40) fail(q.id, '해설이 너무 짧습니다')
  if (new Set(q.answers).size !== q.answers.length) fail(q.id, '정답 목록에 중복이 있습니다')
  if ((q.type === 'code-trace' || q.type === 'calculation') && !(q.traceSteps?.length >= 3)) {
    fail(q.id, 'traceSteps가 3단계 이상 필요합니다')
  }
  if (q.type === 'code-trace') {
    const lines = q.code.content.split('\n')
    if (lines.length < 5 || lines.length > 40) fail(q.id, `코드 줄 수가 범위를 벗어났습니다 (${lines.length}줄)`)
    if (lines.some((line) => /\s$/.test(line))) fail(q.id, '코드 줄 끝에 공백이 있습니다')
    for (const step of q.traceSteps ?? []) {
      if (!step.line) fail(q.id, `traceSteps "${step.title}"에 줄 번호가 없습니다`)
      else if (!lines[step.line - 1]?.trim()) fail(q.id, `traceSteps "${step.title}"가 빈 줄을 가리킵니다`)
    }
  }
  // 힌트가 대표 정답을 그대로 노출하지 않는지 확인한다. 한두 글자 정답은 우연히 겹칠 수 있어 제외한다.
  if (q.answers[0].length > 2 && q.hints.some((h) => h.includes(q.answers[0]))) {
    fail(q.id, '힌트에 정답이 들어 있습니다')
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
    for (const row of section.table?.rows ?? []) {
      if (row.length !== section.table.headers.length) fail(sheet.id, `"${section.heading}" 표의 열 수가 다릅니다`)
    }
  }
}

// ---------- 결과 ----------

console.log(`\n코드 실행: C ${passed.c}/8, Java ${passed.java}/8, Python ${passed.python}/8`)
console.log(`SQL 실행: ${sqlPassed}/${sqlQuestions.length}, 계산 재검증: ${calculationPassed}/${calculationQuestions.length}`)
console.log(`스키마 검사: 문제 ${QUESTIONS.length}개, 플래시카드 ${FLASHCARDS.length}장, 치트시트 ${CHEATSHEETS.length}개`)
if (errors.length > 0) {
  console.error(`\n오류 ${errors.length}건\n${errors.map((e) => `- ${e}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log('오류 0건')
}
