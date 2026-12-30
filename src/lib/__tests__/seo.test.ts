import { describe, expect, it } from 'vitest'
import robots from '../../../public/robots.txt?raw'
import notFound from '../../../public/404.html?raw'
import { CHEATSHEETS } from '../../data/cheatsheets.ts'
import { CATEGORIES } from '../../data/categories.ts'
import { TRACKS } from '../../data/tracks.ts'
import indexCss from '../../index.css?raw'
import type { Cheatsheet } from '../../types/exam.ts'
import { escapeHtml, jsonLd, renderIndexPage, renderSheetPage, renderSitemap, sheetPath, SITE, themeCss } from '../seo.ts'

const theme = themeCss(indexCss)
const track = TRACKS['eip-practical']
const pages = CHEATSHEETS.map((s) => ({ sheet: s, html: renderSheetPage(s, CHEATSHEETS, track, theme) }))
const index = renderIndexPage([{ track, sheets: CHEATSHEETS }], theme)
const structured = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]!))

describe('이스케이프', () => {
  it('HTML과 속성에서 뜻이 있는 문자를 모두 바꾼다', () => {
    expect(escapeHtml(`<a href="x">'&amp;'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;amp;&#39;&lt;/a&gt;')
  })

  it('JSON-LD는 스크립트를 끊지 않고 원래 값으로 읽힌다', () => {
    const text = jsonLd({ a: '</script><b>' })
    expect(text).not.toContain('<')
    expect(JSON.parse(text)).toEqual({ a: '</script><b>' })
  })

  it('데이터의 태그가 페이지에서 실행되지 않는다', () => {
    const evil = '</script><img src=x onerror="1">'
    const sheet: Cheatsheet = {
      id: 'a"b',
      category: 'sql-db',
      title: evil,
      summary: evil,
      sections: [{ heading: evil, items: [evil], table: { headers: [evil], rows: [[evil, evil]] } }],
      pitfalls: [evil],
    }
    for (const html of [renderSheetPage(sheet, [sheet, { ...sheet, id: 'c' }], track, theme), renderIndexPage([{ track, sheets: [sheet] }], theme)]) {
      expect(html).not.toContain('<img src=x')
      expect(html).not.toContain('a"b')
      expect(structured(html)).toHaveLength(2)
    }
  })
})

describe('치트시트 페이지', () => {
  it.each(pages)('$sheet.id의 메타데이터와 본문이 모두 있다', ({ sheet, html }) => {
    const url = `${SITE}/cheatsheets/${sheet.id}/`
    expect(html).toContain('<html lang="ko">')
    expect(html).toContain(`<title>${escapeHtml(sheet.title)} · 정보처리기사 실기 요약집</title>`)
    expect(html).toContain(`<link rel="canonical" href="${url}" />`)
    expect(html).toContain(`<meta property="og:url" content="${url}" />`)
    expect(html).toContain(`<meta property="og:image" content="${SITE}/og-image.png" />`)
    expect(html.match(/<h1>/g)).toHaveLength(1)
    const texts = [
      sheet.summary,
      ...sheet.pitfalls,
      ...sheet.sections.flatMap((s) => [s.heading, ...(s.items ?? []), ...(s.table ? [s.table.headers, ...s.table.rows].flat() : [])]),
    ]
    for (const text of texts) expect(html).toContain(`>${escapeHtml(text)}</`)
    for (const other of CHEATSHEETS) {
      expect(html.includes(`<a href="${sheetPath(other.id)}"`)).toBe(other.id !== sheet.id)
    }
    expect(html).toContain('href="/#practice"')
    expect(html).toContain('href="/#study"')
    const [crumbs, article] = structured(html)
    expect(crumbs['@type']).toBe('BreadcrumbList')
    expect(crumbs.itemListElement.at(-1).item).toBe(url)
    expect(article['@type']).toEqual(['Article', 'LearningResource'])
    expect(html).not.toMatch(/\*\*|\/Users\/|undefined/)
  })

  it('설명이 페이지마다 다르다', () => {
    const all = [index, ...pages.map((p) => p.html)].map((h) => h.match(/name="description" content="([^"]+)"/)![1])
    expect(new Set(all).size).toBe(CHEATSHEETS.length + 1)
  })

  it('목차가 모든 치트시트와 앱으로 이어진다', () => {
    for (const s of CHEATSHEETS) expect(index).toContain(`<a href="${sheetPath(s.id)}"`)
    for (const c of CATEGORIES) expect(index).toContain(`<h3>${escapeHtml(c.label)}</h3>`)
    expect(index).toContain('href="/"')
    expect(index).not.toMatch(/\*\*|undefined/)
  })
})

describe('사이트맵과 정적 파일', () => {
  it('첫 화면, 목차, 치트시트 주소를 한 번씩 담는다', () => {
    const xml = renderSitemap(CHEATSHEETS)
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true)
    expect(xml.match(/<url>/g)).toHaveLength(12)
    expect(xml).toContain(`${SITE}/cheatsheets/sheet-2027-trend/`)
    expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])).toEqual([
      `${SITE}/`,
      `${SITE}/cheatsheets/`,
      ...CHEATSHEETS.map((s) => `${SITE}/cheatsheets/${s.id}/`),
    ])
  })

  it('robots.txt가 사이트맵을 알린다', () => {
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`)
  })

  it('404 페이지는 색인되지 않고 앱과 같은 색을 쓴다', () => {
    expect(notFound).toContain('<meta name="robots" content="noindex" />')
    const tokens = [...notFound.matchAll(/--c-[a-z]+: [^;]+;/g)].map((m) => m[0])
    expect(tokens).toHaveLength(24)
    for (const token of tokens) expect(indexCss).toContain(token)
  })

  it('색 토큰이 없으면 알린다', () => {
    expect(() => themeCss('\n:root {\n}\n.dark {\n}')).toThrow('src/index.css')
  })
})
