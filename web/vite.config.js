import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages 주소가 https://kihyeonyee.github.io/MediBridge/ 라서, 배포할 때만 /MediBridge/ 아래에서 동작하게
  base: process.env.GITHUB_ACTIONS ? '/MediBridge/' : '/',
})
