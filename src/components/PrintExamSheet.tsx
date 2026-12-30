import { Fragment, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { splitCodeBlanks } from '../lib/blanks.ts'
import { answerSpace, type PrintExam, printedAnswer, printPoints } from '../lib/examPrint.ts'
import type { ExamTrackConfig, Question } from '../types/exam.ts'
import { InlineText, PromptRenderer } from './PromptRenderer.tsx'

function AnswerBox({ question }: { question: Question }) {
  const space = answerSpace(question)
  if (space.kind === 'blanks') {
    return (
      <div className="exam-blanks">
        {space.labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    )
  }
  return (
    <div className="exam-answer" style={{ minHeight: `${space.lines * 7 + 3}mm` }}>
      답
    </div>
  )
}

/**
 * 1부는 문제지, 2부는 정답과 해설지인 A4 시험지. 화면에는 보이지 않는다.
 * 나타나면 바로 인쇄 창을 열고, 인쇄가 끝나면 onDone으로 대상을 비운다.
 */
export default function PrintExamSheet({
  exam,
  track,
  onDone,
}: {
  exam: PrintExam
  track: ExamTrackConfig
  onDone: () => void
}) {
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  useEffect(() => {
    const root = document.documentElement
    const title = document.title
    let cancelled = false
    const finish = () => done.current()
    // 인쇄하는 동안 앱 화면과 치트시트는 숨기고 시험지만 내보낸다. 제목은 PDF 파일 이름이 된다.
    root.dataset.print = 'exam'
    document.title = exam.title
    window.addEventListener('afterprint', finish)
    void (async () => {
      await document.fonts?.ready.catch(() => {})
      await new Promise((resolve) => setTimeout(resolve, 50))
      if (cancelled) return
      try {
        window.print()
      } catch {
        finish()
        return
      }
      if (cancelled) return
      // 인쇄 창이 닫혀도 afterprint를 보내지 않는 브라우저에서는 다음 조작 때 정리한다.
      window.addEventListener('pointerdown', finish)
      window.addEventListener('keydown', finish)
    })()
    return () => {
      cancelled = true
      delete root.dataset.print
      if (document.title === exam.title) document.title = title
      window.removeEventListener('afterprint', finish)
      window.removeEventListener('pointerdown', finish)
      window.removeEventListener('keydown', finish)
    }
  }, [exam])

  const points = printPoints(track.id, exam.questions.length)
  const total = track.id === 'eip-practical' ? exam.questions.length * points : 100
  return createPortal(
    <div className="print-exam" aria-hidden>
      <section>
        <div className="exam-head">
          <h1>{exam.title}</h1>
          <p>
            {track.name} 대비 · {exam.questions.length}문항 · 문항당 {points}점
            {exam.omitted > 0 && ` · 최대 문항 수를 넘은 ${exam.omitted}문항은 뺐습니다`}
          </p>
          <dl>
            <div>
              <dt>날짜</dt>
              <dd>{new Date().toLocaleDateString('ko-KR')}</dd>
            </div>
            <div>
              <dt>이름</dt>
              <dd />
            </div>
            <div>
              <dt>점수</dt>
              <dd className="exam-score">/ {total}</dd>
            </div>
          </dl>
        </div>
        <ol>
          {exam.questions.map((q, i) => (
            <li key={q.id} className="exam-question">
              <h2>
                {i + 1}. <small>({points}점)</small>
              </h2>
              <PromptRenderer text={q.prompt} />
              {q.code && (
                <pre>
                  {splitCodeBlanks(q.code.content).map((part, j) =>
                    part.blank ? <b key={j}>{part.text}</b> : <Fragment key={j}>{part.text}</Fragment>,
                  )}
                </pre>
              )}
              {q.expectedOutput && (
                <div className="exam-output">
                  <b>실행 결과</b>
                  <pre>{q.expectedOutput}</pre>
                </div>
              )}
              {q.choices && (
                <ol className="exam-choices">
                  {q.choices.map((choice, j) => (
                    <li key={choice}>
                      {j + 1}. {choice}
                    </li>
                  ))}
                </ol>
              )}
              <AnswerBox question={q} />
            </li>
          ))}
        </ol>
      </section>
      <section className="exam-key">
        <div className="exam-head">
          <h1>정답 및 해설</h1>
          <p>{exam.title}</p>
        </div>
        <ol>
          {exam.questions.map((q, i) => (
            <li key={q.id}>
              <h2>
                {i + 1}. {q.title}
              </h2>
              <pre>{printedAnswer(q)}</pre>
              <p>
                <InlineText text={q.explanation} />
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>,
    document.body,
  )
}
