import { type AppState, type ParseResult, parseExport, serializeState } from './storage.ts'

/** 압축한 코드와 압축하지 않은 코드의 앞머리 */
const DEFLATED = 'ET2Z:'
const RAW = 'ET2R:'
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
export async function encodeShareCode(state: AppState, now: Date = new Date()): Promise<string> {
  // 들여쓰기는 파일을 사람이 읽을 때만 필요하다.
  const json = JSON.stringify(JSON.parse(serializeState(state, now)))
  const bytes = new TextEncoder().encode(json)
  try {
    return DEFLATED + toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))
  } catch {
    return RAW + toBase64Url(bytes)
  }
}

const failure = (message: string): ParseResult => ({ ok: false, errors: [message] })

/** 공유 코드를 풀어 백업 파일과 똑같이 검증한다. 메신저에서 끼어든 줄바꿈과 공백은 무시한다. */
export async function decodeShareCode(raw: string): Promise<ParseResult> {
  const code = raw.replace(/\s+/g, '')
  if (code === '') return failure('공유 코드를 붙여 넣으세요')
  const deflated = code.startsWith(DEFLATED)
  if (!deflated && !code.startsWith(RAW)) {
    return failure('공유 코드가 아닙니다. ET2Z: 또는 ET2R:로 시작하는 코드를 처음부터 끝까지 붙여 넣으세요')
  }
  if (deflated && typeof DecompressionStream === 'undefined') {
    return failure('이 브라우저는 압축을 풀 수 없습니다. JSON 파일 백업을 사용하세요')
  }
  let json: string
  try {
    const bytes = fromBase64Url(code.slice(DEFLATED.length))
    const plain = deflated ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes
    json = new TextDecoder('utf-8', { fatal: true }).decode(plain)
  } catch {
    return failure('공유 코드가 잘렸거나 손상되었습니다. 코드 전체를 다시 복사하세요')
  }
  return parseExport(json)
}
