import { ChevronDown, NotebookPen, Plus, X } from 'lucide-react'
import { useId, useState } from 'react'
import {
  addColumn,
  addRow,
  emptyScratch,
  isScratchEmpty,
  loadScratch,
  MAX_COLUMNS,
  MAX_ROWS,
  removeColumn,
  removeRow,
  saveScratch,
  type Scratch,
  type ScratchTab,
  setCell,
} from '../lib/scratch.ts'
import { Button, CONTROL_SIZE, cx, FIELD_CLASS, Segmented } from './ui.tsx'

const CELL = cx(FIELD_CLASS, CONTROL_SIZE, 'px-2 font-mono')
const REMOVE =
  'inline-flex size-11 items-center justify-center rounded-lg text-muted transition-colors enabled:hover:bg-surface enabled:hover:text-bad disabled:opacity-35 md:size-8'
const PLACEHOLDERS = ['i', 'sum', 'p']
const TEXT_PROPS = { autoCapitalize: 'off', autoCorrect: 'off', autoComplete: 'off', spellCheck: false }

/** 시험지 여백처럼 쓰는 변수표와 메모장. 문제를 옮겨 다녀도 창을 닫기 전까지 남는다. */
export function Scratchpad({
  storageKey,
  defaultTab = 'table',
}: {
  /** 문제마다 다른 값. 바뀌면 key도 함께 바꿔 새로 연다 */
  storageKey: string
  defaultTab?: ScratchTab
}) {
  const id = useId()
  const [scratch, setScratch] = useState<Scratch>(() => loadScratch(storageKey))
  const [open, setOpen] = useState(false)
  const tab = scratch.tab ?? defaultTab
  const empty = isScratchEmpty(scratch)

  const change = (next: Scratch) => {
    setScratch(next)
    saveScratch(storageKey, next)
  }

  return (
    <section aria-label="변수표·메모장" className="min-w-0 rounded-xl border">
      <Button
        variant="ghost"
        aria-expanded={open}
        aria-controls={id}
        className="w-full justify-start"
        onClick={() => setOpen(!open)}
      >
        <NotebookPen size={16} aria-hidden />
        변수표·메모장
        {!open && !empty && <span className="text-xs font-medium text-accent">작성 중</span>}
        <ChevronDown size={16} aria-hidden className={cx('ml-auto transition-transform', open && 'rotate-180')} />
      </Button>
      {open && (
        <div id={id} className="space-y-2 border-t p-2.5">
          <div className="flex items-center gap-2">
            <Segmented<ScratchTab>
              label="필기 방식"
              className="min-w-0 flex-1"
              value={tab}
              onChange={(next) => change({ ...scratch, tab: next })}
              options={[
                { value: 'table', label: '변수표' },
                { value: 'memo', label: '자유 메모' },
              ]}
            />
            <Button disabled={empty} onClick={() => change({ ...emptyScratch(), tab })}>
              지우기
            </Button>
          </div>

          {tab === 'memo' ? (
            <textarea
              {...TEXT_PROPS}
              rows={6}
              aria-label="자유 메모"
              placeholder="서브넷 이진수, 페이지 프레임, 계산 과정"
              value={scratch.memo}
              onChange={(e) => change({ ...scratch, memo: e.target.value })}
              className={cx(FIELD_CLASS, 'block resize-y py-2 font-mono')}
            />
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl bg-sunken p-1.5">
                <table className="border-separate border-spacing-1">
                  <thead>
                    <tr>
                      <th scope="col" className="px-1 text-xs font-semibold whitespace-nowrap text-muted">
                        단계
                      </th>
                      {scratch.columns.map((name, c) => (
                        <th key={c} scope="col" className="min-w-30 p-0">
                          <span className="flex items-center">
                            <input
                              {...TEXT_PROPS}
                              aria-label={`${c + 1}열 변수명`}
                              placeholder={PLACEHOLDERS[c] ?? '변수'}
                              value={name}
                              onChange={(e) =>
                                change({
                                  ...scratch,
                                  columns: scratch.columns.map((v, i) => (i === c ? e.target.value : v)),
                                })
                              }
                              className={cx(CELL, 'font-bold')}
                            />
                            <button
                              type="button"
                              aria-label={`${c + 1}열 삭제`}
                              disabled={scratch.columns.length <= 1}
                              onClick={() => change(removeColumn(scratch, c))}
                              className={cx(REMOVE, 'shrink-0')}
                            >
                              <X size={14} aria-hidden />
                            </button>
                          </span>
                        </th>
                      ))}
                      <td />
                    </tr>
                  </thead>
                  <tbody>
                    {scratch.rows.map((row, r) => (
                      <tr key={r}>
                        <th scope="row" className="text-xs font-semibold text-muted tabular-nums">
                          {r + 1}
                        </th>
                        {row.map((value, c) => (
                          <td key={c} className="p-0">
                            <input
                              {...TEXT_PROPS}
                              aria-label={`${r + 1}단계 ${scratch.columns[c] || `${c + 1}열`} 값`}
                              value={value}
                              onChange={(e) => change(setCell(scratch, r, c, e.target.value))}
                              className={CELL}
                            />
                          </td>
                        ))}
                        <td className="p-0">
                          <button
                            type="button"
                            aria-label={`${r + 1}단계 행 삭제`}
                            disabled={scratch.rows.length <= 1}
                            onClick={() => change(removeRow(scratch, r))}
                            className={REMOVE}
                          >
                            <X size={14} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-2">
                <Button disabled={scratch.rows.length >= MAX_ROWS} onClick={() => change(addRow(scratch))}>
                  <Plus size={16} aria-hidden />행 추가
                </Button>
                <Button
                  disabled={scratch.columns.length >= MAX_COLUMNS}
                  onClick={() => change(addColumn(scratch))}
                >
                  <Plus size={16} aria-hidden />열 추가
                </Button>
              </div>
            </>
          )}
          <p className="text-xs text-muted">채점에는 쓰이지 않으며, 창을 닫거나 새로고침하면 지워집니다.</p>
        </div>
      )}
    </section>
  )
}
