// Parser Hugin .net formátu (soubory exportované z Hugin Expert / Hugin Lite).
// Podporuje "class X { ... }" i starší "net { ... }" zápis, uzly (node/decision/utility)
// a tabulky potenciálů. Řetězce v Huginu obsahují UTF-8 bajty zapsané osmičkově (\303\255).

function tokenize(text) {
  const tokens = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '%') { // komentář do konce řádku
      while (i < text.length && text[i] !== '\n') i++
      continue
    }
    if ('{}()=;|'.includes(ch)) { tokens.push({ type: ch }); i++; continue }
    if (ch === '"') {
      const bytes = []
      i++
      while (i < text.length && text[i] !== '"') {
        if (text[i] === '\\') {
          const next = text[i + 1]
          if (/[0-7]/.test(next)) {
            const oct = text.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)[0]
            bytes.push(parseInt(oct, 8))
            i += 1 + oct.length
            continue
          }
          const map = { n: 10, t: 9, r: 13, '"': 34, '\\': 92 }
          bytes.push(map[next] ?? next.charCodeAt(0))
          i += 2
          continue
        }
        // znak zapsaný přímo (soubor čteme jako UTF-8) -> zpět na bajty
        const cp = text.codePointAt(i)
        const s = String.fromCodePoint(cp)
        bytes.push(...Buffer.from(s, 'utf8'))
        i += s.length
      }
      i++ // uzavírací uvozovka
      tokens.push({ type: 'string', value: Buffer.from(bytes).toString('utf8') })
      continue
    }
    const m = text.slice(i).match(/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/)
    if (m && !/[A-Za-z_]/.test(text[i + m[0].length] ?? '')) {
      tokens.push({ type: 'number', value: parseFloat(m[0]) })
      i += m[0].length
      continue
    }
    const id = text.slice(i).match(/^[A-Za-z_][A-Za-z0-9_.]*/)
    if (id) { tokens.push({ type: 'ident', value: id[0] }); i += id[0].length; continue }
    throw new Error(`Neočekávaný znak '${ch}' na pozici ${i}`)
  }
  return tokens
}

const NODE_KINDS = new Set(['node', 'decision', 'utility'])
const NODE_PREFIXES = new Set(['discrete', 'continuous'])

function parseTokens(tokens) {
  let pos = 0
  const peek = () => tokens[pos]
  const expect = (type) => {
    const t = tokens[pos++]
    if (!t || t.type !== type) throw new Error(`Očekáváno '${type}', nalezeno '${t?.type ?? 'EOF'}'`)
    return t
  }

  function parseValue() {
    const t = peek()
    if (t.type === '(') {
      pos++
      const list = []
      while (peek().type !== ')') list.push(parseValue())
      pos++
      return list
    }
    pos++
    if (t.type === 'string' || t.type === 'number' || t.type === 'ident') return t.value
    throw new Error(`Neplatná hodnota '${t.type}'`)
  }

  // Blok položek až po '}' (nebo konec souboru)
  function parseItems(target) {
    while (pos < tokens.length && peek().type !== '}') {
      const t = expect('ident')
      let kw = t.value
      if (NODE_PREFIXES.has(kw) && NODE_KINDS.has(peek()?.value)) kw = expect('ident').value
      if (NODE_KINDS.has(kw)) {
        const id = expect('ident').value
        expect('{')
        const attrs = {}
        parseItems(attrs)
        expect('}')
        target.__nodes.push({ id, kind: kw, attrs })
      } else if (kw === 'potential') {
        expect('(')
        const vars = []
        const parents = []
        let afterBar = false
        while (peek().type !== ')') {
          if (peek().type === '|') { pos++; afterBar = true; continue }
          ;(afterBar ? parents : vars).push(expect('ident').value)
        }
        expect(')')
        expect('{')
        const attrs = {}
        parseItems(attrs)
        expect('}')
        target.__potentials.push({ vars, parents, attrs })
      } else if ((kw === 'class' && peek().type === 'ident') || kw === 'net') {
        if (kw === 'class') target.__name = expect('ident').value
        expect('{')
        parseItems(target)
        expect('}')
      } else {
        expect('=')
        target[kw] = parseValue()
        expect(';')
      }
    }
    return target
  }

  const root = { __nodes: [], __potentials: [], __name: null }
  parseItems(root)
  return root
}

const flatten = (v) => (Array.isArray(v) ? v.flatMap(flatten) : [v])

export function parseHugin(text, fallbackName = 'sit') {
  const raw = parseTokens(tokenize(text))
  const nodes = raw.__nodes
    .filter((n) => n.kind === 'node' && Array.isArray(n.attrs.states))
    .map((n) => {
      const states = n.attrs.states.map(String)
      return {
        id: n.id,
        label: String(n.attrs.label ?? n.id).trim() || n.id,
        description: String(n.attrs.HR_Desc ?? n.attrs.HR_HTML_Desc ?? '').trim(),
        states,
        stateDescriptions: states.map((_, i) => String(n.attrs[`HR_State_${i}`] ?? '').trim()),
        position: n.attrs.position ?? [0, 0],
        parents: [],
        cpt: null,
      }
    })
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))

  for (const p of raw.__potentials) {
    if (p.vars.length !== 1) continue // potenciály více proměnných (clique) zde nepodporujeme
    const node = byId[p.vars[0]]
    if (!node) continue
    node.parents = p.parents
    const k = node.states.length
    const rows = p.parents.reduce((acc, id) => acc * byId[id].states.length, 1)
    let data = p.attrs.data !== undefined ? flatten(p.attrs.data).map(Number) : null
    if (!data || data.length !== rows * k) data = new Array(rows * k).fill(1) // Hugin default = uniformní
    // Hugin normalizuje řádky automaticky (např. "( 1 1 )")
    const cpt = []
    for (let r = 0; r < rows; r++) {
      const row = data.slice(r * k, (r + 1) * k)
      const sum = row.reduce((a, b) => a + b, 0)
      cpt.push(sum > 0 ? row.map((x) => x / sum) : row.map(() => 1 / k))
    }
    node.cpt = cpt
  }
  for (const n of nodes) {
    if (!n.cpt) n.cpt = [n.states.map(() => 1 / n.states.length)]
  }

  const children = new Set(nodes.flatMap((n) => n.parents))
  for (const n of nodes) n.isLeaf = !children.has(n.id)

  return { name: raw.__name ?? fallbackName, label: String(raw.label ?? raw.__name ?? fallbackName), nodes: sortTopologically(nodes) }
}

function sortTopologically(nodes) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const out = []
  const state = {}
  const visit = (n) => {
    if (state[n.id] === 2) return
    if (state[n.id] === 1) throw new Error(`Síť obsahuje cyklus u uzlu ${n.id}`)
    state[n.id] = 1
    n.parents.forEach((p) => visit(byId[p]))
    state[n.id] = 2
    out.push(n)
  }
  nodes.forEach(visit)
  return out
}
