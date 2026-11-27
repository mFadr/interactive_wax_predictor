import Info from './Info.jsx'
import ProbBar from './ProbBar.jsx'
import { pct } from '../format.js'

const fmtRange = ([a, b]) => `${a > 0 ? '+' : ''}${a} až ${b > 0 ? '+' : ''}${b} °C`

const argmax = (arr) => arr.indexOf(Math.max(...arr))

export function WaxDetail({ wax, probability }) {
  if (!wax) return null
  return (
    <article className="wax-detail">
      <header>
        <i className="swatch swatch-lg" style={{ background: wax.color }} />
        <h3>
          {wax.code} <span>{wax.name}</span>
        </h3>
      </header>
      <dl className="kv">
        <dt>rozsah</dt>
        <dd>{fmtRange(wax.range)}</dd>
        {probability !== undefined && (
          <>
            <dt>pravděp.</dt>
            <dd>{pct(probability)}</dd>
          </>
        )}
        <dt>trénink</dt>
        <dd>
          {wax.trainingAlt} <small>(levnější řada PS, barva: {wax.colorName})</small>
        </dd>
      </dl>
      <p>{wax.description}</p>
      <p className="tip">
        <em>tip:</em> {wax.tips}
      </p>
    </article>
  )
}

export default function WaxResult({ waxNode, formNode, marginals, catalog, selectedWax, onSelectWax, showHelp }) {
  const waxProbs = marginals[waxNode.id]
  const bestIdx = argmax(waxProbs)
  const bestKey = waxNode.states[bestIdx]
  const best = catalog.waxes[bestKey]
  const formProbs = formNode ? marginals[formNode.id] : null
  const bestForm = formNode ? formNode.states[argmax(formProbs)] : null
  const bestFormInfo = bestForm ? catalog.forms[bestForm] : null
  const shownKey = selectedWax ?? bestKey

  return (
    <section className="panel result">
      <div className="panel-head">
        <h2>Doporučení</h2>
        <Info title="Jak číst výsledek" forceOpen={showHelp}>
          <p>
            Výsledek je výstup Bayesovské sítě – stejný jako monitor uzlu „{waxNode.label}“ v Huginu po zadání evidence.
            Procenta říkají, s jakou pravděpodobností je daný vosk pro zvolené podmínky nejvhodnější.
          </p>
          <p>Hugin pracuje jen se základním číslem vosku (5, 6, 7 …), aplikace ho převádí na řadu Swix TS (TS5, TS6, TS7 …).</p>
          <p>Kliknutím na řádek vosku zobrazíš jeho detail.</p>
        </Info>
      </div>

      <div className="best">
        <div className="best-code" style={{ '--wax': best?.color }}>
          <span className="best-kicker">vosk</span>
          {best?.code ?? `#${bestKey}`}
          {bestFormInfo && <span className="best-form">{bestFormInfo.code}</span>}
        </div>
        <div className="best-meta">
          <p className="best-prob">{pct(waxProbs[bestIdx])}</p>
          <p>{best ? fmtRange(best.range) : ''}</p>
          {bestFormInfo && (
            <p>
              forma: <strong>{bestFormInfo.name}</strong>
            </p>
          )}
          <p className="hugin-note">hugin stav: „{bestKey}“</p>
        </div>
      </div>

      <h3 className="sub">
        Pravděpodobnost vosků
        <Info forceOpen={showHelp}>
          <p>Rozložení pravděpodobnosti přes všechny vosky řady TS. Zvýrazněný řádek je zobrazen v detailu níže.</p>
        </Info>
      </h3>
      <div className="probs">
        {waxNode.states.map((s, i) => {
          const w = catalog.waxes[s]
          return (
            <ProbBar
              key={s}
              label={w?.code ?? s}
              color={w?.color}
              value={waxProbs[i]}
              active={s === shownKey}
              onClick={() => onSelectWax(s === selectedWax ? null : s)}
              title={waxNode.stateDescriptions[i]}
            />
          )
        })}
      </div>

      {formNode && (
        <>
          <h3 className="sub">
            Forma vosku
            <Info forceOpen={showHelp}>
              {formNode.states.map((s) => (
                <p key={s}>
                  <strong>{catalog.forms[s]?.code ?? s}</strong> – {catalog.forms[s]?.description}
                </p>
              ))}
            </Info>
          </h3>
          <div className="probs">
            {formNode.states.map((s, i) => (
              <ProbBar key={s} label={catalog.forms[s]?.code ?? s} value={formProbs[i]} active={s === bestForm} title={catalog.forms[s]?.description} />
            ))}
          </div>
          {bestFormInfo && (
            <p className="tip">
              <em>{bestFormInfo.code}:</em> {bestFormInfo.tips}
            </p>
          )}
        </>
      )}

      <WaxDetail wax={catalog.waxes[shownKey]} probability={waxProbs[waxNode.states.indexOf(shownKey)]} />
    </section>
  )
}
