import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages uyumlu base yapılandırması ('./' tüm repo adları ve alt dizinlerle sorunsuz çalışır)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('@react-three')) {
            return 'three-vendor'
          }
          if (id.includes('node_modules/firebase') || id.includes('@firebase')) {
            return 'firebase-vendor'
          }
        },
      },
    },
  },
})
