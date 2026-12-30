import { Copy, QrCode } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createQr, MAX_QR_LENGTH } from '../lib/qrSvg.ts'
import { decodeMultiShareCode, encodeMultiShareCode } from '../lib/shareCode.ts'
import type { MultiParseResult, MultiTrackState } from '../lib/storage.ts'
import { Button, cx, FIELD_CLASS, Panel } from './ui.tsx'

const formatSize = (bytes: number) => (bytes < 1024 ? `${bytes}바이트` : `${(bytes / 1024).toFixed(1)}KB`)

const CODE_PROPS = {
  rows: 3,
  spellCheck: false,
  autoCapitalize: 'off',
  autoCorrect: 'off',
  autoComplete: 'off',
  className: cx(FIELD_CLASS, 'block resize-y py-2 font-mono break-all'),
}

export type Incoming = Omit<Extract<MultiParseResult, { ok: true }>, 'ok'>

/** 서버 없이 다른 기기로 옮긴다. 코드는 이 브라우저 안에서만 만들고 푼다. */
export function ShareCard({
  state,
  onIncoming,
}: {
  state: MultiTrackState
  onIncoming: (name: string, data: Incoming) => void
}) {
  /** 코드를 만든 시점의 상태. 그 뒤에 더 풀었으면 코드가 낡은 것이다. */
  const [made, setMade] = useState<{ code: string; from: MultiTrackState } | null>(null)
  const [copied, setCopied] = useState<'copied' | 'failed' | null>(null)
  const [input, setInput] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const codeRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (copied !== 'copied') return
    const timer = setTimeout(() => setCopied(null), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const make = async () => {
    setCopied(null)
    setMade({ code: await encodeMultiShareCode(state), from: state })
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(made!.code)
      setCopied('copied')
    } catch {
      // 권한이 막혀 있으면 직접 복사할 수 있게 골라 둔다.
      codeRef.current?.select()
      setCopied('failed')
    }
  }
  const load = async () => {
    const result = await decodeMultiShareCode(input)
    setErrors(result.ok ? [] : result.errors)
    if (!result.ok) return
    setInput('')
    onIncoming('공유 코드로 가져온 데이터', result)
  }

  const qr = made && createQr(made.code)
  return (
    <Panel className="space-y-3">
      <div>
        <h3 className="text-[15px] font-bold">다른 기기로 옮기기 (공유 코드 · QR)</h3>
        <p className="mt-1 text-sm text-sub">
          세 시험의 학습 데이터를 코드 하나로 바꿔 다른 기기에 붙여 넣습니다. 코드에는 메모와 나만의 문제까지 모두
          들어 있으니 다른 사람에게 보내지 마세요.
        </p>
      </div>
      <Button onClick={() => void make()}>
        <QrCode size={16} aria-hidden />
        {made ? '공유 코드 다시 만들기' : '공유 코드 만들기'}
      </Button>
      {made && (
        <div className="space-y-2 rounded-xl bg-sunken p-3">
          <textarea
            {...CODE_PROPS}
            ref={codeRef}
            readOnly
            aria-label="만든 공유 코드"
            value={made.code}
            onFocus={(e) => e.target.select()}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => void copy()}>
              <Copy size={16} aria-hidden />
              복사하기
            </Button>
            <span className="text-xs text-muted tabular-nums">
              {made.code.length.toLocaleString('ko-KR')}자 · {formatSize(made.code.length)}
            </span>
          </div>
          <p role="status" className="text-sm text-sub empty:hidden">
            {copied === 'copied'
              ? '복사했습니다.'
              : copied === 'failed'
                ? '자동으로 복사하지 못했습니다. 선택된 코드를 직접 복사하세요.'
                : ''}
          </p>
          {made.from !== state && (
            <p className="text-sm font-medium text-warn">
              코드를 만든 뒤에 기록이 바뀌었습니다. 최신 기록을 옮기려면 다시 만드세요.
            </p>
          )}
          {qr ? (
            <div>
              {/* 어두운 화면에서도 카메라가 읽을 수 있도록 바탕은 항상 흰색으로 둔다. */}
              <svg
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                role="img"
                aria-label="공유 코드 QR"
                shapeRendering="crispEdges"
                className="-mx-3 aspect-square w-[calc(100%+1.5rem)] max-w-100 bg-white"
              >
                <path d={qr.path} fill="#000" />
              </svg>
              <p className="mt-1.5 text-xs text-muted">
                다른 기기의 카메라나 QR 앱으로 읽은 글자를 복사해, 그 기기의 이 화면에 붙여 넣으세요.
              </p>
            </div>
          ) : (
            <p className="text-sm text-sub">
              기록이 많아 QR 대신 공유 코드 복사 또는 JSON 파일 백업을 사용하세요. QR은{' '}
              {MAX_QR_LENGTH.toLocaleString('ko-KR')}자까지 만들 수 있습니다.
            </p>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void load()
        }}
        className="space-y-2 border-t pt-3"
      >
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">공유 코드로 가져오기</span>
          <textarea
            {...CODE_PROPS}
            placeholder="ET3Z: 또는 ET2Z:로 시작하는 코드"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setErrors([])
            }}
          />
        </label>
        {errors.length > 0 && (
          <ul role="alert" className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-sm text-bad">
            {errors.slice(0, 5).map((e, i) => (
              <li key={i}>{e}</li>
            ))}
            {errors.length > 5 && <li>그 밖의 오류 {errors.length - 5}건</li>}
          </ul>
        )}
        <Button type="submit" disabled={input.trim() === ''}>
          불러오기
        </Button>
      </form>
    </Panel>
  )
}
