import type { TrackContent } from '../content.ts'
import { ARCH } from './arch.ts'
import { CHEATSHEETS } from './cheatsheets.ts'
import { FLASHCARDS } from './flashcards.ts'
import { CKA_MOCK_SETS } from './mockSets.ts'
import { NET } from './net.ts'
import { STORAGE } from './storage.ts'
import { TROUBLESHOOT } from './troubleshoot.ts'
import { WORKLOADS } from './workloads.ts'

/** CKA 60문항. 영역마다 시험 비중(30, 25, 20, 15, 10%)에 맞춰 18, 15, 12, 9, 6문항을 둔다. */
export const CKA: TrackContent = {
  questions: [...TROUBLESHOOT, ...ARCH, ...NET, ...WORKLOADS, ...STORAGE],
  flashcards: FLASHCARDS,
  cheatsheets: CHEATSHEETS,
  mockSets: CKA_MOCK_SETS,
}
