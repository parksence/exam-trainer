import { isTrackId, TRACKS } from '../data/tracks.ts'
import type { ExamTrackId } from '../types/exam.ts'

export const VIEW_IDS = ['dashboard', 'practice', 'mock', 'study', 'manage'] as const
export type ViewId = (typeof VIEW_IDS)[number]

export const VIEW_LABELS: Record<ViewId, string> = {
  dashboard: '대시보드',
  practice: '문제풀이',
  mock: '모의고사',
  study: '암기·요약',
  manage: '내 문제',
}

export interface Route {
  track: ExamTrackId
  view: ViewId
}

const isView = (value: string | undefined): value is ViewId => (VIEW_IDS as readonly string[]).includes(value ?? '')

/**
 * 주소의 해시를 화면으로 바꾼다. 형식은 #트랙/화면이다.
 * 트랙이 생기기 전의 #practice 같은 주소는 정보처리기사 실기로 열고, 해시가 없으면 마지막에 쓰던 트랙을 연다.
 */
export function parseRoute(hash: string, lastTrack: ExamTrackId = 'eip-practical'): Route {
  const [head = '', view] = hash.replace(/^#\/?/, '').split('/')
  if (isTrackId(head)) return { track: head, view: isView(view) ? view : 'dashboard' }
  if (isView(head)) return { track: 'eip-practical', view: head }
  return { track: lastTrack, view: 'dashboard' }
}

export const routeHash = ({ track, view }: Route): string => `#${track}/${view}`

export const APP_NAME = 'IT 자격증 합격 트레이너'
export const APP_TITLE = `${APP_NAME} · 정처기 실기·필기·CKA`

/** 검색 결과에 나오는 첫 화면의 제목은 그대로 두고, 나머지 화면에는 트랙과 화면 이름을 앞에 붙인다. */
export function pageTitle({ track, view }: Route): string {
  if (track === 'eip-practical' && view === 'dashboard') return APP_TITLE
  return `${TRACKS[track].shortName} · ${VIEW_LABELS[view]} · ${APP_NAME}`
}
