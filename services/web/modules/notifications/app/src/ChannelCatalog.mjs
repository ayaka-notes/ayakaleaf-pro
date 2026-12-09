// @ts-check
/**
 * Channel catalog: the single source of truth for the notification
 * channel types the site offers.
 *
 * The simplified setup ships exactly one opt-in channel — browser push
 * ("browser popups", Web Push / VAPID). Email is not a catalog channel:
 * it is always delivered to the user's account email by the dispatcher
 * (NotificationDispatcher.mjs), so there is nothing to configure for it.
 *
 * Each entry:
 *   label / description — user-facing text (i18n keys)
 *   fields[]            — the inputs the user fills in (none for push:
 *                         the browser's PushSubscription is stored when
 *                         the user enables it on the settings page)
 *   build(values)       -> channel URL (webpush://<base64url(sub)>)
 */

const b64url = obj =>
  Buffer.from(JSON.stringify(obj)).toString('base64url')

/** Browser push: the subscription JSON travels base64url-encoded after
 *  the scheme; the dispatcher decodes it and signs the push with the
 *  web process's VAPID key. */
function buildWebPush(values) {
  const sub = values.subscription
  if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    throw new Error('missing push subscription')
  }
  return `webpush://${b64url(sub)}`
}

const CATALOG = {
  /** Browser push (Web Push / "browser popups"). No user fields: the
   *  settings page stores the browser's PushSubscription. Delivered by
   *  the web process (Node web-push). */
  browserPush: {
    label: 'Browser notifications',
    browserPush: true,
    fields: [],
    build: buildWebPush,
  },
}

/** Display order on the user page. */
export const CATALOG_ORDER = ['browserPush']

export function listChannelTypes() {
  return Object.keys(CATALOG)
}

export function getChannel(type) {
  return CATALOG[type] || null
}

/** Build the channel URL from user values. Throws when required values
 *  are missing. */
export function buildChannelUrl(type, values = {}, pinned = {}) {
  const channel = CATALOG[type]
  if (!channel) throw new Error(`unknown channel type: ${type}`)
  return channel.build(values, pinned)
}

/** Mask values for read APIs: '••••' + last 4 chars. (Browser push has
 *  no display secrets — it reports subscription presence instead.) */
export function maskChannelValues(type, values = {}, { reveal = false } = {}) {
  const channel = CATALOG[type]
  if (!channel) return values
  if (channel.browserPush) {
    if (!values.subscription) return { subscriptionSet: false }
    let endpointHost = null
    try {
      endpointHost = new URL(values.subscription.endpoint).host
    } catch {
      endpointHost = null // stored endpoint is malformed — never break rendering
    }
    return { subscriptionSet: true, endpointHost }
  }
  if (reveal) return values
  const masked = {}
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) {
      masked[key] = value
      continue
    }
    const field = channel.fields.find(f => f.key === key)
    if (field?.secret && typeof value === 'string' && value.length > 0) {
      const tail = value.slice(-4)
      masked[key] = `••••${tail}`
    } else {
      masked[key] = value
    }
  }
  return masked
}
