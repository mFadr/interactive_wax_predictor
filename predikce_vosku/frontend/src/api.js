async function request(url, options) {
  const res = await fetch(url, options)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? `Chyba serveru (${res.status})`)
  return body
}

export const getNetworks = () => request('/api/networks')
export const getNetwork = (id) => request(`/api/networks/${encodeURIComponent(id)}`)
export const getWaxes = () => request('/api/waxes')
export const runInference = (id, evidence) =>
  request(`/api/networks/${encodeURIComponent(id)}/infer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ evidence }),
  })
