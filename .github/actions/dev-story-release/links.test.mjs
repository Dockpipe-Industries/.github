import test from 'node:test'
import assert from 'node:assert/strict'
import { links, landed } from './links.mjs'

const base = {
  repo: 'Dockpipe-Industries/pipelang',
  linked: [],
  title: 'Add a feature',
  baseRefName: 'dev',
  headRefName: 'feature',
  mergedAt: '2026-12-26T20:50:33Z',
}

test('combines explicit links and manual GitHub links without duplication', () => {
  const linked = [{ repository: { nameWithOwner: base.repo }, number: 12 }]
  const body = 'Closes #12, #13 and #14. Related to #2.\nRefs #15. Part of #16.'
  assert.deepEqual(
    links({ ...base, linked, body }),
    [12, 13, 14, 15].map((number) => base.repo + '#' + number),
  )
})

test('accepts qualified issue links within the same owner only', () => {
  const body = 'Fixes https://github.com/Dockpipe-Industries/dockpipe/issues/20\nResolves other/repo#3'
  assert.deepEqual(links({ ...base, body }), ['Dockpipe-Industries/dockpipe#20'])
})

test('ignores quotations, examples and incidental mentions', () => {
  const body = '> Closes #1\n~~~\nFixes #2\n~~~\n<!-- Refs #3 -->\nSee #4\nSupports #5'
  assert.deepEqual(links({ ...base, body }), [])
})

test('excludes independent merges into master or feature branches', () => {
  assert.equal(
    landed(base, [], () => false),
    true,
  )
  for (const branch of ['master', 'feature', 'release/dev'])
    assert.equal(
      landed({ ...base, baseRefName: branch }, [], () => true),
      false,
    )
})

test('requires a same-repository stack reaching dev and commit ancestry', () => {
  const upper = { ...base, baseRefName: 'feature', headRefName: 'second' }
  assert.equal(
    landed(upper, [base], () => true),
    true,
  )
  assert.equal(
    landed(upper, [base], () => false),
    false,
  )
  assert.equal(
    landed(upper, [{ ...base, repo: 'another/repo' }], () => true),
    false,
  )
  assert.equal(
    landed(upper, [{ ...base, mergedAt: 'earlier' }], () => true),
    false,
  )
})

test('does not interpret edited text after merge as a fresh story link', () => {
  const edited = { ...base, body: 'Fixes #99', lastEditedAt: '2026-12-27T10:00:00Z' }
  assert.deepEqual(links(edited), [])
})
