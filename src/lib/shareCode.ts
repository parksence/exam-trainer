import {
  type AppState,
  type MultiParseResult,
  type MultiTrackState,
  type ParseResult,
  parseExport,
  parseMultiExport,
  serializeMultiState,
  serializeState,
} from './storage.ts'

/** 압축한 코드와 압축하지 않은 코드의 앞머리. ET2는 트랙이 하나뿐이던 때의 형식이다 */
const SINGLE = { deflated: 'ET2Z:', raw: 'ET2R:' }
const MULTI = { deflated: 'ET3Z:', raw: 'ET3R:' }
type Prefix = typeof SINGLE
/** 풀었을 때 이보다 크면 이 앱이 만든 코드로 보지 않는다. 작은 코드로 메모리를 채우는 일을 막는다. */
const MAX_BYTES = 20 * 1024 * 1024

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  // 인자 수 제한에 걸리지 않도록 나눠서 바꾼다.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[\w-]+$/.test(text)) throw new Error('허용하지 않는 글자')
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  transform: ReadableWritablePair<Uint8Array<ArrayBuffer>, BufferSource>,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_BYTES) {
      await reader.cancel()
      throw new Error('너무 큰 데이터')
    }
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}

/** 학습 데이터를 글자로만 된 코드로 바꾼다. 서버를 거치지 않으며, 압축할 수 없는 브라우저에서는 그대로 담는다. */
async function encode(json: string, prefix: Prefix): Promise<string> {
  const bytes = new TextEncoder().encode(json)
  try {
    return prefix.deflated + toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))
  } catch {
    return prefix.raw + toBase64Url(bytes)
  }
}

/** 모든 트랙의 학습 데이터를 코드 하나로 만든다. */
export const encodeMultiShareCode = (state: MultiTrackState, now: Date = new Date()): Promise<string> =>
  encode(serializeMultiState(state, now), MULTI)

/** 트랙 하나만 담는 예전 형식의 코드를 만든다. */
export const encodeShareCode = (state: AppState, now: Date = new Date()): Promise<string> =>
  // 들여쓰기는 파일을 사람이 읽을 때만 필요하다.
  encode(JSON.stringify(JSON.parse(serializeState(state, now))), SINGLE)

const failure = (message: string) => ({ ok: false as const, errors: [message] })

/** 공유 코드를 풀어 JSON 문자열을 꺼낸다. 메신저에서 끼어든 줄바꿈과 공백은 무시한다. */
async function decode(raw: string, prefixes: readonly Prefix[]): Promise<{ ok: true; json: string } | ReturnType<typeof failure>> {
  const code = raw.replace(/\s+/g, '')
  if (code === '') return failure('공유 코드를 붙여 넣으세요')
  const deflated = prefixes.some((p) => code.startsWith(p.deflated))
  if (!deflated && !prefixes.some((p) => code.startsWith(p.raw))) {
    const { deflated: z, raw: r } = prefixes[0]!
    return failure(`공유 코드가 아닙니다. ${z} 또는 ${r}로 시작하는 코드를 처음부터 끝까지 붙여 넣으세요`)
  }
  if (deflated && typeof DecompressionStream === 'undefined') {
    return failure('이 브라우저는 압축을 풀 수 없습니다. JSON 파일 백업을 사용하세요')
  }
  try {
    const bytes = fromBase64Url(code.slice(SINGLE.deflated.length))
    const plain = deflated ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes
    return { ok: true, json: new TextDecoder('utf-8', { fatal: true }).decode(plain) }
  } catch {
    return failure('공유 코드가 잘렸거나 손상되었습니다. 코드 전체를 다시 복사하세요')
  }
}

/** 공유 코드를 풀어 백업 파일과 똑같이 검증한다. 예전 ET2 코드는 정보처리기사 실기 기록으로 읽는다. */
export async function decodeMultiShareCode(raw: string): Promise<MultiParseResult> {
  const code = await decode(raw, [MULTI, SINGLE])
  return code.ok ? parseMultiExport(code.json) : code
}

export async function decodeShareCode(raw: string): Promise<ParseResult> {
  const code = await decode(raw, [SINGLE])
  return code.ok ? parseExport(code.json) : code
}
