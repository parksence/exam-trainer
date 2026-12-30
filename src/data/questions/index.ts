import type { PracticalCategoryId, Question } from '../../types/exam.ts'
import { networkSecurityQuestions } from './networkSecurity.ts'
import { programmingQuestions } from './programming.ts'
import { sqlDbQuestions } from './sqlDb.ts'
import { swEngineeringQuestions } from './swEngineering.ts'

/**
 * 지문과 해설까지 담은 전체 문제. 용량이 커서 별도 청크로 나눈다.
 * 화면에서는 직접 가져오지 말고 loader.ts로 불러온다.
 */
export const QUESTIONS = [
  ...programmingQuestions,
  ...sqlDbQuestions,
  ...networkSecurityQuestions,
  ...swEngineeringQuestions,
] as Array<Question & { category: PracticalCategoryId }>
