// 검색 엔진과 공유 링크용 정적 요약집을 만드는 순수 함수. 파일 쓰기는 scripts/generate-seo.mjs가 맡는다.
import type { CategoryMeta, Cheatsheet, CheatsheetSection } from '../types/exam.ts'

export const SITE = 'https://exam.hjparkk.com'
const APP_NAME = 'IT 자격증 합격 트레이너'
/** 공유 이미지에 적힌 글자 */
const IMAGE_ALT = '정보처리기사 실기 합격 트레이너'
const BOOK_NAME = '정보처리기사 실기 요약집'
const FONT =
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css'

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** HTML 본문과 속성, XML에 모두 쓸 수 있게 바꾼다. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ENTITIES[c]!)
}

/** `</script>`가 들어 있어도 스크립트가 끊기지 않는 JSON */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export const sheetPath = (id: string): string => `/cheatsheets/${encodeURIComponent(id)}/`

const STYLE = `
*{box-sizing:border-box;margin:0}
body{background:var(--c-canvas);color:var(--c-ink);font:15px/1.65 "Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;letter-spacing:-.01em;word-break:keep-all;overflow-wrap:anywhere;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
a{color:var(--c-accent);text-decoration:none}
a:hover{text-decoration:underline}
:focus-visible{outline:2px solid var(--c-accent-fill);outline-offset:2px}
h1,h2,h3{letter-spacing:-.025em;line-height:1.35}
.wrap{max-width:960px;margin:0 auto;padding:0 max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left))}
.top{background:var(--c-surface);border-bottom:1px solid var(--c-line)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px}
.brand{display:flex;align-items:center;gap:8px;min-height:44px;color:var(--c-ink);font-size:16px;font-weight:700}
.brand:hover{text-decoration:none}
.brand img{display:block;border-radius:8px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 16px;border:1px solid var(--c-control);border-radius:12px;background:var(--c-surface);color:var(--c-ink);font-size:14px;font-weight:600}
.btn:hover{background:var(--c-sunken);text-decoration:none}
.btn.main{border-color:transparent;background:var(--c-accent-solid);color:#fff}
.btn.main:hover{background:var(--c-accent-solid-hover)}
.top .btn{flex-shrink:0}
.crumbs ol{display:flex;flex-wrap:wrap;align-items:center;padding:8px 0 0;list-style:none;color:var(--c-muted);font-size:13px}
.crumbs li+li::before{content:"/";margin:0 8px;color:var(--c-muted)}
.crumbs a{display:inline-flex;align-items:center;min-height:44px}
.hero{padding:4px 0 20px}
.hero h1{font-size:28px;font-weight:800}
.hero p{margin-top:6px;color:var(--c-sub)}
.badge{display:inline-block;margin-bottom:6px;padding:1px 8px;border-radius:6px;background:var(--c-accent-soft);color:var(--c-accent);font-size:12px;font-weight:600}
.card{margin-bottom:12px;padding:20px;border:1px solid var(--c-line);border-radius:20px;background:var(--c-surface);box-shadow:var(--s-card)}
.card h2,.group h2{margin-bottom:10px;font-size:18px;font-weight:700}
.card ul{padding-left:20px}
.card li+li{margin-top:4px}
.table{overflow-x:auto;border:1px solid var(--c-line);border-radius:12px}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:8px 12px;text-align:left;vertical-align:top;overflow-wrap:break-word}
thead th{background:var(--c-sunken);color:var(--c-sub);font-size:13px;white-space:nowrap}
tbody tr{border-top:1px solid var(--c-line)}
tbody th{font-weight:600}
.warn{border-left:3px solid var(--c-warn-fill);border-radius:4px 20px 20px 4px;background:var(--c-warn-soft)}
.warn h2{color:var(--c-warn)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.group{margin-top:20px}
.links{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:10px;padding:0;list-style:none}
.links a{display:block;height:100%;padding:14px 16px;border:1px solid var(--c-line);border-radius:16px;background:var(--c-surface);box-shadow:var(--s-card);color:var(--c-ink)}
.links a:hover{border-color:var(--c-accent-fill);text-decoration:none}
.links b{display:block;font-size:15px}
.links span{display:block;margin-top:2px;color:var(--c-muted);font-size:13px;line-height:1.5}
footer{margin-top:28px;padding:20px 0 calc(28px + env(safe-area-inset-bottom));border-top:1px solid var(--c-line);color:var(--c-muted);font-size:13px}
@media (max-width:400px){.card{padding:16px}th,td{padding:7px 9px}.hero h1{font-size:25px}}
`

/** src/index.css에서 이 페이지가 쓰는 색 토큰만 골라 라이트와 다크 규칙을 만든다. */
export function themeCss(indexCss: string): string {
  const used = [...new Set(STYLE.match(/--[cs]-[a-z-]+/g))]
  const block = (selector: string): string => {
    const start = indexCss.indexOf(`\n${selector} {`)
    const body = indexCss.slice(start, indexCss.indexOf('}', start))
    return used
      .map((name) => {
        const value = body.match(new RegExp(`${name}: ([^;]+);`))?.[1]
        if (start < 0 || !value) throw new Error(`src/index.css의 ${selector}에 ${name}이 없습니다`)
        return `${name}:${value}`
      })
      .join(';')
  }
  const light = `color-scheme:light;${block(':root')}`
  const dark = `color-scheme:dark;${block('.dark')}`
  // 앱에서 고른 테마가 있으면 그 값을, 없으면 기기 설정을 따른다.
  return `:root{${light}}@media (prefers-color-scheme:dark){:root:not(.light){${dark}}}:root.dark{${dark}}`
}

interface PageOptions {
  path: string
  title: string
  description: string
  ogType: 'website' | 'article'
  structured: unknown[]
  theme: string
  body: string
}

function page({ path, title, description, ogType, structured, theme, body }: PageOptions): string {
  const url = escapeHtml(SITE + path)
  const t = escapeHtml(title)
  const d = escapeHtml(description)
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<title>${t}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${url}" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#141922" />
<meta property="og:type" content="${ogType}" />
<meta property="og:site_name" content="${APP_NAME}" />
<meta property="og:locale" content="ko_KR" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:image" content="${SITE}/og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${IMAGE_ALT}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${SITE}/og-image.png" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
<link rel="stylesheet" href="${FONT}" media="print" onload="this.media='all'" />
<noscript><link rel="stylesheet" href="${FONT}" /></noscript>
<script>try{var t=localStorage.getItem('exam-trainer:theme');if(t==='dark'||t==='light')document.documentElement.classList.add(t)}catch(e){}</script>
<style>${theme}${STYLE}</style>
${structured.map((data) => `<script type="application/ld+json">${jsonLd(data)}</script>`).join('\n')}
</head>
<body>
<header class="top"><div class="wrap">
<a class="brand" href="/"><img src="/favicon.svg" width="30" height="30" alt="" />정처기 실기</a>
<a class="btn main" href="/">트레이너 열기</a>
</div></header>
<main class="wrap">
${body}
</main>
<footer><div class="wrap">${APP_NAME} · 가입 없이 무료로 쓰는 학습 도구입니다.</div></footer>
</body>
</html>
`
}

interface Crumb {
  name: string
  path: string
}

const breadcrumbData = (crumbs: Crumb[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: SITE + c.path,
  })),
})

const breadcrumbNav = (crumbs: Crumb[]): string =>
  `<nav class="crumbs" aria-label="현재 위치"><ol>${crumbs
    .map((c, i) =>
      i === crumbs.length - 1
        ? `<li aria-current="page">${escapeHtml(c.name)}</li>`
        : `<li><a href="${escapeHtml(c.path)}">${escapeHtml(c.name)}</a></li>`,
    )
    .join('')}</ol></nav>`

const HOME: Crumb = { name: '홈', path: '/' }
const BOOK: Crumb = { name: '요약집', path: '/cheatsheets/' }
const PUBLISHER = { '@type': 'Organization', name: APP_NAME, url: `${SITE}/` }

const list = (items: string[]): string => `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`

const sheetLinks = (sheets: Cheatsheet[]): string =>
  `<ul class="links">${sheets
    .map(
      (s) =>
        `<li><a href="${escapeHtml(sheetPath(s.id))}"><b>${escapeHtml(s.title)}</b><span>${escapeHtml(
          s.sections.map((x) => x.heading).join(', '),
        )}</span></a></li>`,
    )
    .join('')}</ul>`

function renderSection({ heading, items, table }: CheatsheetSection): string {
  const cells = (row: string[]): string =>
    row.map((c, i) => (i === 0 ? `<th scope="row">${escapeHtml(c)}</th>` : `<td>${escapeHtml(c)}</td>`)).join('')
  const grid = table
    ? `<div class="table"><table><thead><tr>${table.headers
        .map((h) => `<th scope="col">${escapeHtml(h)}</th>`)
        .join('')}</tr></thead><tbody>${table.rows.map((r) => `<tr>${cells(r)}</tr>`).join('')}</tbody></table></div>`
    : ''
  return `<section class="card"><h2>${escapeHtml(heading)}</h2>${items ? list(items) : ''}${grid}</section>`
}

export function renderSheetPage(
  sheet: Cheatsheet,
  sheets: Cheatsheet[],
  categories: CategoryMeta[],
  theme: string,
): string {
  const path = sheetPath(sheet.id)
  const crumbs = [HOME, BOOK, { name: sheet.title, path }]
  const category = categories.find((c) => c.id === sheet.category)?.label ?? ''
  const headings = sheet.sections.map((s) => s.heading).join(', ')
  const description = `정보처리기사 실기 ${sheet.title} 요약: ${headings}. ${sheet.summary}`
  const pitfalls =
    sheet.pitfalls.length > 0 ? `<section class="card warn"><h2>시험장 주의사항</h2>${list(sheet.pitfalls)}</section>` : ''
  return page({
    path,
    title: `${sheet.title} · ${BOOK_NAME}`,
    description,
    ogType: 'article',
    theme,
    structured: [
      breadcrumbData(crumbs),
      {
        '@context': 'https://schema.org',
        '@type': ['Article', 'LearningResource'],
        headline: `${sheet.title} · ${BOOK_NAME}`,
        name: sheet.title,
        description,
        url: SITE + path,
        mainEntityOfPage: SITE + path,
        image: `${SITE}/og-image.png`,
        inLanguage: 'ko',
        isAccessibleForFree: true,
        learningResourceType: '요약집',
        about: category,
        author: PUBLISHER,
        publisher: PUBLISHER,
      },
    ],
    body: `${breadcrumbNav(crumbs)}
<article>
<div class="hero"><span class="badge">${escapeHtml(category)}</span><h1>${escapeHtml(sheet.title)}</h1><p>${escapeHtml(sheet.summary)}</p></div>
${sheet.sections.map(renderSection).join('\n')}
${pitfalls}
</article>
<section class="card"><h2>바로 연습하기</h2><p>읽은 내용은 문제로 풀고 카드로 떠올려 보면 오래 남습니다.</p><div class="actions"><a class="btn main" href="/#practice">앱에서 문제 풀기</a><a class="btn" href="/#study">암기 카드로 복습</a></div></section>
<nav class="group" aria-label="다른 치트시트"><h2>다른 치트시트</h2>${sheetLinks(sheets.filter((s) => s.id !== sheet.id))}</nav>`,
  })
}

export function renderIndexPage(sheets: Cheatsheet[], categories: CategoryMeta[], theme: string): string {
  const crumbs = [HOME, BOOK]
  const description = `정보처리기사 실기 시험 직전에 볼 치트시트 ${sheets.length}개입니다. ${sheets.map((s) => s.title).join(', ')}을 표와 목록으로 정리했습니다.`
  const groups = categories
    .map((c) => ({ label: c.label, sheets: sheets.filter((s) => s.category === c.id) }))
    .filter((g) => g.sheets.length > 0)
  return page({
    path: BOOK.path,
    title: `과목별 치트시트 · ${BOOK_NAME}`,
    description,
    ogType: 'website',
    theme,
    structured: [
      breadcrumbData(crumbs),
      {
        '@context': 'https://schema.org',
        '@type': ['CollectionPage', 'LearningResource'],
        name: BOOK_NAME,
        description,
        url: SITE + BOOK.path,
        inLanguage: 'ko',
        isAccessibleForFree: true,
        learningResourceType: '요약집',
        publisher: PUBLISHER,
        hasPart: sheets.map((s) => ({ '@type': 'LearningResource', name: s.title, url: SITE + sheetPath(s.id) })),
      },
    ],
    body: `${breadcrumbNav(crumbs)}
<div class="hero"><h1>${BOOK_NAME}</h1><p>시험 직전에 다시 볼 내용만 과목별로 모은 치트시트 ${sheets.length}개입니다.</p><div class="actions"><a class="btn main" href="/">트레이너에서 문제 풀기</a><a class="btn" href="/#study">암기 카드로 복습</a></div></div>
${groups.map((g) => `<section class="group"><h2>${escapeHtml(g.label)}</h2>${sheetLinks(g.sheets)}</section>`).join('\n')}`,
  })
}

export function renderSitemap(sheets: Cheatsheet[]): string {
  const urls = ['/', BOOK.path, ...sheets.map((s) => sheetPath(s.id))]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => `  <url><loc>${escapeHtml(SITE + path)}</loc></url>`).join('\n')}
</urlset>
`
}
