import Info from './Info.jsx'

const MIN = -20
const MAX = 12
const pos = (t) => ((t - MIN) / (MAX - MIN)) * 100

// Interaktivní teplotní škála všech vosků řady TS (vysvětlivky k voskům)
export default function WaxScale({ catalog, probs, waxStates, selectedWax, onSelectWax, showHelp }) {
  const ticks = []
  for (let t = -18; t <= 10; t += 2) ticks.push(t)

  return (
    <section className="panel scale">
      <div className="panel-head">
        <h2>Vosky řady TS</h2>
        <Info title={catalog.series.name} forceOpen={showHelp}>
          <p>{catalog.series.description}</p>
          <p>
            Řada TS existuje ve třech formách: <strong>TSP</strong> (prášek), <strong>TSB</strong> (tuhý) a <strong>TSL</strong> (tekutý).
            Pro trénink a sycení skluznic Swix nabízí levnější řadu <strong>PS</strong> se stejnými teplotními rozsahy.
          </p>
          <p>
            Zdroj:{' '}
            <a href={catalog.source} target="_blank" rel="noreferrer">
              swixsport.com
            </a>
          </p>
        </Info>
      </div>

      <div className="scale-chart">
        <div className="scale-zero" style={{ left: `calc(58px + (100% - 58px) * ${pos(0) / 100})` }} title="0 °C" />
        {Object.entries(catalog.waxes).map(([key, w]) => {
          const i = waxStates.indexOf(key)
          const p = i >= 0 && probs ? probs[i] : 0
          return (
            <button
              key={key}
              type="button"
              className={`scale-row${selectedWax === key ? ' is-active' : ''}`}
              onClick={() => onSelectWax(selectedWax === key ? null : key)}
              title={`${w.code}: ${w.range[0]} až ${w.range[1]} °C – ${w.description}`}
            >
              <span className="scale-label">{w.code}</span>
              <span className="scale-lane">
                <span
                  className="scale-bar"
                  style={{
                    left: `${pos(w.range[0])}%`,
                    width: `${pos(w.range[1]) - pos(w.range[0])}%`,
                    '--wax': w.color,
                    '--p': 0.15 + p * 0.85,
                  }}
                >
                  {Math.round(p * 100)} %
                </span>
              </span>
            </button>
          )
        })}
        <div className="scale-axis">
          {ticks.map((t) => (
            <span key={t} style={{ left: `${pos(t)}%` }}>
              {t > 0 ? `+${t}` : t}
            </span>
          ))}
        </div>
        <p className="scale-unit">teplota sněhu [°C] · sytost pruhu = pravděpodobnost doporučení</p>
      </div>
    </section>
  )
}
