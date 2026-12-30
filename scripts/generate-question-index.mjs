// 문제의 목록 정보만 뽑아 src/data/questions/indexData.ts를 만든다. 문제를 고치면 `pnpm generate:index`로 다시 만든다.
// 내용이 어긋나면 `pnpm verify:questions`와 `pnpm test`가 실패한다.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { QUESTIONS } from '../src/data/questions/index.ts'
import { CKA } from '../src/data/tracks/cka/index.ts'
import { EIP_WRITTEN } from '../src/data/tracks/eipWritten/index.ts'

const TYPE_CODES = {
  'code-trace': 't',
  'code-blank': 'b',
  'sql-output': 's',
  calculation: 'c',
  'short-answer': 'a',
  essay: 'e',
  'multiple-choice': 'm',
  'cli-command': 'k',
  'yaml-blank': 'y',
}

/** 세부 과목마다 "id|유형 난이도|제목|태그" 한 줄씩. 순서는 전체 문제와 같다. */
function buildGroups(questions) {
  const groups = []
  for (const q of questions) {
    const texts = [q.id, q.title, ...q.tags]
    if (texts.some((t) => /[|\n`\\$]/.test(t)) || q.tags.some((t) => t.includes(','))) {
      throw new Error(`${q.id}: 제목이나 태그에 구분 기호로 쓰는 글자가 있습니다`)
    }
    if (groups.at(-1)?.key !== q.subcategory) groups.push({ key: q.subcategory, rows: [] })
    groups.at(-1).rows.push([q.id, `${TYPE_CODES[q.type]}${q.difficulty}`, q.title, q.tags.join(',')].join('|'))
  }
  return groups.map((g) => `  [\n    '${g.key}',\n    \`${g.rows.join('\n')}\`,\n  ],`).join('\n')
}

export function buildIndexSource(questions = QUESTIONS) {
  return `// scripts/generate-question-index.mjs가 만든 파일입니다. 직접 고치지 마세요.
import type { Subcategory } from '../../types/exam.ts'

/** 이어진 세부 과목마다 "id|유형 난이도|제목|태그"를 한 줄씩 적는다. 읽는 쪽은 meta.ts이다. */
export const INDEX: ReadonlyArray<readonly [Subcategory, string]> = [
${buildGroups(questions)}
]
`
}

/** 정보처리기사 실기를 뺀 나머지 트랙의 목록 정보 */
export function buildTrackIndexSource() {
  return `// scripts/generate-question-index.mjs가 만든 파일입니다. 직접 고치지 마세요.
import type { QuestionIndex } from '../questions/meta.ts'

export const WRITTEN_INDEX: QuestionIndex = [
${buildGroups(EIP_WRITTEN.questions)}
]

export const CKA_INDEX: QuestionIndex = [
${buildGroups(CKA.questions)}
]
`
}

export const INDEX_PATH = join(import.meta.dirname, '..', 'src', 'data', 'questions', 'indexData.ts')
export const TRACK_INDEX_PATH = join(import.meta.dirname, '..', 'src', 'data', 'tracks', 'indexData.ts')

if (process.argv[1] === import.meta.filename) {
  const source = buildIndexSource()
  writeFileSync(INDEX_PATH, source)
  writeFileSync(TRACK_INDEX_PATH, buildTrackIndexSource())
  console.log(`문제 인덱스 생성: 실기 ${QUESTIONS.length}문항, 필기 ${EIP_WRITTEN.questions.length}문항, CKA ${CKA.questions.length}문항, 실기 인덱스 ${(Buffer.byteLength(source) / 1024).toFixed(1)}KB`)
}
