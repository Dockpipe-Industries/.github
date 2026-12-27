import test from 'node:test'
import assert from 'node:assert/strict'
import { destination, planChanges, promote } from './projects.mjs'

const repository = { nameWithOwner: 'Dockpipe-Industries/pipelang', isArchived: false }
const board = {
  id: 'project',
  title: 'PipeLang — Product Development',
  closed: false,
  repositories: { nodes: [repository] },
  field: { id: 'status', options: [{ id: 'release', name: destination }] },
}
const mergedAt = '2026-12-26T12:00:00Z'
const issue = { id: 'issue', state: 'OPEN', repository, projectItems: { nodes: [] } }
const item = {
  id: 'row',
  project: { id: board.id },
  isArchived: false,
  fieldValueByName: { name: 'In Development', updatedAt: '2026-12-25T11:00:00Z' },
}

function existingItem(overrides) {
  return { ...issue, projectItems: { nodes: [{ ...item, ...overrides }] } }
}

test('moves an existing story only on its product board', () => {
  const roadmap = { ...board, id: 'roadmap', title: 'Company Roadmap' }
  const result = planChanges(existingItem(), [board, roadmap], mergedAt)
  assert.deepEqual(result.changes, [{ board, item }])
})

test('adds a missing story only to a unique linked board', () => {
  assert.deepEqual(planChanges(issue, [board], mergedAt).changes, [{ board, item: undefined }])
  for (const choices of [
    [],
    [board, { ...board, id: 'other' }],
    [{ ...board, closed: true }],
    [{ ...board, field: null }],
  ]) {
    assert.deepEqual(planChanges(issue, choices, mergedAt), { changes: [], unmatched: true })
  }
})

test('preserves archived, closed, already ready and manually revised statuses', () => {
  const cases = [
    null,
    { ...issue, state: 'CLOSED' },
    { ...issue, repository: { ...repository, isArchived: true } },
    { ...issue, repository: { nameWithOwner: 'other/pipelang' } },
    existingItem({ isArchived: true }),
    existingItem({ fieldValueByName: { name: 'Closed' } }),
    existingItem({ fieldValueByName: { name: destination } }),
    existingItem({ fieldValueByName: { name: 'In Testing', updatedAt: '2026-12-26T12:01:00Z' } }),
  ]
  for (const candidate of cases)
    assert.deepEqual(planChanges(candidate, [board], mergedAt).changes, [])
})

test('sets only the selected status and verifies the response', () => {
  const calls = []
  function graphql(query, { input }) {
    calls.push(input)
    if (query.includes('addProjectV2ItemById'))
      return { addProjectV2ItemById: { item } }

    return {
      updateProjectV2ItemFieldValue: {
        projectV2Item: { fieldValueByName: { name: destination } },
      },
    }
  }

  promote(graphql, issue, board, undefined)
  const statusInput = {
    projectId: board.id,
    itemId: item.id,
    fieldId: board.field.id,
    value: { singleSelectOptionId: 'release' },
  }
  assert.deepEqual(calls, [{ projectId: board.id, contentId: issue.id }, statusInput])

  calls.length = 0
  promote(graphql, issue, board, item)
  assert.deepEqual(calls, [statusInput])
})

test('fails when a write returns the old status', () => {
  const unchanged = () => ({ updateProjectV2ItemFieldValue: { projectV2Item: item } })
  assert.throws(() => promote(unchanged, issue, board, item), /did not confirm/)
})
