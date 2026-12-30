import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // 문제를 고쳐 배포해도 바뀌지 않는 React는 따로 나눠 브라우저 캐시를 그대로 쓰게 한다.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/].*(react|react-dom|scheduler)[\\/]/ },
            // 전체 문제는 loader.ts가 필요할 때 받는다. 목록 정보(meta, indexData)는 첫 화면에 남긴다.
            { name: 'questions', test: /src[\\/]data[\\/]questions[\\/](index|programming|sqlDb|networkSecurity|swEngineering)\.ts/ },
            // 트랙이 늘어도 첫 화면 코드가 커지지 않게 필기와 CKA의 목록 정보를 따로 나눈다.
            { name: 'trackIndex', test: /src[\\/]data[\\/]tracks[\\/]indexData\.ts/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    // CSS를 ?raw로 읽는 테스트가 있어 내용을 비우지 않게 한다.
    css: true,
    include: ['src/**/*.test.ts'],
  },
})
