import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseHugin } from '../src/huginParser.js'
import { infer } from '../src/inference.js'

const here = dirname(fileURLToPath(import.meta.url))
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} != ${b}`)

test('parsuje původní Hugin export pocasi_aktivita.txt', () => {
  const net = parseHugin(readFileSync(join(here, '..', '..', '..', 'pocasi_aktivita.txt'), 'utf8'))
  assert.equal(net.name, 'pocasi_aktivita')
  const c1 = net.nodes.find((n) => n.id === 'C1')
  assert.equal(c1.label, 'Počasí dnes')
  assert.deepEqual(c1.states, ['deštivo', 'slunečno'])

  // P(Aktivita dnes = XC skiing) = 0.5*0.7 + 0.5*0.85
  const r = infer(net)
  close(r.marginals.C4[0], 0.775)
  // evidence: slunečno -> 0.85
  close(infer(net, { C1: 'slunečno' }).marginals.C4[0], 0.85)
})

test('vosková síť: velmi studeno -> TS5, teplo -> TS10', () => {
  const net = parseHugin(readFileSync(join(here, '..', 'data', 'predikce_vosku.net'), 'utf8'))
  const vosk = net.nodes.find((n) => n.id === 'Vosk')
  const best = (ev) => {
    const m = infer(net, ev).marginals.Vosk
    return vosk.states[m.indexOf(Math.max(...m))]
  }
  assert.equal(best({ Teplota: '-18 až -12 °C' }), '5')
  assert.equal(best({ Teplota: '-8 až -4 °C', Vlhkost: 'střední (50–80 %)', Snih: 'jemný' }), '7')
  assert.equal(best({ Teplota: '+4 až +10 °C' }), '10')
  const m = infer(net).marginals.Vosk
  close(m.reduce((a, b) => a + b, 0), 1)
})
