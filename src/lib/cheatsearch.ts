import type { Cheatsheet, CheatsheetSection } from '../types/exam.ts'

const fold = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 검색어가 든 행과 항목만 남긴다. 제목이나 소제목이 맞으면 그 아래 내용은 모두 남긴다. */
export function searchCheatsheets(sheets: Cheatsheet[], query: string): Cheatsheet[] {
  const needle = fold(query)
  if (needle === '') return sheets
  const has = (text: string) => fold(text).includes(needle)

  return sheets.flatMap((sheet) => {
    if (has(sheet.title)) return [sheet]
    const sections = sheet.sections.flatMap((section): CheatsheetSection[] => {
      if (has(section.heading)) return [section]
      const items = section.items?.filter(has) ?? []
      const rows = section.table?.rows.filter((row) => row.some(has)) ?? []
      if (items.length === 0 && rows.length === 0) return []
      return [
        {
          heading: section.heading,
          ...(items.length > 0 ? { items } : {}),
          ...(section.table && rows.length > 0 ? { table: { ...section.table, rows } } : {}),
        },
      ]
    })
    const pitfalls = sheet.pitfalls.filter(has)
    return sections.length > 0 || pitfalls.length > 0 ? [{ ...sheet, sections, pitfalls }] : []
  })
}
