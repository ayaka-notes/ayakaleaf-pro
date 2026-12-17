import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as path from 'node:path'
import crypto from 'node:crypto'

const modulePath = path.join(
  import.meta.dirname,
  '../../../app/src/OAuth2Model.mjs'
)

const hash = secret => crypto.createHash('sha256').update(secret).digest('hex')

// findOne(...).populate(...).populate(...).lean().exec() resolving to doc
function query(doc) {
  const chain = {
    populate: () => chain,
    lean: () => chain,
    exec: async () => doc,
  }
  return chain
}

const CLIENT_DOC = {
  _id: 'client-object-id',
  id: 'client-id',
  clientSecret: hash('client-secret'),
  redirectUris: ['https://client.example.com/callback'],
  grants: ['authorization_code', 'refresh_token'],
  scopes: ['mcp'],
  pkceEnabled: true,
}

const USER = {
  _id: 'user-id',
  email: 'user@example.com',
  first_name: 'First',
  last_name: 'Last',
}

describe('OAuth2Model', function () {
  beforeEach(async function (ctx) {
    ctx.OauthApplication = { findOne: vi.fn(() => query(CLIENT_DOC)) }
    ctx.OauthAccessToken = {
      findOne: vi.fn(() => query(null)),
      create: vi.fn(async data => ({ ...data })),
    }
    ctx.OauthAuthorizationCode = {
      findOne: vi.fn(() => query(null)),
      create: vi.fn(async data => ({ ...data })),
    }

    vi.doMock('../../../../../app/src/models/OauthApplication.mjs', () => ({
      OauthApplication: ctx.OauthApplication,
    }))
    vi.doMock('../../../../../app/src/models/OauthAccessToken.mjs', () => ({
      OauthAccessToken: ctx.OauthAccessToken,
    }))
    vi.doMock(
      '../../../../../app/src/models/OauthAuthorizationCode.mjs',
      () => ({ OauthAuthorizationCode: ctx.OauthAuthorizationCode })
    )

    ctx.model = (await import(modulePath)).default
  })

  describe('getClient', function () {
    it('refuses the token endpoint without a secret', async function (ctx) {
      // the library passes undefined when a PKCE code comes without a secret
      expect(await ctx.model.getClient('client-id', undefined)).toBeNull()
    })

    it('refuses a wrong secret', async function (ctx) {
      expect(await ctx.model.getClient('client-id', 'wrong')).toBeNull()
    })

    it('returns the client for the right secret', async function (ctx) {
      const client = await ctx.model.getClient('client-id', 'client-secret')
      expect(client.id).toBe('client-id')
    })

    it('returns the client for the authorization request (null)', async function (ctx) {
      const client = await ctx.model.getClient('client-id', null)
      expect(client.id).toBe('client-id')
    })
  })

  describe('getRefreshToken', function () {
    function storedToken(user) {
      return {
        refreshToken: hash('refresh-token'),
        refreshTokenExpiresAt: new Date(Date.now() + 60_000),
        scope: 'mcp',
        oauthApplication_id: CLIENT_DOC,
        user_id: user,
      }
    }

    it('returns the token as the client sent it, with scopes as an array', async function (ctx) {
      ctx.OauthAccessToken.findOne.mockReturnValue(query(storedToken(USER)))
      const token = await ctx.model.getRefreshToken('refresh-token')
      expect(ctx.OauthAccessToken.findOne).toHaveBeenCalledWith({
        refreshToken: hash('refresh-token'),
      })
      expect(token.refreshToken).toBe('refresh-token')
      expect(token.scope).toEqual(['mcp'])
      expect(token.user._id).toBe('user-id')
    })

    it('refuses the token of a suspended user', async function (ctx) {
      ctx.OauthAccessToken.findOne.mockReturnValue(
        query(storedToken({ ...USER, suspended: true }))
      )
      expect(await ctx.model.getRefreshToken('refresh-token')).toBeNull()
    })

    it('refuses the token of a deleted user', async function (ctx) {
      ctx.OauthAccessToken.findOne.mockReturnValue(query(storedToken(null)))
      expect(await ctx.model.getRefreshToken('refresh-token')).toBeNull()
    })
  })

  describe('saveToken', function () {
    it('stores hashes and the scopes as one string, and returns the tokens themselves', async function (ctx) {
      const expiresAt = new Date(Date.now() + 60_000)
      const saved = await ctx.model.saveToken(
        {
          accessToken: 'access-token',
          accessTokenExpiresAt: expiresAt,
          refreshToken: 'refresh-token',
          refreshTokenExpiresAt: expiresAt,
          scope: ['mcp'],
        },
        { id: 'client-id' },
        USER
      )

      const stored = ctx.OauthAccessToken.create.mock.calls[0][0]
      expect(stored.accessToken).toBe(hash('access-token'))
      expect(stored.refreshToken).toBe(hash('refresh-token'))
      expect(stored.type).toBe('oauth_access_token')
      expect(stored.scope).toBe('mcp')
      expect(stored.oauthApplication_id).toBe('client-object-id')

      expect(saved.accessToken).toBe('access-token')
      expect(saved.refreshToken).toBe('refresh-token')
      expect(saved.scope).toEqual(['mcp'])
    })
  })

  describe('authorization codes', function () {
    it('stores the scopes as one string', async function (ctx) {
      await ctx.model.saveAuthorizationCode(
        {
          authorizationCode: 'code',
          expiresAt: new Date(Date.now() + 60_000),
          redirectUri: 'https://client.example.com/callback',
          scope: ['mcp'],
        },
        { id: 'client-id' },
        USER
      )
      expect(ctx.OauthAuthorizationCode.create.mock.calls[0][0].scope).toBe(
        'mcp'
      )
    })

    it('returns the scopes as an array', async function (ctx) {
      ctx.OauthAuthorizationCode.findOne.mockReturnValue(
        query({
          authorizationCode: 'code',
          expiresAt: new Date(Date.now() + 60_000),
          redirectUri: 'https://client.example.com/callback',
          scope: 'mcp',
          oauthApplication_id: CLIENT_DOC,
          user_id: USER,
        })
      )
      const code = await ctx.model.getAuthorizationCode('code')
      expect(code.scope).toEqual(['mcp'])
    })
  })

  describe('validateScope', function () {
    const client = { scopes: ['mcp', 'read'] }

    it('gives the scopes of the client when none are asked for', async function (ctx) {
      expect(await ctx.model.validateScope(USER, client, undefined)).toEqual([
        'mcp',
        'read',
      ])
    })

    it('takes the scopes as the library passes them, as an array', async function (ctx) {
      expect(
        await ctx.model.validateScope(USER, client, ['mcp', 'other'])
      ).toEqual(['mcp'])
    })

    it('refuses scopes the client does not have', async function (ctx) {
      expect(await ctx.model.validateScope(USER, client, ['other'])).toBe(false)
    })
  })
})
