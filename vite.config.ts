import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // 相对基路径：部署到 Vercel、Netlify、Cloudflare Pages 或 GitHub Pages 子路径都能直接工作
  base: './',
  plugins: [react()],
})
