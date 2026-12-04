import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConsentDialog from '../ConsentDialog'

describe('ConsentDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<ConsentDialog open={false} kindLabel="ingredient list" onAccept={() => {}} onDecline={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('explains plainly what happens to the photo', () => {
    render(<ConsentDialog open kindLabel="ingredient list" freeTier onAccept={() => {}} onDecline={() => {}} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent("couldn't read your ingredient list photo clearly")
    expect(dialog).toHaveTextContent("Google's Gemini service")
    expect(dialog).toHaveTextContent("We don't store it")
    expect(dialog).toHaveTextContent('free tier')
  })

  it('does not mention free-tier data use on a paid key', () => {
    render(<ConsentDialog open kindLabel="nutrition table" freeTier={false} onAccept={() => {}} onDecline={() => {}} />)
    expect(screen.getByRole('dialog')).not.toHaveTextContent('free tier')
  })

  it('sends only when the user presses Send', async () => {
    const onAccept = vi.fn()
    const onDecline = vi.fn()
    render(<ConsentDialog open kindLabel="nutrition table" onAccept={onAccept} onDecline={onDecline} />)
    await userEvent.click(screen.getByRole('button', { name: /Send this photo/ }))
    expect(onAccept).toHaveBeenCalledTimes(1)
    expect(onDecline).not.toHaveBeenCalled()
  })

  it('declining (button or Escape) never sends', async () => {
    const onAccept = vi.fn()
    const onDecline = vi.fn()
    render(<ConsentDialog open kindLabel="nutrition table" onAccept={onAccept} onDecline={onDecline} />)
    await userEvent.click(screen.getByRole('button', { name: /type it/ }))
    await userEvent.keyboard('{Escape}')
    expect(onDecline).toHaveBeenCalledTimes(2)
    expect(onAccept).not.toHaveBeenCalled()
  })
})
