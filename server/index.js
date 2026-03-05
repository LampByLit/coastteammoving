/**
 * Minimal API server. Keeps Geoapify and Apify keys server-side; frontend calls /api/* only.
 * Dev: run with "npm run server" (Vite proxies /api to this). Prod: "npm run build && npm run start".
 */
import 'dotenv/config'
import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const GEOAPIFY_KEY = process.env.GEOAPIFY_API_KEY || ''
const APIFY_TOKEN = process.env.APIFY_TOKEN || ''
const GEOAPIFY_BASE = 'https://api.geoapify.com/v1'
const APIFY_ACTOR = 'johnvc~fuelprices'

const app = express()
app.use(express.json())

const port = process.env.PORT || 3001

// --- Geoapify proxy ---
app.get('/api/geocode/autocomplete', async (req, res) => {
  if (!GEOAPIFY_KEY) return res.status(503).json({ error: 'Geoapify API key not configured' })
  const text = req.query.text
  if (!text || text.trim().length < 3) return res.json({ features: [] })
  try {
    const url = `${GEOAPIFY_BASE}/geocode/autocomplete?text=${encodeURIComponent(text.trim())}&format=json&limit=5&apiKey=${GEOAPIFY_KEY}`
    const r = await fetch(url)
    const data = await r.json()
    res.json(data)
  } catch (e) {
    res.status(502).json({ error: e.message || 'Geocoding failed' })
  }
})

app.get('/api/geocode/search', async (req, res) => {
  if (!GEOAPIFY_KEY) return res.status(503).json({ error: 'Geoapify API key not configured' })
  const text = req.query.text
  if (!text || !String(text).trim()) return res.status(400).json({ error: 'Missing text' })
  try {
    const url = `${GEOAPIFY_BASE}/geocode/search?text=${encodeURIComponent(String(text).trim())}&format=json&limit=1&apiKey=${GEOAPIFY_KEY}`
    const r = await fetch(url)
    const data = await r.json()
    res.json(data)
  } catch (e) {
    res.status(502).json({ error: e.message || 'Geocoding failed' })
  }
})

app.get('/api/geocode/reverse', async (req, res) => {
  if (!GEOAPIFY_KEY) return res.status(503).json({ error: 'Geoapify API key not configured' })
  const lat = req.query.lat
  const lon = req.query.lon
  if (lat == null || lon == null) return res.status(400).json({ error: 'Missing lat or lon' })
  try {
    const url = `${GEOAPIFY_BASE}/geocode/reverse?lat=${Number(lat)}&lon=${Number(lon)}&format=json&limit=1&apiKey=${GEOAPIFY_KEY}`
    const r = await fetch(url)
    const data = await r.json()
    res.json(data)
  } catch (e) {
    res.status(502).json({ error: e.message || 'Reverse geocoding failed' })
  }
})

app.get('/api/routing', async (req, res) => {
  if (!GEOAPIFY_KEY) return res.status(503).json({ error: 'Geoapify API key not configured' })
  const waypoints = req.query.waypoints
  if (!waypoints) return res.status(400).json({ error: 'Missing waypoints' })
  try {
    const url = `${GEOAPIFY_BASE}/routing?waypoints=${encodeURIComponent(waypoints)}&mode=drive&units=metric&apiKey=${GEOAPIFY_KEY}`
    const r = await fetch(url)
    const data = await r.json()
    res.json(data)
  } catch (e) {
    res.status(502).json({ error: e.message || 'Routing failed' })
  }
})

app.get('/api/staticmap', async (req, res) => {
  if (!GEOAPIFY_KEY) return res.status(503).send('Map not configured')
  const { area, style, width, height } = req.query
  if (!area) return res.status(400).send('Missing area')
  try {
    const params = new URLSearchParams({
      style: style || 'toner-grey',
      width: width || '360',
      height: height || '420',
      area,
      apiKey: GEOAPIFY_KEY,
    })
    const url = `https://maps.geoapify.com/v1/staticmap?${params.toString()}`
    const r = await fetch(url)
    if (!r.ok) return res.status(r.status).send('Map failed')
    const buf = await r.arrayBuffer()
    res.set('Content-Type', r.headers.get('content-type') || 'image/png')
    res.send(Buffer.from(buf))
  } catch (e) {
    res.status(502).send(e.message || 'Map failed')
  }
})

// --- Apify fuel proxy ---
app.post('/api/fuel', async (req, res) => {
  if (!APIFY_TOKEN) return res.status(503).json({ error: 'Apify token not configured' })
  const { search, fuel } = req.body || {}
  if (!search || String(search).trim() === '') return res.json([])
  try {
    const url = `https://api.apify.com/v2/acts/${APIFY_ACTOR}/run-sync-get-dataset-items?token=${encodeURIComponent(APIFY_TOKEN)}`
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        search: String(search).trim(),
        fuel: Number(fuel) || 1,
        lang: 'en',
        maxAge: 0,
      }),
    })
    const data = await r.json()
    if (!r.ok) {
      const err = data?.error?.message || r.statusText
      return res.status(r.status).json({ error: err })
    }
    res.json(Array.isArray(data) ? data : [])
  } catch (e) {
    res.status(502).json({ error: e.message || 'Fuel request failed' })
  }
})

// --- Production: serve static build ---
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')))
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'))
    }
  })
}

app.listen(port, () => {
  console.log(`API server on http://localhost:${port}`)
})
