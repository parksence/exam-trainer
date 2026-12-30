import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    // CSS를 ?raw로 읽는 테스트가 있어 내용을 비우지 않게 한다.
    css: true,
    include: ['src/**/*.test.ts'],
  },
})
