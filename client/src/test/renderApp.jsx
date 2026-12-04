import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.jsx'
import { AuthProvider } from '../lib/auth.jsx'

// Renders the whole app at a path, with the router and auth provider the real entry point uses.
export function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

// fetch backed by the real Express app (supertest), keeping cookies like a browser would.
export function fetchViaApp(agent) {
  return async (url, opts = {}) => {
    const path = String(url)
    const method = (opts.method || 'GET').toUpperCase()
    let req = method === 'POST' ? agent.post(path) : method === 'DELETE' ? agent.delete(path) : agent.get(path)
    if (method === 'POST') req = req.set('Content-Type', 'application/json').send(opts.body || '{}')
    const res = await req
    return { ok: res.status < 400, status: res.status, json: async () => res.body }
  }
}
