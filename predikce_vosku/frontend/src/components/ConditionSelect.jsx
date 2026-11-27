import Info from './Info.jsx'
import { pct } from '../format.js'

// Jeden filtr podmínek = jeden vstupní uzel Hugin sítě (select -> evidence)
export default function ConditionSelect({ node, value, marginal, onChange, showHelp, index }) {
  const selectedIdx = node.states.indexOf(value)
  const selectedDesc = selectedIdx >= 0 ? node.stateDescriptions[selectedIdx] : ''
  // Když uživatel stav nezadá, ukážeme nejpravděpodobnější odhad sítě
  const guessIdx = marginal ? marginal.indexOf(Math.max(...marginal)) : -1

  return (
    <div className={`condition${value ? ' is-set' : ''}`}>
      <div className="condition-head">
        <label htmlFor={`sel-${node.id}`}>
          <span className="condition-num">{String(index + 1).padStart(2, '0')}</span>
          {node.label}
        </label>
        <Info title={node.label} forceOpen={showHelp}>
          <p>{node.description || 'Uzel Hugin sítě bez popisu.'}</p>
          {node.stateDescriptions.some(Boolean) && (
            <dl className="state-list">
              {node.states.map((s, i) => (
                <div key={s}>
                  <dt>{s}</dt>
                  <dd>{node.stateDescriptions[i] || '—'}</dd>
                </div>
              ))}
            </dl>
          )}
        </Info>
      </div>

      <div className="select-wrap">
        <select id={`sel-${node.id}`} value={value ?? ''} onChange={(e) => onChange(node.id, e.target.value)}>
          <option value="">— neznámé (odhadne síť) —</option>
          {node.states.map((s, i) => (
            <option key={s} value={s} title={node.stateDescriptions[i]}>
              {s}
            </option>
          ))}
        </select>
        {value && (
          <button type="button" className="clear-btn" onClick={() => onChange(node.id, '')} title="Zrušit volbu">
            ×
          </button>
        )}
      </div>

      <p className="condition-note">
        {value ? (
          selectedDesc || 'Zadáno jako evidence.'
        ) : guessIdx >= 0 ? (
          <>
            <em>odhad sítě:</em> {node.states[guessIdx]} ({pct(marginal[guessIdx])})
          </>
        ) : null}
      </p>
    </div>
  )
}
