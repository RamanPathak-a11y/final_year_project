// Small fetch wrapper for the same-origin API.
const API = import.meta.env.VITE_API_URL || ''

async function asJson(res) {
  let body = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok || !body || body.ok === false) {
    const detail = body && Array.isArray(body.details) ? ` ${body.details.join(' ')}` : ''
    const err = new Error(((body && body.error) || `Request failed (${res.status}).`) + detail)
    err.status = res.status
    throw err
  }
  return body
}

export async function getMeta() {
  return asJson(await fetch(`${API}/api/meta`))
}

export async function analyze(input) {
  return asJson(
    await fetch(`${API}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}
