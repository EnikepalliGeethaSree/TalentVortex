import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Keep heavy third-party code in separate, cacheable chunks
        codeSplitting: {
          groups: [
            { name: 'vendor-ethers', test: /node_modules[/\\](ethers|@noble|@adraffy|aes-js)[/\\]/, priority: 20 },
            { name: 'vendor-react', test: /node_modules[/\\](react|react-dom|react-router|react-router-dom|scheduler)[/\\]/, priority: 10 },
          ],
        },
      },
    },
  },
})
