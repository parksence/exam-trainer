import { encode } from 'uqr'

/** 휴대폰 카메라로 무리 없이 읽을 수 있는 코드 길이. 이보다 길면 칸이 너무 촘촘해진다. */
export const MAX_QR_LENGTH = 1800
/** 규격에서 정한 QR 둘레의 여백(칸) */
const QUIET_ZONE = 4

export interface QrImage {
  /** 여백을 포함한 viewBox 한 변의 칸 수 */
  size: number
  /** 검은 칸을 그리는 path의 d */
  path: string
}

/** 글자를 QR 코드의 SVG 경로로 바꾼다. 네트워크를 쓰지 않는다. 너무 길면 null. */
export function createQr(text: string): QrImage | null {
  if (text === '' || text.length > MAX_QR_LENGTH) return null
  const { data, size } = encode(text, { ecc: 'L', border: 0 })
  let path = ''
  data.forEach((row, y) => {
    // 이어진 검은 칸은 직사각형 하나로 그려 용량을 줄이고 칸 사이에 틈이 생기지 않게 한다.
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue
      const start = x
      while (row[x + 1]) x += 1
      path += `M${start + QUIET_ZONE} ${y + QUIET_ZONE}h${x - start + 1}v1h-${x - start + 1}z`
    }
  })
  return { size: size + QUIET_ZONE * 2, path }
}
