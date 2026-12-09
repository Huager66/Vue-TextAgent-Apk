import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    // 允许局域网 / 内网穿透访问
    host: true,
    // cpolar 的域名（.cpolar.top 覆盖以后更换的子域名）
    allowedHosts: ['36042afe.r79.cpolar.top', '.cpolar.top'],
    // Android 包内 WebView 从 file:// 加载时，API 请求需要这些来源
    cors: {
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'null', 'file://'],
      credentials: true,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    },
    // 隧道环境下 HMR 的 WebSocket 容易反复重连、触发整页刷新，直接关掉
    hmr: false,
    proxy: {
      // 手机通过隧道访问时，前端和后端共用同一个域名：
      //   https://xxx.cpolar.top/      -> Vite
      //   https://xxx.cpolar.top/api/* -> FastAPI (127.0.0.1:8000)
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        ws: false,
      },
    },
  },
})
