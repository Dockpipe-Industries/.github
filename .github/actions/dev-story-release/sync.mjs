import { execFileSync } from 'node:child_process'
import { links, landed } from './links.mjs'
import { planChanges, promote } from './projects.mjs'

const apply =
  process.env.GITHUB_ACTIONS === 'true' &&
  process.env.GITHUB_REPOSITORY === 'Dockpipe-Industries/.github' &&
  process.env.GITHUB_REF === 'refs/heads/main' &&
  process.env.GITHUB_EVENT_NAME === 'schedule'

/** Keep private repository paths, GraphQL payloads and CLI errors out of public run logs. */
function api(path, payload) {
  const args = ['api', '--hostname', 'github.com', path]
  if (payload)
    args.push('--input', '-')
  try {
    const output = execFileSync('gh', args, {
      input: JSON.stringify(payload),
      stdio: 'pipe',
      maxBuffer: 16777216,
      timeout: 60000,
      encoding: 'utf8',
    })
    return JSON.parse(output)
  } catch {
    throw Error('GitHub request failed. Check installation permissions and API limits.')
  }
}

function graphql(query, variables = {}) {
  const result = api('graphql', { query, variables })
  if (result.errors)
    throw Error('Incomplete GitHub response')
  return result.data
}

function mergedSince(start, end) {
  const query = 'org:Dockpipe-Industries is:pr is:merged merged:' + start + '..' + end
  const pulls = []
  let cursor = null
  do {
    const { search } = graphql(
      `
        query ($query: String!, $cursor: String) {
          search(query: $query, type: ISSUE, first: 50, after: $cursor) {
            issueCount
            pageInfo {
              hasNextPage
              endCursor
            }
            nodes {
              ... on PullRequest {
                number
                title
                body
                mergedAt
                lastEditedAt
                baseRefName
                headRefName
                repository {
                  nameWithOwner
                  isArchived
                }
                mergeCommit {
                  oid
                }
                closingIssuesReferences(first: 100) {
                  pageInfo {
                    hasNextPage
                  }
                  nodes {
                    number
                    repository {
                      nameWithOwner
                    }
                  }
                }
              }
            }
          }
        }
      `,
      { query, cursor },
    )
    if (search.issueCount > 1000)
      throw Error('Split the catch-up period before advancing the checkpoint')
    for (const item of search.nodes) {
      if (
        !item?.mergedAt ||
        item.repository.isArchived ||
        !item.repository.nameWithOwner.startsWith('Dockpipe-Industries/')
      )
        continue
      if (item.closingIssuesReferences.pageInfo.hasNextPage)
        throw Error('More than 100 issue links for PR ' + item.number)
      pulls.push({
        ...item,
        repo: item.repository.nameWithOwner,
        linked: item.closingIssuesReferences.nodes,
      })
    }
    cursor = search.pageInfo.hasNextPage ? search.pageInfo.endCursor : null
  } while (cursor)
  return pulls
}

function onDev(pull) {
  if (!pull.mergeCommit)
    return false
  const comparison = api('repos/' + pull.repo + '/compare/' + pull.mergeCommit.oid + '...dev?per_page=1')
  return ['ahead', 'identical'].includes(comparison.status)
}

function projectBoards() {
  const data = graphql(`
    {
      organization(login: "Dockpipe-Industries") {
        projectsV2(first: 100) {
          pageInfo {
            hasNextPage
          }
          nodes {
            id
            title
            closed
            repositories(first: 100) {
              nodes {
                nameWithOwner
              }
            }
            field(name: "Status") {
              ... on ProjectV2SingleSelectField {
                id
                options {
                  id
                  name
                }
              }
            }
          }
        }
      }
    }
  `)
  const projects = data.organization.projectsV2
  if (projects.pageInfo.hasNextPage)
    throw Error('Project inventory exceeds one page')
  return projects.nodes
}

function findIssue(target) {
  const [repo, number] = target.split('#')
  const [owner, name] = repo.split('/')
  const data = graphql(
    `
      query ($owner: String!, $name: String!, $number: Int!) {
        repository(owner: $owner, name: $name) {
          issueOrPullRequest(number: $number) {
            ... on Issue {
              id
              state
              repository {
                nameWithOwner
                isArchived
              }
              projectItems(first: 100, includeArchived: true) {
                nodes {
                  id
                  isArchived
                  project {
                    id
                  }
                  fieldValueByName(name: "Status") {
                    ... on ProjectV2ItemFieldSingleSelectValue {
                      name
                      updatedAt
                    }
                  }
                }
              }
            }
          }
        }
      }
    `,
    { owner, name, number: Number(number) },
  )
  return data.repository.issueOrPullRequest
}

const now = Date.now()
const previous = process.env.PREVIOUS_RUN ? Date.parse(process.env.PREVIOUS_RUN) : now
// Overlap protects against indexing delay. Status timestamps protect subsequent manual edits.
const start = new Date(previous - 3600000)
const pulls = mergedSince(start.toISOString(), new Date(now).toISOString())
const targets = new Map()
for (const pull of pulls) {
  if (!landed(pull, pulls, onDev))
    continue

  for (const target of links(pull)) {
    if (!targets.has(target) || pull.mergedAt > targets.get(target))
      targets.set(target, pull.mergedAt)
  }
}

const boards = targets.size ? projectBoards() : []
let changes = 0
let unmatched = 0
let failures = 0
for (const [target, mergedAt] of targets) {
  try {
    const issue = findIssue(target)
    const plan = planChanges(issue, boards, mergedAt)
    if (plan.unmatched)
      unmatched++
    for (const { board, item } of plan.changes) {
      if (apply)
        promote(graphql, issue, board, item)
      changes++
    }
  } catch {
    failures++
  }
}
console.log(apply ? 'Scheduled update' : 'Read-only preview', {
  merges: pulls.length,
  stories: targets.size,
  changes,
  unmatched,
  failures,
})
if (unmatched)
  console.warn('::warning::Some stories have no unambiguous release board.')
if (failures)
  throw Error('Story reconciliation was incomplete. The next scheduled run will retry.')
