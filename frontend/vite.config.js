import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // react() = suporte a JSX; tailwindcss() = estilos.
  plugins: [react(), tailwindcss()],
  // A API só aceita pedidos vindos de http://localhost:5173 (CORS_ORIGINS).
  // Se a porta estiver ocupada, falha com um erro claro em vez de mudar sozinho para a 5174.
  server: { port: 5173, strictPort: true },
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
})
