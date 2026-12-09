import mongoose from "../../../../app/src/infrastructure/Mongoose.mjs"

const { Schema } = mongoose
const { ObjectId } = Schema

// Git servers a user has registered themselves, authenticated with a personal
// access token. One document per user holding the list of servers; the PAT of
// each server is stored encrypted (AccessTokenEncryptor, same cipher as the
// OAuth credentials in gitlabSyncUserCredentials).
export const GitLabSyncUserServersSchema = new Schema(
  {
    userId: { type: ObjectId, ref: 'User', required: true, unique: true },
    servers: {
      type: [
        {
          // stable identifier: `${url}:${username}`, echoed back by the
          // frontend when removing a server
          id: { type: String, required: true },
          url: { type: String, required: true },
          username: { type: String, default: null },
          patEncrypted: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { collection: 'gitlabSyncUserServers', minimize: false }
)

export const GitLabSyncUserServers = mongoose.model(
  'GitLabSyncUserServers',
  GitLabSyncUserServersSchema
)
