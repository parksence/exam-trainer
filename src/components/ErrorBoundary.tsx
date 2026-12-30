import { Download, RefreshCw } from 'lucide-react'
import { Component, type ReactNode, useState } from 'react'
import { downloadJson } from '../lib/download.ts'
import { backupFileName } from '../lib/format.ts'
import { STORAGE_KEY } from '../lib/storage.ts'
import { Button } from './ui.tsx'

function CrashScreen() {
  const [message, setMessage] = useState('')

  // 앱 상태를 믿을 수 없으므로 저장소에 남은 문자열을 검사하지 않고 그대로 내보낸다.
  const backup = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw === null) {
        setMessage('이 브라우저에 저장된 학습 데이터가 없습니다.')
        return
      }
      downloadJson(raw, backupFileName())
      setMessage('백업 파일을 내려받았습니다. 내 문제 화면에서 다시 가져올 수 있습니다.')
    } catch {
      setMessage('브라우저 저장소를 읽지 못해 백업하지 못했습니다.')
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div role="alert" className="w-full max-w-md rounded-2xl border bg-surface p-5 shadow-card">
        <h1 className="text-lg font-bold">화면을 표시하지 못했습니다</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-sub">
          예상하지 못한 오류가 났습니다. 저장된 학습 기록은 그대로 남아 있습니다. 새로고침해도 같은 화면이
          나오면 먼저 백업 파일을 내려받으세요.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => location.reload()}>
            <RefreshCw size={16} aria-hidden />
            다시 시도(새로고침)
          </Button>
          <Button onClick={backup}>
            <Download size={16} aria-hidden />
            학습 데이터 백업
          </Button>
        </div>
        <p role="status" className="mt-2 text-sm text-sub">
          {message}
        </p>
      </div>
    </main>
  )
}

/** 렌더링 오류가 나도 빈 화면 대신 백업과 새로고침을 할 수 있게 한다. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? <CrashScreen /> : this.props.children
  }
}
