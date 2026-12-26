import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/nasdaq-7pct-3day-study/followup-3/',
  plugins: [react()],
  build: {
    outDir: 'dist-followup3',
    rollupOptions: {
      input: { main: 'followup3.html' },
    },
  },
})
