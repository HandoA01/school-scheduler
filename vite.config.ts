import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  // 학사일정 읽기 worker(calendarImport.worker.ts)가 pdf.js 등을 나눠 불러와서 es 형식이어야 빌드된다
  worker: { format: 'es' },
  // 다른 프로젝트(5173 등)와 겹치면 조용히 옮겨가지 않고 오류로 멈추게 한다. electron/main.js의 주소와 같아야 함
  server: { port: 5174, strictPort: true },
});