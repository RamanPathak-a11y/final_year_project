// Small fetch wrapper for the same-origin API. Cookies (the session) go along automatically.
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
    err.fields = (body && body.fields) || null
    throw err
  }
  return body
}

const post = (path, data) =>
  fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}), credentials: 'same-origin' })

export async function getMeta() {
  return asJson(await fetch(`${API}/api/meta`, { credentials: 'same-origin' }))
}

export async function analyze(input) {
  return asJson(await post('/api/analyze', input))
}

// ---------- accounts ----------
export async function getMe() {
  return asJson(await fetch(`${API}/api/auth/me`, { credentials: 'same-origin' }))
}
export async function register(data) {
  return asJson(await post('/api/auth/register', data))
}
export async function login(data) {
  return asJson(await post('/api/auth/login', data))
}
export async function logout() {
  return asJson(await post('/api/auth/logout'))
}

// ---------- saved scans ----------
export async function listScans() {
  return asJson(await fetch(`${API}/api/scans`, { credentials: 'same-origin' }))
}
export async function deleteScan(id) {
  return asJson(await fetch(`${API}/api/scans/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'same-origin' }))
}
