// Přesná inference v Bayesovské síti – výčet sdružené pravděpodobnosti.
// Výsledek odpovídá tomu, co Hugin zobrazí v monitorech po zadání evidence a propagaci.
// Pro malé sítě (desítky tisíc kombinací) je to rychlé a bez aproximace.

const MAX_COMBINATIONS = 5_000_000

export function infer(network, evidence = {}) {
  const nodes = network.nodes // topologicky seřazené
  const index = Object.fromEntries(nodes.map((n, i) => [n.id, i]))
  const fixed = nodes.map((n) => {
    const s = evidence[n.id]
    if (s === undefined || s === null || s === '') return -1
    const k = n.states.indexOf(s)
    if (k < 0) throw new Error(`Uzel '${n.label}' nemá stav '${s}'`)
    return k
  })

  const combos = nodes.reduce((acc, n, i) => acc * (fixed[i] >= 0 ? 1 : n.states.length), 1)
  if (combos > MAX_COMBINATIONS) throw new Error('Síť je pro výčtovou inferenci příliš velká')

  const parentIdx = nodes.map((n) => n.parents.map((p) => index[p]))
  const parentStride = nodes.map((n) => {
    // řádek CPT: první rodič se mění nejpomaleji (stejné pořadí jako v Huginu)
    const strides = []
    let s = 1
    for (let j = n.parents.length - 1; j >= 0; j--) {
      strides[j] = s
      s *= nodes[index[n.parents[j]]].states.length
    }
    return strides
  })

  const marginals = nodes.map((n) => new Array(n.states.length).fill(0))
  const assignment = new Array(nodes.length).fill(0)
  let total = 0

  const walk = (i, p) => {
    if (p === 0) return
    if (i === nodes.length) {
      total += p
      for (let j = 0; j < nodes.length; j++) marginals[j][assignment[j]] += p
      return
    }
    const n = nodes[i]
    let row = 0
    for (let j = 0; j < parentIdx[i].length; j++) row += assignment[parentIdx[i][j]] * parentStride[i][j]
    const probs = n.cpt[row]
    if (fixed[i] >= 0) {
      assignment[i] = fixed[i]
      walk(i + 1, p * probs[fixed[i]])
    } else {
      for (let k = 0; k < probs.length; k++) {
        assignment[i] = k
        walk(i + 1, p * probs[k])
      }
    }
  }
  walk(0, 1)

  if (total === 0) {
    return { consistent: false, evidenceProbability: 0, marginals: {} }
  }
  return {
    consistent: true,
    evidenceProbability: total,
    marginals: Object.fromEntries(nodes.map((n, i) => [n.id, marginals[i].map((x) => x / total)])),
  }
}
