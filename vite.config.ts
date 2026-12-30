import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // 문제를 고쳐 배포해도 바뀌지 않는 React는 따로 나눠 브라우저 캐시를 그대로 쓰게 한다.
        codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/].*(react|react-dom|scheduler)[\\/]/ }] },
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
