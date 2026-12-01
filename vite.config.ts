import { fileURLToPath, URL } from 'node:url'

import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'

// Gera /llms.txt (versão da documentação para IA) a partir do modelo, com a URL
// da API do ambiente em uso (VITE_API_BASE_URL de .env.development/.env.production).
function llmsTxt(): Plugin {
  const template = fileURLToPath(new URL('./src/views/docs/llms.template.txt', import.meta.url))
  let apiBase = ''
  const render = () => readFileSync(template, 'utf8').replaceAll('{{API_BASE_URL}}', apiBase)
  return {
    name: 'orbitus-llms-txt',
    configResolved(config) {
      apiBase = String(config.env.VITE_API_BASE_URL || 'https://SEU-SERVIDOR-DA-API').trim().replace(/\/+$/, '')
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== `${server.config.base}llms.txt`) return next()
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(render())
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: render() })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    {
      name: 'validate-mode-env',
      config(_config, { mode }) {
        if (mode !== 'development' && mode !== 'production') return
        const env = loadEnv(mode, process.cwd(), 'VITE_')
        const required = ['VITE_API_BASE_URL', 'VITE_GOOGLE_CLIENT_ID']
        const missing = required.filter((name) => !env[name]?.trim())
        if (missing.length) {
          throw new Error(`Configure ${missing.join(', ')} em .env.${mode} antes de iniciar o Vite.`)
        }
      },
    },
    llmsTxt(),
    vue(),
    vueJsx(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  server: {
    host: true,
    allowedHosts: true,
    proxy: {
      '/finance-api': {
        target: 'http://127.0.0.1',
        headers: {
          host: 'projetos.local',
        },
        rewrite: (path) => path.replace(/^\/finance-api/, '/finance-app/back'),
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return
          }

          if (id.includes('primevue')) {
            return 'primevue'
          }

          if (id.includes('@kangc') || id.includes('highlight.js') || id.includes('prismjs')) {
            return 'editor'
          }

          if (id.includes('chart.js')) {
            return 'charts'
          }

          if (id.includes('vue') || id.includes('pinia') || id.includes('vue-router')) {
            return 'vue'
          }

          return 'vendor'
        },
      },
    },
  },
})
