import { describe, it, expect, vi } from 'vitest'

// ─── Notification dispatch ─────────────────────────────────────────────────
//
// Verifies the simplified dispatch behaviour (no Apprise):
//   - browser push (webpush://) is sent by this process (Node web-push),
//   - email (mailto://) goes via this process's SMTP transport (nodemailer),
//   - delivery is additive: a recipient with a stored push subscription gets
//     email AND a browser popup;
//   - a failure on one channel does not block the other;
//   - no channel at all, or an unsupported scheme, fails clearly.
//
// Each test imports the dispatcher with a fresh mock registry (vi.doMock) so
// module-level state does not leak between cases.

function makeMocks() {
  const sendMail = vi.fn().mockResolvedValue({ messageId: 'test' })
  return {
    sendMail,
    transport: { sendMail },
    webpush: {
      setVapidDetails: vi.fn(),
      sendNotification: vi.fn().mockResolvedValue(undefined),
      generateVAPIDKeys: vi.fn().mockReturnValue({
        publicKey: 'PUB_KEY',
        privateKey: 'PRIV_KEY',
      }),
    },
    settingsFindOne: vi.fn().mockResolvedValue(null),
    settingsUpdateOne: vi.fn().mockResolvedValue({}),
    prefsFindOne: vi.fn().mockResolvedValue(null),
  }
}

function mockDeps(mocks) {
  vi.doMock('../../../../../app/src/infrastructure/mongodb.mjs', () => ({
    db: {
      notificationsPreferences: {
        findOne: mocks.prefsFindOne,
      },
      notificationSettings: {
        findOne: mocks.settingsFindOne,
        updateOne: mocks.settingsUpdateOne,
      },
    },
    connectionPromise: Promise.resolve(),
    ObjectId: class ObjectId {
      constructor(s) {
        this.s = s
      }
    },
  }))
  vi.doMock('nodemailer', () => ({
    createTransport: () => mocks.transport,
  }))
  vi.doMock('@overleaf/settings', () => ({
    default: { email: { fromAddress: 'overleaf@test.local', parameters: { host: 'smtp.test', port: 465, auth: { user: 'u', pass: 'p' } } } },
  }))
  vi.doMock('web-push', () => mocks.webpush)
}

const SUBSCRIPTION = {
  endpoint: 'https://push.example/x',
  keys: { p256dh: 'abc', auth: 'def' },
}

function pushUrlFor(subscription) {
  return `webpush://${Buffer.from(JSON.stringify(subscription)).toString('base64url')}`
}

describe('sendNotification — simplified dispatch', () => {
  it('sends browser push with local web-push', async () => {
    const mocks = makeMocks()
    process.env.OVERLEAF_EMAIL_FROM_ADDRESS = 'overleaf@example.com'
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    const result = await sendNotification({
      title: 'T',
      body: 'B',
      url: pushUrlFor(SUBSCRIPTION),
    })

    expect(mocks.webpush.setVapidDetails).toHaveBeenCalledWith(
      'mailto:overleaf@example.com',
      'PUB_KEY',
      'PRIV_KEY'
    )
    expect(mocks.webpush.sendNotification).toHaveBeenCalledTimes(1)
    const [subscription, payload] = mocks.webpush.sendNotification.mock.calls[0]
    expect(subscription.endpoint).toBe('https://push.example/x')
    expect(JSON.parse(payload)).toMatchObject({ title: 'T', body: 'B' })
    expect(mocks.sendMail).not.toHaveBeenCalled()
    expect(result).toMatchObject({ via: 'node-webpush' })
  })

  it('passes the deep link into the browser-push click target', async () => {
    const mocks = makeMocks()
    mocks.prefsFindOne.mockResolvedValue({
      channels: { browserPush: { subscription: SUBSCRIPTION } },
    })
    process.env.OVERLEAF_EMAIL_FROM_ADDRESS = 'overleaf@example.com'
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    const link = 'https://overleaf.test/project/abc'
    await sendNotification({
      title: 'T',
      body: 'B',
      userId: 'user-1',
      email: 'jane@example.com',
      link,
    })

    expect(mocks.webpush.sendNotification).toHaveBeenCalledTimes(1)
    const [, payload] = mocks.webpush.sendNotification.mock.calls[0]
    expect(JSON.parse(payload)).toMatchObject({ title: 'T', body: 'B', url: link })
  })

  it('sends email via this process\'s SMTP transport', async () => {
    const mocks = makeMocks()
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    const result = await sendNotification({
      title: 'T',
      body: 'B',
      email: 'jane@example.com',
    })

    expect(mocks.sendMail).toHaveBeenCalledTimes(1)
    expect(mocks.sendMail.mock.calls[0][0].to).toBe('jane@example.com')
    expect(mocks.webpush.sendNotification).not.toHaveBeenCalled()
    expect(result).toMatchObject({ via: ['email'] })
  })

  it('delivers email AND browser push when the user subscribed (additive)', async () => {
    const mocks = makeMocks()
    mocks.prefsFindOne.mockResolvedValue({
      channels: { browserPush: { subscription: SUBSCRIPTION } },
    })
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    const result = await sendNotification({
      title: 'T',
      body: 'B',
      userId: 'user-1',
      email: 'jane@example.com',
    })

    expect(mocks.sendMail).toHaveBeenCalledTimes(1)
    expect(mocks.webpush.sendNotification).toHaveBeenCalledTimes(1)
    expect(result.via.sort()).toEqual(['browser-push', 'email'])
  })

  it('an expired push subscription does not block the email', async () => {
    const mocks = makeMocks()
    mocks.prefsFindOne.mockResolvedValue({
      channels: { browserPush: { subscription: SUBSCRIPTION } },
    })
    const expired = Object.assign(new Error('Gone'), { statusCode: 410 })
    mocks.webpush.sendNotification.mockRejectedValue(expired)
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    const result = await sendNotification({
      title: 'T',
      body: 'B',
      userId: 'user-1',
      email: 'jane@example.com',
    })

    expect(mocks.sendMail).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({ via: ['email'] })
  })

  it('fails when no channel can be delivered', async () => {
    const mocks = makeMocks()
    mocks.sendMail.mockRejectedValue(new Error('SMTP down'))
    mocks.prefsFindOne.mockResolvedValue({
      channels: { browserPush: { subscription: SUBSCRIPTION } },
    })
    mocks.webpush.sendNotification.mockRejectedValue(new Error('push down'))
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    let caught
    try {
      await sendNotification({
        title: 'T',
        body: 'B',
        userId: 'user-1',
        email: 'jane@example.com',
      })
    } catch (e) {
      caught = e
    }
    expect(caught).toBeTruthy()
    expect(caught.message).toMatch(/down/)
  })

  it('throws when the recipient has no email and no subscription', async () => {
    const mocks = makeMocks()
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    let caught
    try {
      await sendNotification({ title: 'T', body: 'B', userId: 'user-1' })
    } catch (e) {
      caught = e
    }
    expect(caught).toBeTruthy()
    expect(caught.message).toMatch(/no notification channel/)
    expect(mocks.sendMail).not.toHaveBeenCalled()
    expect(mocks.webpush.sendNotification).not.toHaveBeenCalled()
  })

  it('rejects unsupported channel schemes (third-party channels removed)', async () => {
    const mocks = makeMocks()
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    let caught
    try {
      await sendNotification({ title: 'T', body: 'B', url: 'tg://token/chat' })
    } catch (e) {
      caught = e
    }
    expect(caught).toBeTruthy()
    expect(caught.message).toMatch(/unsupported notification channel/)
    expect(mocks.sendMail).not.toHaveBeenCalled()
    expect(mocks.webpush.sendNotification).not.toHaveBeenCalled()
  })

  it('honors a legacy mailto:// notificationUrl preference', async () => {
    const mocks = makeMocks()
    mocks.prefsFindOne.mockResolvedValue({
      notificationUrl: 'mailto://other@example.com',
    })
    mockDeps(mocks)
    vi.resetModules()

    const { sendNotification } = await import(
      '../../../app/src/NotificationDispatcher.mjs'
    )

    await sendNotification({
      title: 'T',
      body: 'B',
      userId: 'user-1',
      email: 'jane@example.com',
    })

    expect(mocks.sendMail).toHaveBeenCalledTimes(1)
    expect(mocks.sendMail.mock.calls[0][0].to).toBe('other@example.com')
  })
})
