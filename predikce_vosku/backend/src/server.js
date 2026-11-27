import express from 'express'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, basename, extname } from 'node:path'
import { parseHugin } from './huginParser.js'
import { infer } from './inference.js'

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
const DIST_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'dist')
const PORT = process.env.PORT ?? 3001

// Každý .net / .txt soubor v data/ s Hugin sítí je dostupný jako samostatná síť
function loadNetworks() {
  const nets = {}
  for (const file of readdirSync(DATA_DIR)) {
    if (!['.net', '.txt'].includes(extname(file))) continue
    const id = basename(file, extname(file))
    try {
      nets[id] = { file, ...parseHugin(readFileSync(join(DATA_DIR, file), 'utf8'), id) }
    } catch (e) {
      console.error(`Soubor ${file} nelze načíst: ${e.message}`)
    }
  }
  return nets
}

const networks = loadNetworks()
const waxes = JSON.parse(readFileSync(join(DATA_DIR, 'vosky.json'), 'utf8'))

const app = express()
app.use(express.json())

const publicNetwork = (id, n) => ({
  id,
  file: n.file,
  name: n.name,
  label: n.label,
  nodes: n.nodes.map(({ cpt, ...rest }) => rest),
})

app.get('/api/networks', (_req, res) => {
  res.json(Object.entries(networks).map(([id, n]) => ({ id, label: n.label, file: n.file })))
})

app.get('/api/networks/:id', (req, res) => {
  const n = networks[req.params.id]
  if (!n) return res.status(404).json({ error: 'Síť nenalezena' })
  res.json(publicNetwork(req.params.id, n))
})

// Zadání evidence (zvolené podmínky) -> pravděpodobnosti všech uzlů, stejně jako propagace v Huginu
app.post('/api/networks/:id/infer', (req, res) => {
  const n = networks[req.params.id]
  if (!n) return res.status(404).json({ error: 'Síť nenalezena' })
  try {
    res.json(infer(n, req.body?.evidence ?? {}))
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

app.get('/api/waxes', (_req, res) => res.json(waxes))

// Vývoj (npm run dev): frontend obsluhuje Vite, backend poskytuje jen API
const DEV = process.argv.includes('--dev')

// Produkce: backend servíruje i sestavený frontend (npm run build), takže /api funguje bez Vite proxy
const serveFrontend = !DEV && existsSync(DIST_DIR)
if (serveFrontend) {
  app.use(express.static(DIST_DIR))
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(DIST_DIR, 'index.html')))
}

app.listen(PORT, () => {
  if (serveFrontend) console.log(`Aplikace běží na http://localhost:${PORT}`)
  else console.log(`API běží na portu ${PORT}${DEV ? ' (aplikaci otevřete na adrese z Vite níže)' : ''}`)
  console.log(`Načtené sítě: ${Object.keys(networks).join(', ') || '(žádné)'}`)
})
