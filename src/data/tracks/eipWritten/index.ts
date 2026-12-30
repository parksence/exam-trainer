import type { TrackContent } from '../content.ts'
import { CHEATSHEETS } from './cheatsheets.ts'
import { DB } from './db.ts'
import { FLASHCARDS } from './flashcards.ts'
import { PROG } from './prog.ts'
import { SW_DEV } from './swDev.ts'
import { SYS_MGMT } from './sysMgmt.ts'

/** 2027년에 개편된 정보처리기사 필기. 과목마다 20문항씩, 시험지의 과목 순서대로 둔다. */
export const EIP_WRITTEN: TrackContent = {
  questions: [...SW_DEV, ...DB, ...PROG, ...SYS_MGMT],
  flashcards: FLASHCARDS,
  cheatsheets: CHEATSHEETS,
  mockSets: [],
}
