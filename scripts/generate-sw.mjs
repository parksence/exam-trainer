// 빌드 결과를 오프라인에서도 열 수 있도록 dist/sw.js를 만든다. `pnpm build`의 마지막 단계에서 실행한다.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIST = join(import.meta.dirname, '..', 'dist')
const STATIC = [
  '/index.html',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
]
const files = [...STATIC, ...readdirSync(join(DIST, 'assets')).sort().map((name) => `/assets/${name}`)]
const missing = files.filter((file) => !existsSync(join(DIST, file)))
if (missing.length > 0) throw new Error(`프리캐시할 파일이 없습니다: ${missing.join(', ')}`)

const source = (version) => `// scripts/generate-sw.mjs가 만든 파일입니다. 직접 고치지 마세요.
const PREFIX = 'exam-trainer-'
const CACHE = PREFIX + '${version}'
const PRECACHE = ${JSON.stringify(['/', ...files], null, 2)}

async function precache() {
  const cache = await caches.open(CACHE)
  await Promise.all(
    PRECACHE.map(async (url) => {
      // HTTP 캐시에 남은 예전 응답을 새 버전으로 저장하지 않는다.
      const response = await fetch(url, { cache: 'reload' })
      const type = response.headers.get('content-type') || ''
      const isPage = url === '/' || url === '/index.html'
      // vite preview처럼 없는 파일에 첫 화면 HTML을 주는 서버도 있어 형식까지 확인한다.
      if (!response.ok || type.includes('text/html') !== isPage) throw new Error('프리캐시 실패: ' + url)
      // 리디렉션된 응답은 페이지 이동에 쓸 수 없어 내용만 다시 담는다.
      await cache.put(
        url,
        response.redirected
          ? new Response(await response.blob(), { headers: { 'content-type': type } })
          : response,
      )
    }),
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precache().catch(async (error) => {
      await caches.delete(CACHE)
      throw error
    }),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))),
      ),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

async function respond(request, path) {
  // 앱 파일만 캐시에서 주고, 정적 요약집과 404를 포함한 나머지는 서버 응답을 그대로 돌려준다.
  if (PRECACHE.includes(path)) {
    const cached = await (await caches.open(CACHE)).match(path)
    if (cached) return cached
  }
  try {
    return await fetch(request)
  } catch (error) {
    if (request.mode !== 'navigate') throw error
    // 오프라인에서는 같은 치트시트가 들어 있는 앱으로 보낸다.
    if (!path.startsWith('/cheatsheets')) return Response.redirect('/')
    const track = path.includes('/sheet-cka-') ? 'cka/' : path.includes('/sheet-w-') ? 'eip-written/' : ''
    return Response.redirect('/#' + track + 'study')
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  event.respondWith(respond(request, url.pathname))
})
`

// 파일 내용이나 이 스크립트가 바뀔 때만 버전이 달라진다.
const hash = createHash('sha256').update(source(''))
for (const file of files) hash.update(file).update(readFileSync(join(DIST, file)))
const version = hash.digest('hex').slice(0, 12)
writeFileSync(join(DIST, 'sw.js'), source(version))
console.log(`dist/sw.js 생성: 파일 ${files.length + 1}개, 버전 ${version}`)
