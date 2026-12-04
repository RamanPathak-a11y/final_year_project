import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import VerdictBanner from '../VerdictBanner'

const base = {
  overall: 'red',
  layers: { nutrition: 'red', additives: 'yellow', ingredients: 'green' },
  reasons: [
    { layer: 'additives', color: 'yellow', text: 'Two additives could not be fully verified' },
    { layer: 'nutrition', color: 'red', text: 'High in saturated fat and sodium' },
  ],
}

describe('VerdictBanner', () => {
  it('maps each colour to a word and an icon, not colour alone', () => {
    const { container } = render(<VerdictBanner result={base} />)
    expect(screen.getByRole('heading', { name: /Overall verdict:\s*Red/ })).toBeInTheDocument()
    expect(container.querySelector('.verdict-red')).not.toBeNull()
    const layers = within(screen.getByRole('list', { name: 'Verdict per section' })).getAllByRole('listitem')
    expect(layers[0]).toHaveTextContent('Nutrition✕ Red')
    expect(layers[1]).toHaveTextContent('Additives! Yellow')
    expect(layers[2]).toHaveTextContent('Ingredients✓ Green')
  })

  it('lists the engine reasons worst first, with their own text', () => {
    const { container } = render(<VerdictBanner result={base} />)
    const items = within(container.querySelector('.verdict-reasons')).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('High in saturated fat and sodium')
    expect(items[1]).toHaveTextContent('Two additives could not be fully verified')
  })

  it.each([
    ['green', 'Green'],
    ['yellow', 'Yellow'],
    ['red', 'Red'],
  ])('%s maps to the word %s', (color, word) => {
    render(<VerdictBanner result={{ ...base, overall: color, reasons: [] }} />)
    expect(screen.getByRole('heading', { name: new RegExp(`Overall verdict:\\s*${word}`) })).toBeInTheDocument()
  })
})
