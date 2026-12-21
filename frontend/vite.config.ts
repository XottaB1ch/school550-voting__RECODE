import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isDev = mode === 'development'

  return {
    plugins: [
        react(),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': resolve(__dirname, 'src'),
        },
    },
    server: {
        open: isDev ? 'http://lvh.me:5173' : true,
        host: isDev,
        port: 5173,
        strictPort: true,
        allowedHosts: isDev ? ['lvh.me', '.lvh.me'] : [],
        fs: {
            strict: false,
        },
        proxy: {
            '/api': {
                target: 'https://api.school550-voting.ru',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api/, ''),
            },
        },
    },
  }
})