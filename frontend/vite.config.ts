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
        host: '127.0.0.1',
        proxy: isDev ? {
            '/api/': {
                target: 'http://127.0.0.1:3000',
                rewrite: path => path.slice(4),
            },
        } : undefined,
        port: 5173,
        strictPort: true,
        allowedHosts: isDev ? ['lvh.me', '.lvh.me'] : [],
        fs: {
            strict: false,
        }
    },
  }
})