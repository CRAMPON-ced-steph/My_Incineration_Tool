import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { execSync } from 'node:child_process'
import process from 'node:process'

// Date et commit de la version, affichés dans la fenêtre « Informations générales »
// (menu du canevas). Sur Vercel, le commit vient de VERCEL_GIT_COMMIT_SHA.
const commitCourt = () => {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: {
    __APP_BUILD__: JSON.stringify({ date: new Date().toISOString(), commit: commitCourt() }),
  },
  server: {
    open: true,
    port: 5173,
    // Ne jamais basculer silencieusement sur un autre port : si 5173 est pris,
    // échouer avec un message clair (le script predev tue les instances zombies avant).
    strictPort: true,
    // Précompiler l'app dès le démarrage pour éviter les 30-60 s de première page à froid.
    warmup: {
      clientFiles: ['./src/main.jsx'],
    },
  },
})