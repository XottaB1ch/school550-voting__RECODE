import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { resolve } from "node:path"

const root = import.meta.dirname

export default defineConfig(({ mode }) => {
    const isDev = mode === "development"

    return {
        plugins: [react(), tailwindcss()],
        resolve: {
            alias: {
                "@": resolve(root, "src")
            }
        },
        server: {
            open: isDev ? "http://localhost:5173/" : true,
            host: "127.0.0.1",
            proxy: isDev
                ? {
                      "/api/": {
                          target: "http://127.0.0.1:3000",
                          rewrite: (path) => path.slice(4)
                      }
                  }
                : undefined,
            port: 5173,
            strictPort: true,
            fs: {
                strict: true,
                allow: [root, resolve(root, "../backend/src/utils/classMatch.ts")]
            }
        }
    }
})
