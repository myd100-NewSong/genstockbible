import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages는 /저장소이름/ 하위 주소를 쓰므로 상대 경로로 빌드합니다.
export default defineConfig({
  base: './',
  plugins: [react()],
});
