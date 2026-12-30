import type { PrintNote } from '../lib/cheatprint.ts'
import type { Cheatsheet } from '../types/exam.ts'

/** 화면에는 보이지 않고 인쇄할 때만 나온다. 모양은 index.css의 인쇄 스타일이 정한다. */
export function PrintSheets({
  sheets,
  notes,
  omitted,
  trackName,
}: {
  sheets: readonly Cheatsheet[]
  notes: PrintNote[]
  omitted: number
  trackName: string
}) {
  return (
    <div className="print-sheets" aria-hidden>
      <p className="print-title">{trackName} 직전 요약</p>
      <div className="print-columns">
        {notes.length > 0 && (
          <section>
            <h2>내 오답 메모</h2>
            <ul>
              {notes.map((n) => (
                <li key={n.id}>
                  <b>{n.title}</b> {n.note}
                </li>
              ))}
            </ul>
            {omitted > 0 && <p>이 밖에 메모 {omitted}개가 더 있습니다.</p>}
          </section>
        )}
        {sheets.map((sheet) => (
          <section key={sheet.id}>
            <h2>{sheet.title}</h2>
            {sheet.sections.map((s) => (
              <div key={s.heading}>
                <h3>{s.heading}</h3>
                {s.items && (
                  <ul>
                    {s.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
                {s.table && (
                  <table>
                    <thead>
                      <tr>
                        {s.table.headers.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.table.rows.map((row) => (
                        <tr key={row[0]}>
                          {row.map((cell, c) => (
                            <td key={c}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}
            {sheet.pitfalls.length > 0 && (
              <div>
                <h3>주의사항</h3>
                <ul>
                  {sheet.pitfalls.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
