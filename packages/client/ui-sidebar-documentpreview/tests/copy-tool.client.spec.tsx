// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { CopyTool } from '../src/client/CopyTool.tsx'

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
const writeText = vi.fn<(text: string) => Promise<void>>()

beforeEach(() => {
  vi.useFakeTimers()
  writeText.mockReset().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  if (originalClipboard === undefined) Reflect.deleteProperty(navigator, 'clipboard')
  else Object.defineProperty(navigator, 'clipboard', originalClipboard)
})

/** Flush the read and clipboard promises under fake timers. */
async function settleCopy(): Promise<void> {
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
}

describe('CopyTool', () => {
  it('copies once, shows success for one second, and ignores repeats while pending or confirmed', async () => {
    const read = vi.fn(() => Promise.resolve('content'))
    const view = render(<CopyTool label="Copy content" copiedLabel="Copied" read={read} />)
    const button = view.getByRole('button', { name: 'Copy content' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(read).toHaveBeenCalledTimes(1)
    await settleCopy()
    expect(writeText).toHaveBeenCalledExactlyOnceWith('content')
    expect(view.getByRole('button', { name: 'Copied' })).toBeTruthy()
    fireEvent.click(view.getByRole('button', { name: 'Copied' }))
    expect(read).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(view.getByRole('button', { name: 'Copy content' })).toBeTruthy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('leaves the control unchanged when the read produces no text', async () => {
    const read = vi.fn(() => Promise.resolve(undefined))
    const view = render(<CopyTool label="Copy content" copiedLabel="Copied" read={read} />)
    fireEvent.click(view.getByRole('button', { name: 'Copy content' }))
    await settleCopy()
    expect(writeText).not.toHaveBeenCalled()
    expect(view.getByRole('button', { name: 'Copy content' })).toBeTruthy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('leaves the control unchanged when the clipboard refuses the write', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'))
    const view = render(<CopyTool label="Copy content" copiedLabel="Copied" read={() => Promise.resolve('x')} />)
    fireEvent.click(view.getByRole('button', { name: 'Copy content' }))
    await settleCopy()
    expect(view.getByRole('button', { name: 'Copy content' })).toBeTruthy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('ignores a rejected read and allows a later attempt', async () => {
    const read = vi.fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce('ok')
    const view = render(<CopyTool label="Copy content" copiedLabel="Copied" read={read} />)
    fireEvent.click(view.getByRole('button', { name: 'Copy content' }))
    await settleCopy()
    expect(writeText).not.toHaveBeenCalled()
    fireEvent.click(view.getByRole('button', { name: 'Copy content' }))
    await settleCopy()
    expect(writeText).toHaveBeenCalledExactlyOnceWith('ok')
  })

  it('ignores completion after unmount and releases its timer', async () => {
    let finish: ((value: string | undefined) => void) | undefined
    const read = vi.fn(() => new Promise<string | undefined>((resolve) => { finish = resolve }))
    const view = render(<CopyTool label="Copy content" copiedLabel="Copied" read={read} />)
    fireEvent.click(view.getByRole('button', { name: 'Copy content' }))
    view.unmount()
    finish!('late')
    await settleCopy()
    expect(writeText).toHaveBeenCalledExactlyOnceWith('late')
    expect(vi.getTimerCount()).toBe(0)
  })
})
