// End-to-end walkthrough of test A through the UI, with the real Express app behind fetch.
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRequire } from 'node:module'

vi.mock('../../lib/ocr.js', () => ({ readPhoto: vi.fn() })) // no photos in this walkthrough

const require = createRequire(import.meta.url)
const request = require('../../../../server/node_modules/supertest')
const { createApp } = require('../../../../server/index.js')
const { loadData, buildIndex, classify } = require('../../../../server/classifier/classify.js')
const labels = require('../../../../server/classifier/labels.js')

const A = labels.find((c) => c.id === 'A').input
const NUTRITION_TEXT = `Per 100 g Per Serving (70 g)
Energy (kcal) 384 269
Total Fat (g) 12.5 8.8
Saturated Fat (g) 8.2 5.7
Trans Fat (g) 0.1 0.07
Added Sugars (g) 1.1 0.8
Sodium (mg) 1000 700`

let app
const realFetch = globalThis.fetch

beforeAll(() => {
  app = createApp()
  globalThis.fetch = async (url, opts = {}) => {
    const path = String(url)
    const res = opts.method === 'POST' ? await request(app).post(path).set('Content-Type', 'application/json').send(opts.body) : await request(app).get(path)
    return { ok: res.status < 400, status: res.status, json: async () => res.body }
  }
  window.scrollTo = () => {}
})
afterAll(() => {
  globalThis.fetch = realFetch
})

describe('UI walkthrough: test A', () => {
  it('reproduces the CLI verdict and reasons', async () => {
    const { default: App } = await import('../../App.jsx')
    const user = userEvent.setup()
    render(<App />)

    const [nutritionBox, ingredientsBox] = await screen.findAllByLabelText(/Or type \/ paste the text/)
    await user.click(nutritionBox)
    await user.paste(NUTRITION_TEXT)
    await user.click(ingredientsBox)
    await user.paste(A.ingredientsText)
    expect(screen.getAllByText('Typed')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Continue to check' }))

    // Review step: values parsed, category chosen by the user
    expect(screen.getByLabelText(/Sodium/)).toHaveValue(1000)
    expect(screen.getByLabelText(/Saturated fat/)).toHaveValue(8.2)
    await user.selectOptions(screen.getByLabelText('Product type'), 'instant_noodles_pasta')
    await user.click(screen.getByRole('button', { name: 'Analyze' }))

    const heading = await screen.findByRole('heading', { name: /Overall verdict:\s*Red/ })
    expect(heading).toBeInTheDocument()

    const data = loadData()
    const cli = classify(A, data, buildIndex(data))
    const reasonList = document.querySelector('.verdict-reasons')
    for (const r of cli.reasons) expect(within(reasonList).getByText(r.text, { exact: false })).toBeInTheDocument()

    // Nutrition reference rows
    expect(screen.getByText('High above 900 mg per 100 g')).toBeInTheDocument()
    expect(screen.getByText(/50% of 2000 mg daily limit \(FSSAI reference\)/)).toBeInTheDocument()
    expect(screen.getByText('High above 6 g per 100 g')).toBeInTheDocument()
    expect(screen.getByText(/37% of 22 g daily limit/)).toBeInTheDocument()

    // Honest UI: confidence + provisional + footer + attribution
    expect(screen.getByText(/The "High" cut-offs are provisional/)).toBeInTheDocument()
    expect(screen.getByText(/Informational only\. Based on FSSAI regulations as captured in dataset version/)).toBeInTheDocument()
    expect(screen.getByText(/Contains information from Open Food Facts/)).toBeInTheDocument()
  })
})
