import { pct } from '../format.js'

// Vodorovný pruh pravděpodobnosti – obdoba monitoru v Huginu
export default function ProbBar({ label, value, active = false, color, onClick, title }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`prob${active ? ' is-active' : ''}${onClick ? ' is-clickable' : ''}`}
      onClick={onClick}
      title={title}
    >
      <span className="prob-label">
        {color && <i className="swatch" style={{ background: color }} />}
        {label}
      </span>
      <span className="prob-track">
        <span className="prob-fill" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
      </span>
      <span className="prob-value">{pct(value)}</span>
    </Tag>
  )
}
