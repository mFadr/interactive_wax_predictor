// Vygeneruje data/predikce_vosku.net – Bayesovskou síť pro výběr skluzného vosku Swix TS.
// Výstup je ve formátu Hugin .net, lze ho otevřít v Huginu, upravit a uložit zpět.
// Spuštění: npm run generate-net

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'predikce_vosku.net')

// --- definice uzlů --------------------------------------------------------------

const POCASI = {
  id: 'Pocasi',
  label: 'Počasí',
  position: [120, 60],
  desc: 'Aktuální počasí na trati. Ovlivňuje pravděpodobnou teplotu, vlhkost i typ sněhu – pokud je neznáš, síť je odhadne z počasí.',
  states: ['slunečno', 'zataženo', 'sněžení', 'mlha/mrholení'],
  stateDesc: [
    'Jasno, sluneční svit. Přes den může sníh na slunci rychle měknout.',
    'Bez slunce, stabilnější teploty během dne.',
    'Padá nový sníh – ostré krystaly, které jsou pro skluz agresivní.',
    'Vysoká vlhkost, teplota kolem nuly nebo nad nulou, sníh vlhne.',
  ],
  prior: [0.3, 0.35, 0.25, 0.1], // apriorní četnost počasí v běžecké sezóně
}

const TEPLOTA = {
  id: 'Teplota',
  label: 'Teplota sněhu',
  position: [120, 220],
  desc: 'Teplota sněhu (nebo vzduchu, pokud teplotu sněhu neznáš). Je to hlavní kritérium výběru vosku – každý vosk TS má své teplotní rozmezí.',
  states: ['-18 až -12 °C', '-12 až -8 °C', '-8 až -4 °C', '-4 až 0 °C', '0 až +4 °C', '+4 až +10 °C'],
  stateDesc: [
    'Velmi chladno, tvrdý suchý sníh.',
    'Chladno, suchý sníh.',
    'Mírný mráz – nejčastější podmínky běžecké sezóny.',
    'Teplota těsně pod nulou, sníh začíná vlhnout.',
    'Kolem nuly a mírně nad, vlhký sníh.',
    'Teplo, mokrý nebo firnový sníh.',
  ],
  parents: ['Pocasi'],
  // P(Teplota | Pocasi)
  cpt: {
    'slunečno': [0.10, 0.18, 0.27, 0.22, 0.15, 0.08],
    'zataženo': [0.08, 0.15, 0.25, 0.25, 0.17, 0.10],
    'sněžení': [0.07, 0.18, 0.32, 0.30, 0.11, 0.02],
    'mlha/mrholení': [0.01, 0.03, 0.08, 0.25, 0.38, 0.25],
  },
}

const VLHKOST = {
  id: 'Vlhkost',
  label: 'Vlhkost vzduchu',
  position: [380, 60],
  desc: 'Relativní vlhkost vzduchu. Při vysoké vlhkosti volíme spíše teplejší vosk, při nízké (suchý vzduch) spíše studenější.',
  states: ['nízká (< 50 %)', 'střední (50–80 %)', 'vysoká (> 80 %)'],
  stateDesc: [
    'Suchý vzduch, typicky jasné mrazivé dny.',
    'Běžná vlhkost.',
    'Vlhký vzduch – mlha, sněžení, obleva.',
  ],
  parents: ['Pocasi'],
  cpt: {
    'slunečno': [0.50, 0.40, 0.10],
    'zataženo': [0.20, 0.55, 0.25],
    'sněžení': [0.05, 0.35, 0.60],
    'mlha/mrholení': [0.02, 0.18, 0.80],
  },
}

const SNIH = {
  id: 'Snih',
  label: 'Typ sněhu',
  position: [380, 220],
  desc: 'Stav sněhu na trati. Nový a jemný sníh má ostré krystaly (vhodný práškový TSP), přeměněný/starý sníh je zakulacený (vhodný tuhý TSB).',
  states: ['nový', 'jemný', 'přeměněný (starý)', 'umělý', 'mokrý / firn'],
  stateDesc: [
    'Čerstvě napadaný nebo padající sníh, ostré krystaly.',
    'Jemnozrnný suchý sníh, krystaly se již částečně zaoblily.',
    'Starý, přeměněný sníh – zrna jsou zakulacená a větší. Swix: ideální pro TSB.',
    'Technický sníh – tvrdý, abrazivní a často špinavý.',
    'Mokrý sníh nebo firn, ve stopě volná voda.',
  ],
  parents: ['Pocasi', 'Teplota'],
}

const WAXES = ['5', '6', '7', '8', '10']
// Teplotní rozmezí řady Swix TS (fluor-free): TS5 -10..-18, TS6 -6..-12, TS7 -2..-8, TS8 -4..+4, TS10 0..+10

const VOSK = {
  id: 'Vosk',
  label: 'Vosk (řada TS)',
  position: [250, 380],
  desc: 'Doporučený skluzný vosk Swix Top Speed. Stav je základní číslo vosku (5 = TS5, 6 = TS6 …).',
  states: WAXES,
  stateDesc: [
    'TS5: -10 až -18 °C, velmi studený a tvrdý sníh.',
    'TS6: -6 až -12 °C, studený suchý sníh.',
    'TS7: -2 až -8 °C, univerzální mrazivé podmínky.',
    'TS8: -4 až +4 °C, kolem nuly, vlhnoucí sníh.',
    'TS10: 0 až +10 °C, mokrý sníh a firn.',
  ],
  parents: ['Teplota', 'Vlhkost', 'Snih'],
}

const FORMA = {
  id: 'Forma',
  label: 'Forma vosku',
  position: [500, 380],
  desc: 'Doporučená forma vosku řady TS – prášek (TSP), tuhý vosk (TSB) nebo tekutý (TSL).',
  states: ['TSP prášek', 'TSB tuhý', 'TSL tekutý'],
  stateDesc: [
    'Top Speed Powder – nejlepší na nový a jemný sníh.',
    'Top Speed Black (tuhý) – nejlepší na přeměněný (starý) sníh.',
    'Top Speed Liquid – rychlá aplikace, nanáší se a leští pomocí Roto Fleece.',
  ],
  parents: ['Snih'],
  cpt: {
    'nový': [0.70, 0.10, 0.20],
    'jemný': [0.60, 0.20, 0.20],
    'přeměněný (starý)': [0.12, 0.68, 0.20],
    'umělý': [0.25, 0.55, 0.20],
    'mokrý / firn': [0.15, 0.55, 0.30],
  },
}

// --- výpočet podmíněných tabulek -------------------------------------------------

// P(Snih | Pocasi, Teplota)
const snowBase = {
  'slunečno': [0.05, 0.25, 0.45, 0.20, 0.05],
  'zataženo': [0.10, 0.30, 0.35, 0.20, 0.05],
  'sněžení': [0.70, 0.15, 0.05, 0.08, 0.02],
  'mlha/mrholení': [0.08, 0.10, 0.35, 0.17, 0.30],
}
function snowRow(pocasi, tIdx) {
  const row = [...snowBase[pocasi]]
  // čím tepleji, tím víc mokrého sněhu a méně jemného
  const warm = [0, 0, 0.05, 0.25, 1.2, 3][tIdx]
  row[4] += warm
  row[1] *= tIdx >= 4 ? 0.3 : 1
  row[0] *= tIdx === 5 ? 0.3 : 1
  return normalize(row)
}

// P(Vosk | Teplota, Vlhkost, Snih) – Gaussovské "skóre" kolem ideální pozice v řadě TS
const tempCenter = [0, 0.8, 1.9, 2.7, 3.5, 4]
const humidityShift = [-0.3, 0, 0.3]
const snowShift = [-0.3, -0.15, 0.2, -0.4, 0.5]
function waxRow(t, h, s) {
  const p = Math.min(4, Math.max(0, tempCenter[t] + humidityShift[h] + snowShift[s]))
  return normalize(WAXES.map((_, i) => Math.exp(-((i - p) ** 2) / (2 * 0.45 ** 2)) + 0.005))
}

function normalize(row) {
  const sum = row.reduce((a, b) => a + b, 0)
  const r = row.map((x) => Math.round((x / sum) * 1000) / 1000)
  const diff = Math.round((1 - r.reduce((a, b) => a + b, 0)) * 1000) / 1000
  r[r.indexOf(Math.max(...r))] = Math.round((r[r.indexOf(Math.max(...r))] + diff) * 1000) / 1000
  return r
}

// --- zápis ve formátu Hugin ------------------------------------------------------

// Hugin ukládá ne-ASCII znaky jako osmičkové UTF-8 bajty
const esc = (s) =>
  '"' +
  [...Buffer.from(s, 'utf8')]
    .map((b) => (b > 127 ? '\\' + b.toString(8) : b === 34 ? '\\"' : b === 10 ? '\\n' : String.fromCharCode(b)))
    .join('') +
  '"'

const fmt = (row) => '( ' + row.map((x) => String(x)).join(' ') + ' )'

function nodeBlock(n) {
  const lines = [
    `    node ${n.id}`,
    '    {',
    `\tlabel = ${esc(n.label)};`,
    `\tposition = (${n.position.join(' ')});`,
    `\tstates = (${n.states.map(esc).join(' ')});`,
    `\tHR_Desc = ${esc(n.desc)};`,
    ...n.stateDesc.map((d, i) => `\tHR_State_${i} = ${esc(d)};`),
    `\tHR_NodeSize = "(140, 60)";`,
    `\tHR_Group = "0";`,
    '    }',
  ]
  return lines.join('\n')
}

// rows: pole [komentář, řádek] v pořadí Hugin (první rodič nejpomaleji)
function potentialBlock(n, rows) {
  const head = n.parents?.length ? `    potential (${n.id} | ${n.parents.join(' ')})` : `    potential (${n.id})`
  const body = rows.length === 1 && !n.parents?.length
    ? `\tdata = ${fmt(rows[0][1])};`
    : '\tdata = (' + rows.map(([c, r], i) => `${i ? '\t\t' : ''}${fmt(r)}${i === rows.length - 1 ? ');' : ''}\t%  ${c}`).join('\n')
  return [head, '    {', body, '    }'].join('\n')
}

const rows = {
  Pocasi: [['', normalize(POCASI.prior)]],
  Teplota: POCASI.states.map((p) => [`Pocasi=${p}`, TEPLOTA.cpt[p]]),
  Vlhkost: POCASI.states.map((p) => [`Pocasi=${p}`, VLHKOST.cpt[p]]),
  Snih: POCASI.states.flatMap((p) => TEPLOTA.states.map((t, ti) => [`Pocasi=${p}  Teplota=${t}`, snowRow(p, ti)])),
  Vosk: TEPLOTA.states.flatMap((t, ti) =>
    VLHKOST.states.flatMap((h, hi) =>
      SNIH.states.map((s, si) => [`Teplota=${t}  Vlhkost=${h}  Snih=${s}`, waxRow(ti, hi, si)]),
    ),
  ),
  Forma: SNIH.states.map((s) => [`Snih=${s}`, FORMA.cpt[s]]),
}

const nodes = [POCASI, TEPLOTA, VLHKOST, SNIH, VOSK, FORMA]
const text = `class predikce_vosku
{
    inputs = ();
    outputs = ();
    node_size = (80 40);
    label = ${esc('Predikce vosku – Swix Top Speed')};
    HR_Desc = ${esc('Výběr fluor-free skluzného vosku Swix TS podle počasí, teploty, vlhkosti a typu sněhu.')};
    HR_Propagate_AutoNormal = "1";
    HR_Propagate_AutoSum = "1";
    HR_Propagate_Auto = "1";

${nodes.map(nodeBlock).join('\n\n')}

${nodes.map((n) => potentialBlock(n, rows[n.id])).join('\n\n')}
} % class predikce_vosku
`

writeFileSync(OUT, text, 'utf8')
console.log(`Zapsáno: ${OUT}`)
