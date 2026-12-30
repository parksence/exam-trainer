import { useCallback, useEffect, useRef, useState } from 'react'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * 서비스 워커를 등록하고 새 버전이 준비되었는지 알려 준다.
 * 새 버전은 update를 부르거나 모든 탭을 닫기 전에는 적용되지 않는다.
 */
export function usePwaUpdate() {
  const [ready, setReady] = useState(false)
  const registration = useRef<ServiceWorkerRegistration | null>(null)
  const requested = useRef(false)

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const container = navigator.serviceWorker
    let lastCheck = Date.now()

    const watch = (worker: ServiceWorker | null) => {
      worker?.addEventListener('statechange', () => {
        // 처음 설치할 때는 바뀐 버전이 아니므로 알리지 않는다.
        if (worker.state === 'installed' && container.controller) setReady(true)
      })
    }
    const onControllerChange = () => {
      if (requested.current) location.reload()
      // 다른 탭에서 업데이트했다. 여기서 하던 일이 끊기지 않도록 새로고침은 사용자가 정한다.
      else setReady(true)
    }
    // 앱을 오래 켜 두면 브라우저가 새 버전을 찾지 않으므로 화면에 돌아올 때 확인한다.
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_INTERVAL_MS) return
      lastCheck = Date.now()
      registration.current?.update().catch(() => {})
    }

    const hadController = container.controller !== null
    if (hadController) container.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', onVisible)
    container
      .register('/sw.js')
      .then((reg) => {
        registration.current = reg
        if (reg.waiting && container.controller) setReady(true)
        watch(reg.installing)
        reg.addEventListener('updatefound', () => watch(reg.installing))
      })
      .catch(() => {
        // 등록하지 못해도 온라인에서는 그대로 쓸 수 있다.
      })
    return () => {
      container.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const update = useCallback(() => {
    const waiting = registration.current?.waiting
    if (!waiting) {
      location.reload()
      return
    }
    requested.current = true
    // 첫 방문에서 설치된 탭은 위에서 이벤트를 듣지 않으므로 여기에서 직접 기다린다.
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }, [])

  return { ready, update }
}
