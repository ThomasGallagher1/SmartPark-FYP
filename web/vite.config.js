// vite.config.js – settings for Vite, the tool that runs the website while developing and builds it.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
 
// https://vite.dev/config/
export default defineConfig({
  // Lets Vite understand React's JSX.
  plugins: [react()],
  server: {
    // Any request starting /api is passed on to the backend on port 3001. The browser only ever
    // talks to the website's own address, so no extra cross-site (CORS) setup is needed.
    proxy: {'/api': 'http://localhost:3001'},
  },
})