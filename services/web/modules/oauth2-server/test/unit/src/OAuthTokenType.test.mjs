import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as path from 'node:path'
import sinon from 'sinon'
import mongodb from 'mongodb-legacy'

const { ObjectId } = mongodb

const managerPath = path.join(
  import.meta.dirname,
  '../../../app/src/OAuthPersonalAccessTokenManager.mjs'
)
const modelPath = path.join(
  import.meta.dirname,
  '../../../app/src/OAuth2Model.mjs'
)

const query = result => ({
  lean: () => ({ exec: async () => result }),
})

describe('OAuth token types', function () {
  beforeEach(async function (ctx) {
    ctx.userId = new ObjectId()
    ctx.db = {
      oauthAccessTokens: {
        findOne: sinon.stub().resolves(null),
        updateOne: sinon.stub().resolves(),
      },
      users: { findOne: sinon.stub().resolves({ _id: ctx.userId }) },
    }
    vi.doMock('../../../../../app/src/infrastructure/mongodb.mjs', () => ({
      db: ctx.db,
    }))
    ctx.OauthAccessToken = class {
      constructor(doc) {
        Object.assign(this, doc)
      }
    }
    ctx.OauthAccessToken.create = sinon.stub().callsFake(async doc => doc)
    vi.doMock('../../../../../app/src/models/OauthAccessToken.mjs', () => ({
      OauthAccessToken: ctx.OauthAccessToken,
    }))
    vi.doMock('../../../../../app/src/models/OauthApplication.mjs', () => ({
      OauthApplication: {
        findOne: () => query({ _id: new ObjectId(), id: 'client' }),
      },
    }))
    vi.doMock('../../../../../app/src/models/OauthAuthorizationCode.mjs', () => ({
      OauthAuthorizationCode: {},
    }))
    ctx.Manager = (await import(managerPath)).default
    ctx.Model = await import(modelPath)
  })

  describe('verifyToken, which git-bridge calls through /oauth/token/info', function () {
    it('looks up personal access tokens only', async function (ctx) {
      await ctx.Manager.verifyToken('olp_secret')
      expect(ctx.db.oauthAccessTokens.findOne).to.have.been.calledOnce
      expect(
        ctx.db.oauthAccessTokens.findOne.firstCall.args[0]
      ).to.include({ type: 'personal_access_token' })
    })

    it('accepts a valid personal access token', async function (ctx) {
      ctx.db.oauthAccessTokens.findOne.resolves({
        _id: new ObjectId(),
        type: 'personal_access_token',
        scope: 'git_bridge',
        user_id: ctx.userId,
        accessTokenExpiresAt: new Date(Date.now() + 60_000),
      })
      const token = await ctx.Manager.verifyToken('olp_secret')
      expect(token).to.include({ scope: 'git_bridge' })
    })
  })

  describe('saveToken of the OAuth2 server', function () {
    it('stores the tokens of applications under their own type', async function (ctx) {
      await ctx.Model.default.saveToken(
        {
          accessToken: 'access',
          accessTokenExpiresAt: new Date(),
          refreshToken: 'refresh',
          refreshTokenExpiresAt: new Date(),
          scope: ['mcp'],
        },
        { id: 'client' },
        { _id: ctx.userId }
      )
      const doc = ctx.OauthAccessToken.create.firstCall.args[0]
      expect(doc.type).to.equal(ctx.Model.OAUTH_TOKEN_TYPE)
      expect(doc.type).not.to.equal('personal_access_token')
      expect(doc.accessToken).not.to.equal('access')
    })
  })
})
