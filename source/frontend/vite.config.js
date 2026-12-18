import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // relative asset paths: the built site works from any URL path (/, /dashboard/, …)
  base: './',
  server: {
    port: 3000,
    open: true,
    // the data service (server/dashboard_api.py) during development, as nginx does on the screen
    // machine: run it, and set VITE_API_BASE=/api/dashboard in frontend/.env
    proxy: {
      '/api/dashboard': 'http://127.0.0.1:3001'
    }
  },
  preview: {
    proxy: {
      '/api/dashboard': 'http://127.0.0.1:3001'
    }
  },
  build: {
    // the echarts chunk (core + line/bar charts) is ~520 kB on its own
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // the chart library changes far less often than the app, so it gets its own cached file
        manualChunks(id) {
          if (/node_modules[\\/](echarts|zrender)[\\/]/.test(id)) return 'echarts'
        }
      }
    }
  }
})
