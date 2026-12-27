export const destination = 'Ready for Release'

/** @typedef {{id:string, isArchived:boolean, project:{id:string}, fieldValueByName?:{name:string,updatedAt:string}}} ProjectItem */
/** @typedef {{id:string, title:string, closed:boolean, repositories:{nodes:{nameWithOwner:string}[]}, field?:{id:string, options:{id:string,name:string}[]}}} Board */
/** @typedef {{id:string, state:string, repository:{nameWithOwner:string,isArchived:boolean}, projectItems:{nodes:ProjectItem[]}}} Story */

/**
 * Prefer existing product board membership. Only enroll an unassigned story
 * when its repository has exactly one linked product board.
 * @param {Story | null} issue
 * @param {Board[]} boards
 * @param {string} mergedAt ISO time of the newest matching merge
 */
export function planChanges(issue, boards, mergedAt) {
  const changes = []
  if (
    issue?.state !== 'OPEN' ||
    issue.repository.isArchived ||
    !issue.repository.nameWithOwner.startsWith('Dockpipe-Industries/')
  )
    return { changes, unmatched: false }

  const items = issue.projectItems.nodes
  const eligible = boards.filter(
    (board) =>
      !board.closed &&
      board.title.endsWith(' — Product Development') &&
      board.field?.options?.some((option) => option.name === destination),
  )
  const existing = eligible.filter((board) => items.some((item) => item.project.id === board.id))
  const selected = existing.length
    ? existing
    : eligible.filter((board) =>
        board.repositories.nodes.some((repo) => repo.nameWithOwner === issue.repository.nameWithOwner),
      )
  if (!selected.length || (!existing.length && selected.length > 1))
    return { changes, unmatched: true }

  for (const board of selected) {
    const item = items.find((candidate) => candidate.project.id === board.id)
    const status = item?.fieldValueByName
    if (item?.isArchived || status?.name === 'Closed' || status?.name === destination)
      continue
    if (status && Date.parse(status.updatedAt) > Date.parse(mergedAt))
      continue
    changes.push({ board, item })
  }
  return { changes, unmatched: false }
}

/** Add a missing row if needed, then verify GitHub returned the requested status. */
export function promote(graphql, issue, board, item) {
  let itemId = item?.id
  if (!itemId) {
    const result = graphql(
      `
        mutation ($input: AddProjectV2ItemByIdInput!) {
          addProjectV2ItemById(input: $input) {
            item {
              id
            }
          }
        }
      `,
      { input: { projectId: board.id, contentId: issue.id } },
    )
    itemId = result.addProjectV2ItemById.item.id
  }
  const option = board.field.options.find((value) => value.name === destination)
  const result = graphql(
    `
      mutation ($input: UpdateProjectV2ItemFieldValueInput!) {
        updateProjectV2ItemFieldValue(input: $input) {
          projectV2Item {
            fieldValueByName(name: "Status") {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
              }
            }
          }
        }
      }
    `,
    {
      input: {
        projectId: board.id,
        itemId,
        fieldId: board.field.id,
        value: { singleSelectOptionId: option.id },
      },
    },
  )
  if (result.updateProjectV2ItemFieldValue.projectV2Item.fieldValueByName?.name !== destination)
    throw Error('GitHub did not confirm the new status')
}
