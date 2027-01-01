# DockPipe Industries organization repository

This repository is the home for reusable GitHub Actions workflows and shared
organization files. The [organization profile](profile/README.md) introduces
DockPipe Industries, and the [security policy](SECURITY.md) explains how to
report a vulnerability.

## Repository setup skill

Use [dpi-repository-setup](.agents/skills/dpi-repository-setup/SKILL.md) to
interview a project owner and plan a repository and backlog using the
organization's delivery and security standards. Install the portable
`dockpipe-repository-setup` skill from the
[DockPipe skills package](https://github.com/Dockpipe-Industries/dockpipe-packages/tree/dev/packages/dockpipe-skills)
alongside it. The profile supplies policy and the shared skill runs the interview.

## Organization project automation

[Dev story release](docs/dev-story-release.md) moves linked stories to Ready for
Release after their pull requests land in `dev`. It runs centrally on `main`.

## Reusable pipeline assets

Store organization-owned workflows that other repositories call in
[`.github/workflows/`](.github/workflows/). Each consuming repository owns its
caller, event triggers, permissions, and branch protection. GitHub runs the
shared workflow in the caller's repository context. Consumers pin the shared
workflow to a reviewed full commit SHA so each repository can adopt updates on
its own schedule.

### GitHub PR stack title advisory

- **Reusable workflow:** [`github-pr-stack-title.yml`](.github/workflows/github-pr-stack-title.yml)
  takes an open stack member's PR number. It reads GitHub's native stack and
  warns when an open layer's title differs from its position, stack size, or
  landing branch. It uses read-only pull request access.
  Private repositories in this organization run the advisory on
  `dockpipe-linux-x64` with Bash, curl and jq. Other callers use
  `ubuntu-latest`. The advisory does not check out caller code.
- **Caller example:** [`check-pr-stack-title.yml`](.github/workflows/check-pr-stack-title.yml)
  shows the PR triggers and manual dispatch input. In another repository, use
  this job reference and replace the SHA when adopting a reviewed update.

  ```yaml
  jobs:
    stack-title:
      permissions:
        pull-requests: read
      uses: Dockpipe-Industries/.github/.github/workflows/github-pr-stack-title.yml@92b6997aa04327ded2b534d3f5bde96b458befd4
      with:
        pr_number: ${{ inputs.pr_number || github.event.pull_request.number }}
  ```

  Copy the event configuration from the caller example if you want the same
  automatic and manual triggers. Manual dispatch becomes available when the
  caller is present on the consuming repository's default branch.

The advisory is a deterministic Actions check. The
[`dorkpipe-pr-stacks` skill](https://github.com/Dockpipe-Industries/dorkpipe/tree/67efed78ef0daf09a79490d6a5128b757d568257/packages/dorkpipe/resolvers/dorkpipe/assets/skills/dorkpipe-pr-stacks)
lives in DorkPipe and guides coding assistants through stack review across
providers. [`AGENTS.md`](AGENTS.md) gives coding assistants guidance when
working in this repository.

### Stack context for optional CI

The [stack context action](.github/actions/stack-ci-context/action.yml) classifies
GitHub's native PR event for optional work. See the [CI guide](docs/stack-aware-ci.md)
for the caller, rollback, and prerequisites for changing required qualification.

### Source language policy

Call [source-languages.yml](.github/workflows/source-languages.yml) from a job
with read-only contents access. Replace the placeholder with the reviewed
40-character commit before use.

```yaml
jobs:
  languages:
    permissions:
      contents: read
    uses: Dockpipe-Industries/.github/.github/workflows/source-languages.yml@<commit>
    with:
      allowed-languages: PipeLang, PipeView
```

Use comma-separated, case-insensitive programming language names from
[GitHub Linguist](https://github.com/github-linguist/linguist/blob/ebda35ed17a8c60935e25f0a9845507b1417e479/lib/linguist/languages.yml)
or PipeLang and PipeView. For example, use `Go, TypeScript` for a mixed
repository. Unknown names fail the job. No secrets or caller code execution
are needed.

The check examines all tracked paths. Exact filenames take precedence over
extensions. A shared extension passes if any matching language is allowed.
Markdown, JSON, YAML, XML, TXT and CSV extensions are reserved for data and
documentation. Unknown files pass. This naming check cannot detect disguised
source, embedded code or arbitrary extensionless scripts.

### Repository file policy

Use [repository-files.yml](.github/workflows/repository-files.yml) independently
or alongside the language check. Enable one or more checks. Booleans default
to false and a zero size limit disables size checks. The example uses 10 MiB.

```yaml
jobs:
  files:
    permissions:
      contents: read
    uses: Dockpipe-Industries/.github/.github/workflows/repository-files.yml@<commit>
    with:
      block-binaries: true
      block-vendored-dependencies: true
      block-archives: true
      max-file-bytes: 10485760
```

The workflow checks the current Git tree. Size is the Git blob size in bytes,
so a file exactly at the limit passes. It reads up to 512 bytes of each regular
file for known signatures and checks extensions. ZIP-based office documents
also count as archives. It never unpacks archives or follows symlinks.
Dependency checks recognize conventional directories such as `vendor/`,
`node_modules/` and `third_party/`, leaving first-party `packages/` alone.
The checks cannot identify arbitrary copied source, external LFS payloads,
submodule contents or every binary format.
