import { useState } from 'react'

// Tlačítko [?] s rozbalovací vysvětlivkou. Globální nápověda (forceOpen) zobrazí všechny najednou.
export default function Info({ title, children, forceOpen = false }) {
  const [open, setOpen] = useState(false)
  const visible = open || forceOpen
  return (
    <>
      <button
        type="button"
        className={`info-btn${visible ? ' is-active' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={visible}
        title={visible ? 'Skrýt vysvětlivku' : 'Zobrazit vysvětlivku'}
      >
        ?
      </button>
      {visible && (
        <div className="info-box" role="note">
          {title && <strong className="info-title">{title}</strong>}
          {children}
        </div>
      )}
    </>
  )
}
