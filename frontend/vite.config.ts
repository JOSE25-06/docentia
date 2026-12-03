import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/assets/knowledge': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('react-router-dom') || id.includes('/react/') || id.includes('react-dom')) {
            return 'vendor-react'
          }
          if (id.includes('framer-motion')) return 'vendor-motion'
          if (id.includes('lucide-react') || id.includes('sonner')) return 'vendor-ui'
          if (id.includes('docx') || id.includes('jspdf')) return 'vendor-export'
          if (id.includes('recharts')) return 'vendor-charts'
          if (id.includes('mermaid') || id.includes('cytoscape')) return 'vendor-diagrams'
          if (id.includes('katex')) return 'vendor-katex'
        },
      },
    },
  },
});
