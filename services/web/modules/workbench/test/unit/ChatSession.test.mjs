import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatSession } from '../../frontend/js/chat/session.ts'

vi.mock('@/utils/meta', () => ({ default: () => 'test' }))

function messages(text) {
  return [{ id: 'reply', role: 'assistant', parts: [{ type: 'text', text }] }]
}

function saved(revision) {
  return Response.json({ session: { revision } })
}

describe('Workbench chat snapshots', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('saves two live streams independently and keeps a running tool busy', async () => {
    fetch.mockImplementation(async () => saved(1))
    const first = new ChatSession('project', vi.fn())
    const second = new ChatSession('project', vi.fn())
    first.record(messages('First'), null, true)
    second.record(messages('Second'), null, true)
    await vi.advanceTimersByTimeAsync(2000)
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([first.url, second.url])
    expect(first.busy).toBe(true)
    second.record(messages('Complete'), null, false)
    await vi.advanceTimersByTimeAsync(250)
    expect(second.busy).toBe(false)
    expect(first.running).toBe(true)
  })

  it('retries the same mutation and coalesces pending snapshots', async () => {
    fetch
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(saved(1))
      .mockResolvedValueOnce(saved(2))
    const chat = new ChatSession('project', vi.fn())
    chat.record(messages('Partial'), null, true)
    await vi.advanceTimersByTimeAsync(2000)
    expect(chat.error).toContain('Retrying')
    chat.record(messages('More'), null, true)
    chat.record(messages('Complete'), null, false)
    await vi.advanceTimersByTimeAsync(1000)
    const bodies = fetch.mock.calls.map(([, options]) => JSON.parse(options.body))
    expect(bodies).toHaveLength(3)
    expect(bodies[1]).toEqual(bodies[0])
    expect(bodies[2]).toMatchObject({ revision: 1, messages: messages('Complete') })
    expect(chat.error).toBe('')
  })

  it.each([409, 410, 413])('stops automatic writes after HTTP %i', async (status) => {
    fetch.mockResolvedValue(new Response(null, { status }))
    const chat = new ChatSession('project', vi.fn())
    chat.record(messages('First'), null, false)
    await vi.advanceTimersByTimeAsync(250)
    chat.record(messages('Second'), null, false)
    await vi.advanceTimersByTimeAsync(10000)
    expect(chat.error).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
