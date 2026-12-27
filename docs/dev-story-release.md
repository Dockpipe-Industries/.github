# Move linked stories to Ready for Release

[Dev story release](../.github/workflows/dev-story-release.yml) runs centrally
from the organization repository's `main` branch. It checks for merges across
Dockpipe-Industries every ten minutes. Scheduling and search indexing can
delay a change. The first run looks back one hour. Later runs start an hour
before the last successful scheduled run to catch up after delays or failures.
Manual dispatch on `main` previews the same work with read-only access.
Pull requests run offline tests without receiving an app token.

## Link the story

Use GitHub's Development link or start a line in the PR description with
`Closes #123`, `Fixes #123`, `Resolves #123`, `Refs #123` or `Story: #123`.
Explicit references can also name another repository within this organization.
Use a comma-separated list for multiple stories. Use ordinary prose for
dependencies and related work. The workflow ignores quoted examples, fenced
code and PR text edited after merge. A reference must describe work ready to
ship when the PR lands.

The base branch must be `dev`. For a stack, an upper layer must have the same
merge timestamp as a chain of PRs leading to `dev`, and its merge commit must
be reachable from `dev`. A standalone merge into another branch is ignored.

## Board setup

Use an active organization project whose title ends in ` — Product Development`
with a `Status` option named `Ready for Release`. Existing membership takes
priority. To handle stories missing from a board, link their repository to
exactly one eligible project. An ambiguous or missing destination produces
a warning. The company roadmap is outside this workflow.

The workflow updates open issues and skips archived rows, closed statuses,
stories already ready for release and statuses changed after the merge.
It never closes or reopens an issue. GitHub's own closing keywords can close
issues on default-branch merges. Use `Refs` when `dev` is the default branch
and the story should stay open.

## Operations

The private DPI Dev Story Release app uses GitHub Actions workload federation.
Trust is limited to this repository's `.github/workflows/dev-story-release.yml`
on `main` for schedule and workflow dispatch. The app reads repository contents,
metadata, issues and pull requests. Its only write permission is organization
Projects. The client ID is public. No private key or personal token is required.
Keep the trust policy aligned with any workflow path or default branch change.

The public run summary contains counts only. On a failure, check the installation
and API limits, then run a manual preview. Failed updates retry on the next
schedule. A search exceeding 1,000 results or an inventory over 100 projects
requires operator intervention. Disable the workflow to stop future writes.
Review existing story statuses before undoing any past update.

Run the offline checks with `node --test .github/actions/dev-story-release/*.test.mjs`.
For a local read-only preview, sign in with GitHub CLI and run
`node .github/actions/dev-story-release/sync.mjs` outside Actions.
