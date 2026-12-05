import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("react-router")) return "vendor-router";
            if (id.includes("react-dom") || id.includes("/react/")) return "vendor-react";
            if (id.includes("fuse.js") || id.includes("typed.js")) return "vendor-search";
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/uploads': {
        target: 'http://localhost:3004',
        changeOrigin: true,
      },
    },
  },
})
