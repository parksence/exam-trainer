// 치트시트를 검색과 공유에 쓰는 정적 HTML로 만들고 sitemap.xml을 쓴다. `pnpm build`에서 vite build 다음에 실행한다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { CHEATSHEETS } from '../src/data/cheatsheets.ts'
import { CKA } from '../src/data/tracks/cka/index.ts'
import { EIP_WRITTEN } from '../src/data/tracks/eipWritten/index.ts'
import { TRACKS } from '../src/data/tracks.ts'
import { renderIndexPage, renderSheetPage, renderSitemap, sheetPath, themeCss } from '../src/lib/seo.ts'

const ROOT = join(import.meta.dirname, '..')
const DIST = join(ROOT, 'dist')
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/index.html이 없습니다. vite build를 먼저 실행하세요.')

const theme = themeCss(readFileSync(join(ROOT, 'src/index.css'), 'utf8'))
const groups = [
  { track: TRACKS['eip-practical'], sheets: CHEATSHEETS },
  { track: TRACKS['eip-written'], sheets: EIP_WRITTEN.cheatsheets },
  { track: TRACKS.cka, sheets: CKA.cheatsheets },
]
const files = new Map([
  ['/cheatsheets/index.html', renderIndexPage(groups, theme)],
  ...groups.flatMap(({ track, sheets }) =>
    sheets.map((s) => [`${sheetPath(s.id)}index.html`, renderSheetPage(s, sheets, track, theme)]),
  ),
  ['/sitemap.xml', renderSitemap(groups.flatMap((g) => g.sheets))],
])

for (const [file, text] of files) {
  // 해석되지 않은 굵게 표시나 개인 경로가 공개 페이지에 섞이면 빌드를 멈춘다.
  const leak = text.match(/\*\*|\/Users\/|\/home\//)
  if (leak) throw new Error(`${file}에 공개하면 안 되는 문자열이 있습니다: ${leak[0]}`)
  const target = join(DIST, file)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, text)
}
console.log(`정적 요약집 생성: 페이지 ${files.size - 1}개(시험 ${groups.length}개), sitemap.xml`)
