import assert from 'node:assert/strict'
import { once } from 'node:events'
import http from 'node:http'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'
import Settings from '@overleaf/settings'
import LinkedUrlProxyController from '../../../app/js/LinkedUrlProxyController.mjs'

const LIMIT = 256 * 1024
const CHUNK = Buffer.alloc(16 * 1024, 'x')

// The remote server, with one handler per path
const handlers = {
  '/small': (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('hello')
  },
  '/redirect': (req, res) => {
    res.writeHead(302, { Location: '/small' })
    res.end('moved')
  },
  '/missing': (req, res) => {
    res.writeHead(404)
    res.end('not here')
  },
  '/broken-gzip': (req, res) => {
    res.writeHead(200, { 'Content-Encoding': 'gzip' })
    res.end('not gzip')
  },
  '/declared-too-large': (req, res) => {
    res.writeHead(200, { 'Content-Length': LIMIT + 1 })
    res.end(Buffer.alloc(LIMIT + 1))
  },
  '/chunked-at-limit': (req, res) => {
    res.write(Buffer.alloc(LIMIT - 1))
    res.end('x')
  },
  '/chunked-too-large': (req, res) => {
    for (let i = 0; i < 8; i++) res.write(Buffer.alloc(LIMIT))
    res.end()
  },
  '/endless': (req, res) => sendForever(res),
  '/gzip-too-large': (req, res) => {
    const body = gzipSync(Buffer.alloc(8 * LIMIT))
    res.writeHead(200, {
      'Content-Encoding': 'gzip',
      'Content-Length': body.length,
    })
    res.end(body)
  },
  '/slow': async (req, res) => {
    // Longer than the timeout in total, but never silent for that long
    for (let i = 0; i < 8; i++) {
      res.write('x')
      await sleep(100)
    }
    res.end()
  },
  '/stalled': (req, res) => res.write('x'),
  '/silent': (req, res) => res.flushHeaders(),
  '/late-headers': async (req, res) => {
    await sleep(200)
    sendForever(res)
  },
  '/redirect-too-large': (req, res) => {
    res.writeHead(302, { Location: '/small' })
    for (let i = 0; i < 8; i++) res.write(Buffer.alloc(LIMIT))
  },
  '/missing-stalled': (req, res) => {
    res.writeHead(404)
    res.write('x')
  },
}

function sendForever(res) {
  const write = () => {
    while (!res.destroyed && res.write(CHUNK));
  }
  res.on('drain', write)
  write()
}

describe('LinkedUrlProxyController', function () {
  let remote, proxy
  // Responses of the remote server that it could not finish yet
  const open = new Set()

  before(async function () {
    remote = http.createServer((req, res) => {
      open.add(res)
      res.on('close', () => open.delete(res))
      handlers[req.url](req, res)
    })
    proxy = http.createServer(LinkedUrlProxyController.proxy)
    for (const server of [remote, proxy]) {
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
    }
    Settings.allowedResources = /^http:\/\/127\.0\.0\.1:/
  })

  beforeEach(function () {
    Settings.maxUploadSize = LIMIT
    Settings.fetchTimeoutMs = 5000
  })

  afterEach(function () {
    remote.closeAllConnections()
    proxy.closeAllConnections()
  })

  after(function () {
    remote.close()
    proxy.close()
  })

  function request(path) {
    const url = `http://127.0.0.1:${remote.address().port}${path}`
    return http.get({
      port: proxy.address().port,
      host: '127.0.0.1',
      path: `/?url=${encodeURIComponent(url)}`,
      agent: false,
      signal: AbortSignal.timeout(4000),
    })
  }

  // Reads the whole answer; complete is false when the proxy cut it off
  async function get(path) {
    const [res] = await once(request(path), 'response')
    const chunks = []
    res.on('data', chunk => chunks.push(chunk))
    res.on('error', () => {})
    await new Promise(resolve => res.on('close', resolve))
    return {
      status: res.statusCode,
      headers: res.headers,
      body: Buffer.concat(chunks),
      complete: res.complete,
    }
  }

  async function expectRemoteClosed() {
    for (let i = 0; i < 20 && open.size > 0; i++) await sleep(50)
    assert.equal(open.size, 0, 'the request to the remote server is still open')
  }

  it('passes an answer on', async function () {
    const { status, headers, body, complete } = await get('/small')
    assert.equal(status, 200)
    assert.equal(headers['content-type'], 'text/plain')
    assert.equal(headers['cache-control'], 'no-store')
    assert.equal(body.toString(), 'hello')
    assert.equal(complete, true)
  })

  it('follows a redirect', async function () {
    const { status, body } = await get('/redirect')
    assert.equal(status, 200)
    assert.equal(body.toString(), 'hello')
  })

  it('passes the status of a failed request on', async function () {
    const { status, body } = await get('/missing')
    assert.equal(status, 404)
    assert.equal(body.toString(), 'Error: request failed')
  })

  it('answers 503 when the body fails before its first byte', async function () {
    const { status, body, complete } = await get('/broken-gzip')
    assert.equal(status, 503)
    assert.equal(body.toString(), 'Error: incorrect header check')
    assert.equal(complete, true)
  })

  describe('size limit', function () {
    it('refuses an answer whose Content-Length is over the limit', async function () {
      const { status, body } = await get('/declared-too-large')
      assert.equal(status, 413)
      assert.equal(body.toString(), 'Error: file too large')
      await expectRemoteClosed()
    })

    it('passes on an answer of exactly the limit', async function () {
      const { status, body, complete } = await get('/chunked-at-limit')
      assert.equal(status, 200)
      assert.equal(body.length, LIMIT)
      assert.equal(complete, true)
    })

    for (const path of ['/chunked-too-large', '/gzip-too-large']) {
      it(`cuts off ${path} once it is over the limit`, async function () {
        const { status, body, complete } = await get(path)
        assert.equal(status, 200)
        assert.equal(complete, false)
        // Over the limit, for the caller to see that the file is too large
        assert.ok(body.length > LIMIT, `got ${body.length} bytes`)
        assert.ok(body.length <= LIMIT + 64 * 1024, `got ${body.length} bytes`)
        await expectRemoteClosed()
      })
    }

    it('stops reading the body of a redirect at the limit', async function () {
      const { status, body } = await get('/redirect-too-large')
      assert.equal(status, 200)
      assert.equal(body.toString(), 'hello')
      await expectRemoteClosed()
    })
  })

  describe('timeout', function () {
    beforeEach(function () {
      Settings.fetchTimeoutMs = 400
    })

    it('closes an answer that stalls', async function () {
      const { status, body, complete } = await get('/stalled')
      assert.equal(status, 200)
      assert.equal(body.toString(), 'x')
      assert.equal(complete, false)
      await expectRemoteClosed()
    })

    it('answers 408 when no body follows the headers', async function () {
      const { status } = await get('/silent')
      assert.equal(status, 408)
      await expectRemoteClosed()
    })

    it('closes an error answer that stalls', async function () {
      const { status } = await get('/missing-stalled')
      assert.equal(status, 404)
      await expectRemoteClosed()
    })

    it('leaves a slow answer alone', async function () {
      const { body, complete } = await get('/slow')
      assert.equal(body.length, 8)
      assert.equal(complete, true)
    })
  })

  describe('when the client leaves', function () {
    it('closes the request while the body is sent', async function () {
      const req = request('/endless')
      const [res] = await once(req, 'response')
      await once(res, 'data')
      assert.equal(open.size, 1)
      req.destroy()
      await expectRemoteClosed()
    })

    it('closes the request when it left before the headers', async function () {
      const req = request('/late-headers')
      req.on('error', () => {})
      await sleep(100)
      assert.equal(open.size, 1)
      req.destroy()
      await sleep(200)
      await expectRemoteClosed()
    })
  })
})
