// @ts-check
/**
 * Notification dispatch.
 *
 * Two channels, both delivered by the web process itself — no external
 * dispatch container is needed:
 *
 *   mailto://jane@example.com   email (SMTP, this process)
 *   webpush://<b64url(sub)>     browser push (Web Push / VAPID)
 *
 * - Email goes out through this process's own SMTP transport (nodemailer,
 *   configured by the web `email` settings).
 * - Browser push is always sent by this process (Node `web-push`).
 *   Overleaf owns the VAPID keys (generated once, stored in
 *   `notificationSettings`).
 *
 * Delivery is additive: a recipient gets an EMAIL (their account email,
 * or a legacy mailto:// override) and, if they subscribed, a BROWSER
 * POPUP on top. A notification fails (queue retry) only when no channel
 * can be delivered at all.
 */

import logger from '@overleaf/logger'
import { db, ObjectId, connectionPromise } from '../../../../app/src/infrastructure/mongodb.mjs'

const SETTINGS_ID = 'global'

/**
 * Resolve the delivery channels for a recipient.
 * @param {string|null} userId
 * @param {string|null} email
 * @returns {Promise<{emailAddress:string|null, pushUrl:string|null}>}
 */
export async function resolveRecipientChannels(userId, email) {
  const result = { emailAddress: email || null, pushUrl: null }

  if (userId) {
    try {
      const doc = await db.notificationsPreferences.findOne(
        { user_id: new ObjectId(userId), project_id: null },
        { projection: { _id: 0 } }
      )

      // Stored browser-push subscription (additive channel).
      const sub = doc?.channels?.browserPush?.subscription
      if (sub && typeof sub === 'object' && sub.endpoint && sub.keys) {
        result.pushUrl = `webpush://${Buffer.from(JSON.stringify(sub)).toString('base64url')}`
      }

      // Legacy raw URL preference: mailto:// overrides the email address,
      // webpush:// overrides the stored subscription. Other schemes are
      // ignored (third-party channels were removed).
      if (typeof doc?.notificationUrl === 'string' && doc.notificationUrl.trim()) {
        const url = doc.notificationUrl.trim()
        const scheme = url.split(':')[0].toLowerCase()
        if (scheme === 'mailto') {
          const addr = url.replace(/^mailto:\/\//, '')
          if (addr) result.emailAddress = addr
        } else if (scheme === 'webpush') {
          result.pushUrl = url
        }
      }
    } catch (err) {
      logger.warn({ err, userId }, 'could not load notification channel preferences')
    }
  }

  return result
}

// ─── VAPID keys (browser push) — owned by this process ─────────────────────
//
// Generated once and persisted in the `notificationSettings` global doc so
// they survive restarts and can be rotated by an admin (delete the
// `webpush` field). Subscriptions are bound to the public key, so they must
// stay stable — do not regenerate casually.

let _vapidPromise = null

export async function getVapidKeys() {
  if (_vapidPromise) return _vapidPromise
  _vapidPromise = (async () => {
    await connectionPromise
    const doc = await db.notificationSettings
      .findOne({ _id: SETTINGS_ID })
      .catch(() => null)
    const stored = doc?.webpush?.vapid
    // A valid Web Push (VAPID) public key is a 65-byte uncompressed P-256
    // point, i.e. 87-88 base64url chars. Older/invalid keys (e.g. 57-byte
    // values from an early generation) break the browser's pushManager
    // subscribe, so treat a wrong-length key as missing and regenerate.
    const storedIsValid =
      Boolean(stored?.publicKey && stored?.privateKey) &&
      (() => {
        try {
          const bytes = Buffer.from(stored.publicKey, 'base64url')
          return bytes.length === 65
        } catch {
          return false
        }
      })()
    if (storedIsValid) {
      return stored
    }

    const { generateVAPIDKeys } = await import('web-push')
    const { publicKey, privateKey } = generateVAPIDKeys()
    await db.notificationSettings.updateOne(
      { _id: SETTINGS_ID },
      { $set: { 'webpush.vapid': { publicKey, privateKey, createdAt: new Date() } } },
      { upsert: true }
    )
    logger.info('generated new VAPID keys for browser push (stored in notificationSettings)')
    return { publicKey, privateKey }
  })()
  // do not cache a failed generation forever
  _vapidPromise.catch(() => {
    _vapidPromise = null
  })
  return _vapidPromise
}

/**
 * Send a browser push via Node `web-push`.
 * @param {string} webPushUrl 'webpush://<base64url(pushSubscription)>'
 * @param {{title:string, body:string, url?:string|null}} payload
 */
export async function sendBrowserPush(webPushUrl, { title, body, url = null }) {
  const encoded = webPushUrl.slice('webpush://'.length)
  let subscription
  try {
    subscription = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
  } catch {
    throw new Error('invalid webpush URL (subscription could not be decoded)')
  }
  if (!subscription?.endpoint || !subscription?.keys) {
    throw new Error('webpush subscription is malformed')
  }

  const { setVapidDetails, sendNotification } = await import('web-push')
  const { publicKey, privateKey } = await getVapidKeys()
  setVapidDetails(
    `mailto:${process.env.OVERLEAF_EMAIL_FROM_ADDRESS || 'overleaf@localhost'}`,
    publicKey,
    privateKey
  )

  const payload = JSON.stringify({
    title,
    body,
    url: url || null,
  })

  try {
    await sendNotification(subscription, payload, { TTL: 120 })
  } catch (err) {
    const status = err?.statusCode || err?.status
    if (status === 404 || status === 410) {
      throw new Error('browser push subscription expired — user must re-enable browser notifications')
    }
    throw new Error(`browser push failed${status ? ` (HTTP ${status})` : ''}: ${err?.message || err}`)
  }

  logger.info('notification dispatched via node web-push (browser)')
  return { via: 'node-webpush' }
}

// ─── Email ─────────────────────────────────────────────────────────────────

/**
 * Send one notification email using this process's own SMTP transport
 * (nodemailer, configured by the web `email` settings).
 *
 * Uses a dedicated transport because the global EmailSender may have
 * incorrect TLS settings (e.g. secure=false on port 465).
 */
let _directTransport = null

let _directTransportPromise = null

function getDirectTransport() {
  if (_directTransport) return Promise.resolve(_directTransport)
  if (_directTransportPromise) return _directTransportPromise
  _directTransportPromise = (async () => {
    const [nodemailer, Settings] = await Promise.all([
      import('nodemailer'),
      import('@overleaf/settings'),
    ])
    const emailSettings = Settings.default.email || {}
    const params = emailSettings.parameters || {}
    const smtp = {
      host: params.host,
      port: Number(params.port) || 465,
      secure: Number(params.port) === 465 || params.secure === true,
      auth: params.auth ? { user: params.auth.user, pass: params.auth.pass } : undefined,
      socketTimeout: 30000,
      logger: false,
    }
    if (!smtp.host) {
      throw new Error('no SMTP host configured for email notifications')
    }
    _directTransport = nodemailer.createTransport(smtp)
    return _directTransport
  })()
  _directTransportPromise.catch(() => { _directTransportPromise = null })
  return _directTransportPromise
}

export async function sendDirectEmail(recipientEmail, { title, body, url = null }) {
  const transport = await getDirectTransport()
  const Settings = (await import('@overleaf/settings')).default
  const from = Settings.email?.fromAddress || undefined
  await transport.sendMail({
    to: recipientEmail,
    from,
    subject: title,
    text: body,
    html: `<p>${body
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\n/g, '<br/>')}</p>`,
  })
  logger.info({ recipientEmail }, 'notification dispatched via direct SMTP (web process)')
  return { via: 'direct-smtp' }
}

/**
 * Send one notification to the recipient on every available channel
 * (email, and a browser popup if the user subscribed).
 *
 * `link` is the deep link (project/event URL): it is embedded in the email
 * body by the caller and used as the browser-push click target.
 *
 * A dispatch failure on one channel does not hide success on the other
 * (e.g. an expired push subscription does not block the email). The
 * function only throws when no channel could be delivered at all — the
 * queue processor then applies its backoff / dead-letter logic.
 *
 * @param {{title:string, body:string, format?:string, userId?:string|null, email?:string|null, url?:string|null, link?:string|null}} task
 */
export async function sendNotification({
  title,
  body,
  format = 'markdown',
  userId = null,
  email = null,
  url = null,
  link = null,
}) {
  await connectionPromise

  // Explicit target override (test endpoints, admin): single channel.
  if (url) {
    const scheme = String(url).split(':')[0].toLowerCase()
    if (scheme === 'webpush') {
      return sendBrowserPush(url, { title, body, url: link })
    }
    if (scheme === 'mailto') {
      const recipientEmail = url.replace(/^mailto:\/\//, '')
      if (!recipientEmail) {
        throw new Error('could not determine recipient email from mailto URL')
      }
      return sendDirectEmail(recipientEmail, { title, body, url: null })
    }
    throw new Error(
      `unsupported notification channel "${scheme}://" (only email and ` +
        'browser push are supported in this setup)'
    )
  }

  const { emailAddress, pushUrl } = await resolveRecipientChannels(userId, email)
  if (!emailAddress && !pushUrl) {
    throw new Error(
      'no notification channel for recipient (no email and no stored push subscription)'
    )
  }

  const attempts = []
  if (emailAddress) {
    attempts.push(
      sendDirectEmail(emailAddress, { title, body, url: link }).then(
        v => ({ channel: 'email', ...v }),
        err => ({ channel: 'email', error: err })
      )
    )
  }
  if (pushUrl) {
    attempts.push(
      sendBrowserPush(pushUrl, { title, body, url: link }).then(
        v => ({ channel: 'browser-push', ...v }),
        err => ({ channel: 'browser-push', error: err })
      )
    )
  }

  const results = await Promise.all(attempts)
  const failures = results.filter(r => r.error)
  const ok = results.filter(r => !r.error)

  for (const f of failures) {
    logger.warn(
      { err: f.error?.message || String(f.error), channel: f.channel },
      'notification channel dispatch failed'
    )
  }
  if (ok.length === 0) {
    throw failures[0].error || new Error('all notification channels failed')
  }
  if (failures.length > 0) {
    logger.warn(
      { channels: ok.map(o => o.channel) },
      'notification delivered on some channels only'
    )
  }
  return { via: ok.map(o => o.channel) }
}
