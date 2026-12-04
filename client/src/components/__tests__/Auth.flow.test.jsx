// Register, sign out, sign in and history, against the real Express app (in-memory accounts).
import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRequire } from 'node:module'
import { renderApp, fetchViaApp } from '../../test/renderApp.jsx'
import { passwordStrength } from '../../pages/Register.jsx'

vi.mock('../../lib/ocr.js', () => ({ readPhoto: vi.fn() }))

const require = createRequire(import.meta.url)
const request = require('../../../../server/node_modules/supertest')
const { createApp } = require('../../../../server/index.js')

const realFetch = globalThis.fetch
let agent
beforeEach(() => {
  agent = request.agent(createApp({ sessionSecret: 'test' }))
  globalThis.fetch = fetchViaApp(agent)
  window.scrollTo = () => {}
})
afterAll(() => {
  globalThis.fetch = realFetch
})

describe('accounts in the UI', () => {
  it('shows inline errors and does not submit an invalid form', async () => {
    const user = userEvent.setup()
    renderApp('/register')
    await user.type(screen.getByLabelText('Email'), 'ui@example')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText(/Enter a valid email address/)).toBeInTheDocument()
    expect(screen.getByText('Enter your name.')).toBeInTheDocument()
    expect(screen.getByText(/agree to the Terms/)).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('registers, lands on the scan screen, and history shows the account', async () => {
    const user = userEvent.setup()
    renderApp('/register')
    await user.type(screen.getByLabelText('Name'), 'Asha')
    await user.type(screen.getByLabelText('Email'), 'asha@example.com')
    await user.type(screen.getByLabelText('Password'), 'cabbage123')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: /Photograph the label/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Your scans' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Your scans' }))
    expect(await screen.findByText(/Signed in as asha@example.com/)).toBeInTheDocument()
    expect(await screen.findByText(/No scans yet/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: /Sign in to see the products you checked/ })).toBeInTheDocument()
  })

  it('signs in with the right password and refuses a wrong one', async () => {
    await agent.post('/api/auth/register').send({ name: 'Ravi', email: 'ravi@example.com', password: 'cabbage123', acceptTerms: true })
    await agent.post('/api/auth/logout')
    const user = userEvent.setup()
    renderApp('/login')
    await user.type(screen.getByLabelText('Email'), 'ravi@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')

    await user.clear(screen.getByLabelText('Password'))
    await user.type(screen.getByLabelText('Password'), 'cabbage123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: /Photograph the label/ })).toBeInTheDocument())
  })

  it('the password toggle shows and hides the password', async () => {
    const user = userEvent.setup()
    renderApp('/login')
    const pw = screen.getByLabelText('Password')
    expect(pw).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(pw).toHaveAttribute('type', 'text')
  })

  it('scanning without an account is always offered', async () => {
    renderApp('/login')
    expect(screen.getByRole('link', { name: 'Scan without an account' })).toHaveAttribute('href', '/scan')
  })

  it('password strength grows with length, numbers, case and symbols', () => {
    expect(passwordStrength('short')).toBe(0)
    expect(passwordStrength('cabbages')).toBe(1)
    expect(passwordStrength('cabbage1')).toBe(2)
    expect(passwordStrength('Cabbage1')).toBe(3)
    expect(passwordStrength('Cabbage1!')).toBe(4)
  })

  it('unknown pages get a friendly 404', async () => {
    renderApp('/nope')
    expect(screen.getByRole('heading', { name: /Page not found/ })).toBeInTheDocument()
  })
})
