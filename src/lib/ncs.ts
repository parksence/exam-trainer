import { NCS_DOMAINS, type NcsDomain } from '../data/ncsDomains.ts'
import type { ProgressMap } from '../types/exam.ts'
import { mastery } from './srs.ts'

export type NcsLevel = 'none' | 'weak' | 'fair' | 'good'

export interface NcsCoverage {
  domain: NcsDomain
  attempted: number
  total: number
  /** 풀어 본 문제의 평균 숙련도 0~1. 푼 문제가 없으면 0 */
  rate: number
  level: NcsLevel
}

/** 주요항목마다 얼마나 풀었고 얼마나 익혔는지 센다. */
export function analyzeNcsCoverage(progress: ProgressMap, now: Date = new Date()): NcsCoverage[] {
  return NCS_DOMAINS.map((domain) => {
    const tried = domain.questionIds.flatMap((id) => {
      const p = progress[id]
      return p && p.attempts > 0 ? [mastery(p, now)] : []
    })
    const rate = tried.length === 0 ? 0 : tried.reduce((a, b) => a + b, 0) / tried.length
    return {
      domain,
      attempted: tried.length,
      total: domain.questionIds.length,
      rate,
      level: tried.length === 0 ? 'none' : rate < 0.5 ? 'weak' : rate < 0.8 ? 'fair' : 'good',
    }
  })
}
