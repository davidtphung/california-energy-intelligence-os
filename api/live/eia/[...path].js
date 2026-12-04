import { handleEiaRequest } from '../../eia/handler.mjs'

export default async function handler(req, res) {
  const out = await handleEiaRequest(req.url || '/api/live/eia', process.env)
  res.statusCode = out.status
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v)
  res.end(JSON.stringify(out.body))
}
