import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Para onde o servidor do Vite encaminha os pedidos que começam por /api.
  const target = env.VITE_PROXY_TARGET || 'http://localhost:3000'
  return {
    // react() = suporte a JSX; tailwindcss() = estilos.
    plugins: [react(), tailwindcss()],
    // /api/... é encaminhado para o backend sem o prefixo /api. Como o browser só fala com o
    // servidor do Vite (mesma origem), não é preciso CORS no backend.
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
      },
    },
    // O endereço @/... aponta para a pasta src (imports mais curtos).
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    // Configuração dos testes (Vitest): simula um browser (jsdom) e só procura ficheiros em test/.
    test: {
      environment: 'jsdom',
      setupFiles: ['./test/setup.js'],
      include: ['test/**/*.test.{js,jsx}'],
    },
  }
})
