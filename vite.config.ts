import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  // 다른 프로젝트(5173 등)와 겹치면 조용히 옮겨가지 않고 오류로 멈추게 한다. electron/main.js의 주소와 같아야 함
  server: { port: 5174, strictPort: true },
});