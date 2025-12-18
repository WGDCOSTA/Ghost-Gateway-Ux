import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      include: ['buffer', 'crypto', 'stream', 'util'],
      globals: { Buffer: true, global: true, process: true },
    }),
  ],
  server: {
    proxy: {
      '/api-primary': {
        target: 'https://api.efps.live',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-primary/, ''),
        secure: false,
      },
      '/api-fallback': {
        target: 'https://node2.efps.live',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-fallback/, ''),
        secure: false,
      },
      '/ghostchat-primary': {
        target: 'wss://api.efps.live/ghostchat',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ghostchat-primary/, ''),
        secure: false,
        headers: {
          Origin: 'https://api.efps.live'
        }
      },
      '/ghostchat-fallback': {
        target: 'wss://node2.efps.live/ghostchat',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ghostchat-fallback/, ''),
        secure: false,
        headers: {
          Origin: 'https://node2.efps.live'
        }
      }
    }
  }
})
