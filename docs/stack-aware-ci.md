# CI for native GitHub pull request stacks

Use [GitHub's stack-aware CI guide](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/optimizing-ci-for-stacked-pull-requests) to identify the tip. The GitHub Actions payload uses `pull_request.stack.position == pull_request.stack.size`. The landing branch and its revision are in `stack.base.ref` and `stack.base.sha`. The ordinary PR base can be the previous layer's branch.

GitHub evaluates the existing required checks and reviews against the stack's landing branch for each layer. A maintainer can merge an eligible portion starting at the bottom. A skipped required job can satisfy its check. Consequently, keep every existing required build, test, scan, and review in place on each independently mergeable PR. A passing tip run never proves an earlier portion can safely land. [Stack merge behavior](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-stacked-pull-requests) · [Required check behavior](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## Shared action for optional work

Pin [the shared action](../.github/actions/stack-ci-context/action.yml) to a reviewed full commit SHA. It reads the Actions event locally on a runner with Bash and Node.js. It requests no API permissions.

```yaml
steps:
  - id: stack
    uses: Dockpipe-Industries/.github/.github/actions/stack-ci-context@REVIEWED_COMMIT_SHA
    continue-on-error: true

  - if: steps.stack.outputs.role != 'intermediate'
    run: ./scripts/generate-optional-report
```

The action reports `intermediate` or `tip` for usable native metadata on an open PR event. Standalone PRs, malformed or missing metadata, and other event types receive `full`. Callers should run their usual optional job when the output is missing. The action describes the triggering event snapshot. Changes to topology or to the base can make older snapshots stale.

Before adopting the action, verify that the optional work has no dependency from a required check, promotion, security scan, or review policy. Keep existing checkout and runner selection. When cancelling superseded optional runs, scope the concurrency group to the workflow and PR number so unrelated stacks and PRs cannot cancel one another. To roll back, remove the context step and restore the optional step's original condition.

### Verify a controlled queue candidate

The [candidate verifier](../.github/actions/verify-stack-merge-candidate/action.yml) is for a controlled benchmark whose approval ref is locked against update and deletion. Use the queue's merge-commit method, one commit per fixture layer, and check out the exact `merge_group` SHA with `fetch-depth: 0` before calling it.

The event base may be the preceding queue candidate. The verifier checks it against that candidate's first parent, then follows the queued merge history back to the live landing SHA and matches the ordered approved PR heads and tree.

A production caller still needs a trusted source of current stack approval and a queue protecting the landing branch. Before enabling any deferral, verify that every required test and scanning check reports on the queue candidate as well as the PR, and exercise an independent standalone control and a rejected prefix.

## Required qualification pilot

Prove the landing policy in an isolated pilot before proposing any reduction in required qualification. A required merge queue can test its actual candidate through `merge_group`, but native stacks can split across groups. Verify that a selected prefix, an older qualification result, or a split group cannot land without qualification of the actual candidate. Preserve repository-specific runner, security, review, and promotion requirements.

- Exercise a standalone PR and a four-layer stack. Compare equivalent changes and record full runs, job execution duration, platform, and outcome.
- Cover appending, removing and reordering layers, a middle-layer force push, cascading rebases, a changed tip, membership changes, unrelated concurrent stacks, trunk movement, conflicts, and failed or cancelled qualification.
- Bind evidence to the exact candidate revision and base revision. Use the [stacks REST API](https://docs.github.com/en/rest/pulls/stacks) for current ordered membership and head revisions. Verify the native event delivery and effective check behavior in the pilot.
- Keep checks and rulesets in place through the pilot. If the platform cannot enforce the policy natively, keep required qualification per prefix. An integration PR is a separate design that requires blocking its constituent PRs from landing independently.

[GitHub merge queues](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) · [Stack troubleshooting](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-stacked-pull-requests)
