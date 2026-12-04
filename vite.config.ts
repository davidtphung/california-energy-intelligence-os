import type { Connect, Plugin } from 'vite'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleEiaRequest } from './api/eia/handler.mjs'

function liveApi(): Plugin {
  const attach = (middlewares: Connect.Server) => {
    middlewares.use(async (req, res, next) => {
      const url = req.url || ''
      if (url.startsWith('/api/live/eia')) {
        try {
          const out = await handleEiaRequest(url, process.env)
          res.statusCode = out.status
          for (const [key, value] of Object.entries(out.headers)) res.setHeader(key, value)
          res.end(JSON.stringify(out.body))
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'EIA proxy failed' }))
        }
        return
      }
      if (url.startsWith('/api/live/caiso/')) {
        const path = url.replace(/^\/api\/live\/caiso/, '/outlook/current')
        try {
          const upstream = await fetch(`https://www.caiso.com${path}`, {
            headers: { Accept: 'text/csv,text/plain,*/*' },
          })
          const body = Buffer.from(await upstream.arrayBuffer())
          res.statusCode = upstream.status
          const type = upstream.headers.get('content-type')
          if (type) res.setHeader('Content-Type', type)
          res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=20')
          res.end(body)
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Cache-Control', 'no-store')
          res.end(err instanceof Error ? err.message : 'CAISO proxy failed')
        }
        return
      }
      next()
    })
  }

  return {
    name: 'eis-live-api',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), liveApi()],
})
