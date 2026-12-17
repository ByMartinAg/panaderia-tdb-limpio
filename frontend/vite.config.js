import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Durante el desarrollo (npm run dev) Vite atiende la pantalla y redirige
// todo lo que empiece con /api al servidor Flask del puerto 5000.
// Para usar el sistema se compila con npm run build y Flask entrega dist/.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // también escucha en la red local, para probar en la tablet
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
