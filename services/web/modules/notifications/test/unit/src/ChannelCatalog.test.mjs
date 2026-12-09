import { describe, it, expect } from 'vitest'
import {
  listChannelTypes,
  getChannel,
  buildChannelUrl,
  maskChannelValues,
  CATALOG_ORDER,
} from '../../../app/src/ChannelCatalog.mjs'

const SUBSCRIPTION = {
  endpoint: 'https://push.example/x',
  keys: { p256dh: 'abc', auth: 'def' },
}

describe('ChannelCatalog (simplified: browser push only)', () => {
  it('offers exactly the browser-push channel', () => {
    expect(listChannelTypes()).toEqual(['browserPush'])
    expect(CATALOG_ORDER).toEqual(['browserPush'])
  })

  it('marks browserPush as the push channel with no user fields', () => {
    const channel = getChannel('browserPush')
    expect(channel.browserPush).toBe(true)
    expect(channel.fields).toEqual([])
  })

  it('builds a webpush URL from the stored subscription', () => {
    const url = buildChannelUrl('browserPush', { subscription: SUBSCRIPTION })
    expect(url.startsWith('webpush://')).toBe(true)

    const encoded = url.slice('webpush://'.length)
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    expect(decoded).toEqual(SUBSCRIPTION)
  })

  it('throws when the subscription is missing or malformed', () => {
    expect(() => buildChannelUrl('browserPush', {})).toThrow(/subscription/)
    expect(() => buildChannelUrl('browserPush', { subscription: { endpoint: 'x' } })).toThrow(/subscription/)
  })

  it('reports subscription presence for display (no secrets to mask)', () => {
    expect(maskChannelValues('browserPush', { subscription: SUBSCRIPTION })).toEqual({
      subscriptionSet: true,
      endpointHost: 'push.example',
    })
    expect(maskChannelValues('browserPush', {})).toEqual({ subscriptionSet: false })
  })

  it('does not throw on a malformed stored endpoint (rendering must survive)', () => {
    expect(() =>
      maskChannelValues('browserPush', { subscription: { endpoint: 'not a url', keys: {} } })
    ).not.toThrow()
    const masked = maskChannelValues('browserPush', { subscription: { endpoint: 'not a url', keys: {} } })
    expect(masked.subscriptionSet).toBe(true)
    expect(masked.endpointHost).toBeNull()
  })

  it('rejects unknown channel types', () => {
    expect(getChannel('telegram')).toBeNull()
    expect(() => buildChannelUrl('telegram', {})).toThrow(/unknown channel type/)
  })
})
