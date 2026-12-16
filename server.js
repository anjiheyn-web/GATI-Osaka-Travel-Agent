import express from 'express'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
if (process.loadEnvFile)
  try {
    process.loadEnvFile()
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
export const app = express()
app.disable('x-powered-by')
for (const [name, folder] of Object.entries({
  leaflet: 'leaflet/dist',
  icons: 'lucide/dist/umd',
  fonts: '@fontsource-variable/noto-sans-kr',
})) {
  app.use('/' + name, express.static('node_modules/' + folder))
}
import { askAI } from './ai.js'
app.use(express.static('public'))
app.get('/api/config', (_, res) =>
  res.json({ ai: Boolean(process.env.OPENAI_API_KEY) }),
)
app.post('/api/ask', express.json({ limit: '6mb' }), async (req, res) => {
  if (
    !req.is('application/json') ||
    (req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host)
  )
    return res.sendStatus(403)
  try {
    res.json({ answer: await askAI(req.body) })
  } catch {
    res.status(503).json({ error: 'AI 요청을 처리하지 못했어요.' })
  }
})
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000)
  app.listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('http://localhost:' + port),
  )
}
