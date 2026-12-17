import { zz } from '../../../../app/src/infrastructure/Validation.mjs'
import AuthorizationManager from '../../../../app/src/Features/Authorization/AuthorizationManager.mjs'
import ProjectGetter from '../../../../app/src/Features/Project/ProjectGetter.mjs'
import ProjectHelper from '../../../../app/src/Features/Project/ProjectHelper.mjs'
import { checkAccess, rateLimit, rateLimiters, text } from './McpUtils.mjs'

// The groups of findAllUsersProjects, as the access column of the project
// list names them
const ACCESS_LEVELS = {
  owned: 'owner',
  readAndWrite: 'readAndWrite',
  review: 'review',
  readOnly: 'readOnly',
  tokenReadAndWrite: 'readAndWrite',
  tokenReadOnly: 'readOnly',
}

// The tools of the server of a user (/mcp): list_projects, and every tool of
// the project server with a project_id in front of its own arguments. They
// come with their rate limit, the project tools count by project
export function buildUserTools({ userId, ip }, buildTools) {
  const tools = {
    list_projects: {
      description:
        'List the Overleaf projects the user can open, most recently ' +
        'updated first, with their id, name, access level and last update. ' +
        'Every other tool takes the id of one of them as project_id.',
      handler: rateLimit(rateLimiters.listProjects, userId, async () => {
        const groups = await ProjectGetter.promises.findAllUsersProjects(
          userId,
          'name lastUpdated archived trashed'
        )
        const projects = []
        for (const [group, accessLevel] of Object.entries(ACCESS_LEVELS)) {
          for (const project of groups[group] || []) {
            // as the project list, which shows neither by default
            if (
              ProjectHelper.isArchived(project, userId) ||
              ProjectHelper.isTrashed(project, userId)
            ) {
              continue
            }
            projects.push({
              id: project._id.toString(),
              name: project.name,
              accessLevel,
              lastUpdated: project.lastUpdated,
            })
          }
        }
        projects.sort((a, b) => b.lastUpdated - a.lastUpdated)
        return text(projects)
      }),
    },
  }

  // Names, descriptions and schemas do not depend on the project
  for (const [name, { rateLimiter, handler, inputSchema, ...config }] of Object.entries(buildTools({ userId, ip }))) {
    tools[name] = {
      ...config,
      inputSchema: {
        project_id: zz
          .objectId()
          .describe('The id of the project, from list_projects.'),
        ...inputSchema,
      },
      handler: async ({ project_id: projectId, ...args }, extra) => {
        // What the route of the project server checks
        await checkAccess(
          AuthorizationManager.promises.canUserReadProject,
          userId,
          projectId,
          'You cannot open this project, or it does not exist'
        )
        // The tool of the project server, with its checks and its rate limit:
        // both servers count together
        const tool = buildTools({ userId, projectId, ip })[name]
        const limited = rateLimit(
          tool.rateLimiter,
          `${projectId}:${userId}`,
          tool.handler
        )
        // The MCP SDK passes arguments only to the tools with an input schema
        return inputSchema ? await limited(args, extra) : await limited(extra)
      },
    }
  }
  return tools
}
