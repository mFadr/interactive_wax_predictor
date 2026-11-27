import { useEffect, useMemo, useState } from 'react'
import { getNetwork, getNetworks, getWaxes, runInference } from './api.js'
import ConditionSelect from './components/ConditionSelect.jsx'
import Info from './components/Info.jsx'
import ProbBar from './components/ProbBar.jsx'
import { pct } from './format.js'
import WaxResult from './components/WaxResult.jsx'
import WaxScale from './components/WaxScale.jsx'

export default function App() {
  const [networks, setNetworks] = useState([])
  const [netId, setNetId] = useState(null)
  const [network, setNetwork] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [evidence, setEvidence] = useState({})
  const [result, setResult] = useState(null)
  const [selectedWax, setSelectedWax] = useState(null)
  const [showHelp, setShowHelp] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([getNetworks(), getWaxes()])
      .then(([nets, waxes]) => {
        setNetworks(nets)
        setCatalog(waxes)
        setNetId((nets.find((n) => n.id === 'predikce_vosku') ?? nets[0])?.id ?? null)
      })
      .catch((e) => setError(`Nepodařilo se spojit s backendem: ${e.message}`))
  }, [])

  useEffect(() => {
    if (!netId) return
    getNetwork(netId).then(setNetwork).catch((e) => setError(e.message))
  }, [netId])

  useEffect(() => {
    if (!network) return
    let cancelled = false
    runInference(network.id, evidence)
      .then((r) => !cancelled && (setResult(r), setError(null)))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [network, evidence])

  const waxNode = network?.nodes.find((n) => n.id === catalog?.waxNode)
  const formNode = network?.nodes.find((n) => n.id === catalog?.formNode)
  const inputs = useMemo(
    () => (network ? network.nodes.filter((n) => !n.isLeaf && n !== waxNode && n !== formNode) : []),
    [network, waxNode, formNode],
  )
  const outputs = network ? network.nodes.filter((n) => n.isLeaf && n !== waxNode && n !== formNode) : []

  const setCondition = (id, value) =>
    setEvidence((ev) => {
      const next = { ...ev }
      if (value) next[id] = value
      else delete next[id]
      return next
    })

  const setCount = Object.keys(evidence).length
  const marginals = result?.consistent ? result.marginals : null

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>
            Predikce<span>_</span>vosku
          </h1>
          <p className="tagline">výběr skluzného vosku Swix Top Speed pomocí Bayesovské sítě (Hugin)</p>
        </div>
        <div className="top-actions">
          {networks.length > 1 && (
            <label className="net-select">
              síť:
              <select value={netId ?? ''} onChange={(e) => {
                  setEvidence({})
                  setSelectedWax(null)
                  setNetId(e.target.value)
                }}
              >
                {networks.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.file}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" className={`btn${showHelp ? ' is-active' : ''}`} onClick={() => setShowHelp((h) => !h)}>
            [?] nápověda: {showHelp ? 'zap' : 'vyp'}
          </button>
        </div>
      </header>

      {showHelp && (
        <section className="intro">
          <p>
            <strong>Jak to funguje:</strong> vlevo zvol podmínky, které znáš. Každá volba se do sítě zadá jako
            evidence (jako kliknutí na stav uzlu v Huginu) a síť přepočítá pravděpodobnosti všech ostatních uzlů.
            Podmínky, které nezadáš, síť odhadne z ostatních – například z počasí odhadne vlhkost a typ sněhu.
          </p>
          <p>Každý prvek má vlastní vysvětlivku pod tlačítkem [?].</p>
        </section>
      )}

      {error && <p className="error">! {error}</p>}

      <main className="grid">
        <section className="panel conditions">
          <div className="panel-head">
            <h2>Podmínky</h2>
            <Info title="Filtry podmínek" forceOpen={showHelp}>
              <p>Každý filtr odpovídá jednomu vstupnímu uzlu Hugin sítě ({network?.file}).</p>
              <p>„Neznámé“ znamená, že evidence není zadána a síť použije svůj odhad (uvedený pod filtrem).</p>
            </Info>
          </div>

          {inputs.map((node, i) => (
            <ConditionSelect
              key={node.id}
              index={i}
              node={node}
              value={evidence[node.id]}
              marginal={result?.marginals?.[node.id]}
              onChange={setCondition}
              showHelp={showHelp}
            />
          ))}

          <div className="conditions-foot">
            <span>
              zadáno {setCount}/{inputs.length}
            </span>
            <button type="button" className="btn" onClick={() => setEvidence({})} disabled={!setCount}>
              reset
            </button>
          </div>
          {result?.consistent && setCount > 0 && (
            <p className="evidence-prob" title="Pravděpodobnost zadané kombinace podmínek – v Huginu P(e)">
              P(evidence) = {pct(result.evidenceProbability)}
            </p>
          )}
        </section>

        {result && !result.consistent && (
          <section className="panel result">
            <h2>Nekonzistentní podmínky</h2>
            <p>Zvolená kombinace má v síti nulovou pravděpodobnost. Změň nebo zruš některou z podmínek.</p>
          </section>
        )}

        {marginals && waxNode && catalog && (
          <WaxResult
            waxNode={waxNode}
            formNode={formNode}
            marginals={marginals}
            catalog={catalog}
            selectedWax={selectedWax}
            onSelectWax={setSelectedWax}
            showHelp={showHelp}
          />
        )}

        {marginals && !waxNode && (
          <section className="panel result">
            <div className="panel-head">
              <h2>Výstupy sítě</h2>
              <Info forceOpen={showHelp}>
                <p>Tato síť neobsahuje uzel vosku – zobrazují se pravděpodobnosti jejích výstupních uzlů (jako monitory v Huginu).</p>
              </Info>
            </div>
            {outputs.map((n) => (
              <div key={n.id} className="monitor">
                <h3 className="sub">{n.label}</h3>
                {n.states.map((s, i) => (
                  <ProbBar key={s} label={s} value={marginals[n.id][i]} />
                ))}
              </div>
            ))}
          </section>
        )}
      </main>

      {catalog && waxNode && (
        <WaxScale
          catalog={catalog}
          probs={marginals?.[waxNode.id]}
          waxStates={waxNode.states}
          selectedWax={selectedWax}
          onSelectWax={setSelectedWax}
          showHelp={showHelp}
        />
      )}

      <footer className="foot">
        <span>síť: {network?.file ?? '—'}</span>
        <span>
          info o voscích:{' '}
          <a href={catalog?.source} target="_blank" rel="noreferrer">
            swixsport.com
          </a>
        </span>
      </footer>
    </div>
  )
}
