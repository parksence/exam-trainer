export type ScratchTab = 'table' | 'memo'

export interface Scratch {
  /** 직접 고르기 전이면 없다 */
  tab?: ScratchTab
  /** 변수표의 열 이름 */
  columns: string[]
  /** 실행 단계마다 columns와 같은 수의 값 */
  rows: string[][]
  memo: string
}

export const MAX_COLUMNS = 8
export const MAX_ROWS = 30

export const emptyScratch = (): Scratch => ({
  columns: ['', '', ''],
  rows: [['', '', ''], ['', '', ''], ['', '', '']],
  memo: '',
})

export const isScratchEmpty = (s: Scratch): boolean =>
  s.memo === '' && s.columns.every((c) => c === '') && s.rows.every((row) => row.every((v) => v === ''))

export const addColumn = (s: Scratch): Scratch =>
  s.columns.length >= MAX_COLUMNS
    ? s
    : { ...s, columns: [...s.columns, ''], rows: s.rows.map((row) => [...row, '']) }

export const removeColumn = (s: Scratch, index: number): Scratch =>
  s.columns.length <= 1
    ? s
    : {
        ...s,
        columns: s.columns.filter((_, i) => i !== index),
        rows: s.rows.map((row) => row.filter((_, i) => i !== index)),
      }

export const addRow = (s: Scratch): Scratch =>
  s.rows.length >= MAX_ROWS ? s : { ...s, rows: [...s.rows, s.columns.map(() => '')] }

export const removeRow = (s: Scratch, index: number): Scratch =>
  s.rows.length <= 1 ? s : { ...s, rows: s.rows.filter((_, i) => i !== index) }

export const setCell = (s: Scratch, row: number, column: number, value: string): Scratch => ({
  ...s,
  rows: s.rows.map((r, i) => (i === row ? r.map((v, j) => (j === column ? value : v)) : r)),
})

/** 창을 닫으면 사라지는 메모. 학습 기록이 아니므로 저장소에 쓰지 않는다. */
const memory = new Map<string, Scratch>()

export const loadScratch = (key: string): Scratch => memory.get(key) ?? emptyScratch()

export function saveScratch(key: string, scratch: Scratch): void {
  if (isScratchEmpty(scratch)) memory.delete(key)
  else memory.set(key, scratch)
}
