import mongoose from "../../../../app/src/infrastructure/Mongoose.mjs"

const { Schema } = mongoose
const { ObjectId } = Schema

export const GitHubSyncProjectStatesSchema = new Schema(
  {
    projectId: { type: ObjectId, ref: 'Project', required: true, unique: true },
    repoFullName: { type: String, required: true },
    // the user-defined server this project is linked to (server id
    // `${url}` or `${url}:${username}`); null/undefined = the admin-configured
    // server (OAuth-linked)
    serverId: { type: String, default: null },
    // the web URL of the server the project is linked to;
    // null/undefined = the admin-configured server
    serverUrl: { type: String, default: null },
    defaultBranchName: { type: String, default: null },
    mergeStatus: { type: String, enum: ['clean', 'conflict', 'diverged'], default: 'clean' },
    lastSyncCommit: { type: String, default: null },
    lastSyncVersion: { type: Number, default: null },
    unmergedBranchName: { type: String, default: null },
    unmergedBranchHead: { type: String, default: null },
    conflictVersion: { type: Number, default: null },
  },
  { collection: 'githubSyncProjectStates', minimize: false }
)

export const GitHubSyncProjectStates = mongoose.model(
  'GitHubSyncProjectStates',
  GitHubSyncProjectStatesSchema,
)
