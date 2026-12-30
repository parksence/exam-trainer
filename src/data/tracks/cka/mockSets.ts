import type { MockSet } from '../../mockSets.ts'
import { ARCH } from './arch.ts'
import { NET } from './net.ts'
import { STORAGE } from './storage.ts'
import { TROUBLESHOOT } from './troubleshoot.ts'
import { WORKLOADS } from './workloads.ts'

/**
 * CKA 실전 고정 모의고사 1~3회 (회차당 17문항 · 120분 · 서로 중복 없음).
 * 실제 CKA 시험 문항 수(15~17문항)와 영역 비중(30:25:20:15:10 -> 5:4:3:3:2)을 반영했다.
 */
function buildCkaSets(): readonly MockSet[] {
  const buckets = [
    { list: TROUBLESHOOT, take: 5 },
    { list: ARCH, take: 4 },
    { list: NET, take: 3 },
    { list: WORKLOADS, take: 3 },
    { list: STORAGE, take: 2 },
  ]
  return [1, 2, 3].map((round) => {
    const start = round - 1
    const picked: string[] = []
    // 영역을 고르게 섞어 실제 시험처럼 다양한 과제가 번갈아 나오게 배치한다.
    const perBucket = buckets.map(({ list, take }) =>
      list.slice(start * take, (start + 1) * take).map((q) => q.id),
    )
    const maxLen = Math.max(...perBucket.map((b) => b.length))
    for (let i = 0; i < maxLen; i++) {
      for (const b of perBucket) {
        if (b[i]) picked.push(b[i]!)
      }
    }
    return {
      id: `cka-set-${round}`,
      round,
      questionIds: picked,
    }
  })
}

export const CKA_MOCK_SETS: readonly MockSet[] = buildCkaSets()
