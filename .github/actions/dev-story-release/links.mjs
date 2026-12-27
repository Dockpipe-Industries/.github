const marker =
  /^(?:[-*]\s+)?(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?|refs?|linked (?:issues?|stories)|stories|story|issues?)\s*:?\s+/i
const reference = /^(?:(?:https:\/\/github\.com\/)?([\w.-]+\/[\w.-]+))?(?:#|\/issues\/)([1-9]\d*)\b/i

/** @typedef {{repo:string, title:string, body:string|null, mergedAt:string, lastEditedAt?:string, headRefName:string, baseRefName:string, linked:{number:number,repository:{nameWithOwner:string}}[]}} Pull */

/** Read explicit issue links, leaving incidental prose and quoted examples alone.
 * @param {Pull} pull
 */
export function links(pull) {
  const targets = new Set(
    pull.linked.map((issue) => issue.repository.nameWithOwner + '#' + issue.number),
  )
  if (pull.lastEditedAt && Date.parse(pull.lastEditedAt) > Date.parse(pull.mergedAt))
    return [...targets].filter((target) => sameOwner(target, pull))

  const body = (pull.body || '').replace(/<!--[\s\S]*?(?:-->|$)/g, '')
  let fence = ''
  for (const line of [pull.title, ...body.split('\n')]) {
    const delimiter = line.trim().match(/^(\x60{3,}|~{3,})/)
    if (delimiter) {
      if (!fence) {
        fence = delimiter[1]
      } else if (delimiter[1].startsWith(fence)) {
        fence = ''
      }
      continue
    }
    if (fence || /^(\t| {4})/.test(line))
      continue

    let remaining = line.trim().replace(/\*\*/g, '')
    if (!marker.test(remaining))
      continue

    while (remaining) {
      const label = remaining.match(marker)
      if (label)
        remaining = remaining.slice(label[0].length)

      const match = remaining.match(reference)
      if (!match)
        break

      targets.add((match[1] || pull.repo) + '#' + match[2])
      remaining = remaining.slice(match[0].length)
      const separator = remaining.match(/^(?:\s*,\s*(?:and\s+)?|\s+and\s+|\s+|;\s*)/i)
      if (!separator)
        break
      remaining = remaining.slice(separator[0].length)
    }
  }
  return [...targets].filter((target) => sameOwner(target, pull))
}

function sameOwner(target, pull) {
  return target.split('/')[0].toLowerCase() === pull.repo.split('/')[0].toLowerCase()
}

/** Upper stack layers need both a chain to dev and a reachable merge commit.
 * @param {Pull} pull
 * @param {Pull[]} group
 * @param {(candidate:Pull) => boolean} isOnDev
 */
export function landed(pull, group, isOnDev) {
  if (pull.baseRefName === 'dev')
    return true

  const visited = new Set()
  let current = pull
  while (current.baseRefName !== 'dev') {
    if (visited.has(current))
      return false
    visited.add(current)
    current = group.find(
      (candidate) =>
        candidate.repo === pull.repo &&
        candidate.mergedAt === pull.mergedAt &&
        candidate.headRefName === current.baseRefName,
    )
    if (!current)
      return false
  }
  return isOnDev(pull)
}
