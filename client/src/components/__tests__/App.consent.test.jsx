// Low-confidence read -> consent prompt -> Gemini read only after "Send" -> text labelled "Read by Gemini".
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const readPhoto = vi.fn()
vi.mock('../../lib/ocr.js', () => ({ readPhoto: (...a) => readPhoto(...a) }))

const META = {
  ok: true,
  categories: ['default'],
  thresholdsVerified: false,
  dataVersion: 'test',
  componentOptions: [],
  gemini: { enabled: true, freeTier: true },
  nutritionReference: { categories: {}, nutrients: [], dailyReference: { values: {} }, icmrNin2024: { statements: [] } },
}

let extractCalls
beforeEach(() => {
  extractCalls = 0
  readPhoto.mockReset()
  readPhoto.mockResolvedValue({
    text: 'Sa1t ~~ ||',
    confidence: { score: 41, level: 'low', reasons: ['Average word confidence is 41 (below 70).'] },
    uploadBlob: new Blob(['x'], { type: 'image/jpeg' }),
  })
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith('/api/meta')) return { ok: true, status: 200, json: async () => META }
    if (String(url).endsWith('/api/extract')) {
      extractCalls++
      return { ok: true, status: 200, json: async () => ({ ok: true, kind: 'ingredients', data: { ingredientsText: 'Salt, Sugar, Palm Oil', unclearCount: 0, language: 'English', notes: '' } }) }
    }
    throw new Error(`unexpected ${url}`)
  })
  globalThis.URL.createObjectURL = () => 'blob:preview'
  globalThis.URL.revokeObjectURL = () => {}
})

async function takeIngredientPhoto(user) {
  const { default: App } = await import('../../App.jsx')
  render(<App />)
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
  const inputs = document.querySelectorAll('input[type="file"]')
  await user.upload(inputs[1], new File(['img'], 'label.jpg', { type: 'image/jpeg' }))
}

describe('Gemini consent flow', () => {
  it('asks first, then sends only that photo and labels the text', async () => {
    const user = userEvent.setup()
    await takeIngredientPhoto(user)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('ingredient list')
    expect(extractCalls).toBe(0)

    await user.click(screen.getByRole('button', { name: 'Send this photo' }))
    await screen.findByText(/Read by Gemini\. AI-read text can contain mistakes/)
    expect(extractCalls).toBe(1)
    expect(screen.getByDisplayValue('Salt, Sugar, Palm Oil')).toBeInTheDocument()
    expect(screen.getAllByText('Read by Gemini').length).toBeGreaterThan(0)
  })

  it('declining keeps the OCR text editable and never sends', async () => {
    const user = userEvent.setup()
    await takeIngredientPhoto(user)
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: /type it/ }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(extractCalls).toBe(0)
    const box = screen.getByDisplayValue('Sa1t ~~ ||')
    await user.clear(box)
    await user.type(box, 'Salt, Sugar')
    expect(screen.getByDisplayValue('Salt, Sugar')).toBeInTheDocument()
  })

  it('a Gemini failure keeps the flow intact with a friendly message', async () => {
    const user = userEvent.setup()
    globalThis.fetch.mockImplementation(async (url) => {
      if (String(url).endsWith('/api/meta')) return { ok: true, status: 200, json: async () => META }
      return { ok: false, status: 429, json: async () => ({ ok: false, error: "Couldn't read this photo. Please type the text instead.", code: 'cap' }) }
    })
    await takeIngredientPhoto(user)
    await user.click(await screen.findByRole('button', { name: 'Send this photo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Please type the text instead')
    expect(screen.getByDisplayValue('Sa1t ~~ ||')).toBeInTheDocument()
  })
})
