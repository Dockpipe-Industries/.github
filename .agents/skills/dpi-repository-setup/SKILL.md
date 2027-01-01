---
name: dpi-repository-setup
description: Interview the project owner about a new Dockpipe Industries repository, its delivery plan, epics and stories. Extend dockpipe-repository-setup with fixed organization security, CI, architecture and agent guidance. Use for Dockpipe-Industries kickoffs and explicitly requested alignment audits.
---

# Dockpipe Industries repository profile

Load the installed `dockpipe-repository-setup` skill by name and read its
SKILL.md before doing work. In the local skills root it is the sibling
`../dockpipe-repository-setup/SKILL.md`. If missing, locate it through the
trusted dockpipe-skills export. Explain the missing dependency if unavailable.
Use its interview, execution and verification steps once with the following
profile. Keep this organization profile separate from the portable skill archive.

## Interview the product owner

Start with a concrete question like “What should someone be able to do in
the first demo? I recommend one end-to-end workflow because it exposes SDK
and integration gaps before we build out the UI.” Ask only about open choices.
Adapt to the answer. Prefer a couple of decisions per round and let the user
supply a different choice.

- Confirm the product name and slug, standalone behavior, users, first demo
  and eventual scope. Default owner is Dockpipe-Industries on GitHub. Check
  that the actual target matches. Never redirect another owner's project here.
- For new open-source work recommend Apache-2.0 and a public repository,
  explaining reuse and disclosure. Confirm unresolved visibility and licensing.
  Keep private work private. Never assume publishing rights from the profile.
- For an app recommend native PipeLang, PipeView and PipeKit with the same
  application running independently and through an optional DockPipe package.
  Ask which surfaces matter. For TestPipe-style integration discuss a native
  tab, widgets, full-screen dashboards and shared session ownership. Ask about
  hardware, supported targets and operator control when relevant.
- Recommend a GitHub epic with ordered, linked sub-issues and stable product
  codes for one product. Ask how to group milestones, what can ship separately,
  where the hardest proof lies and how much to publish now. Offer one example
  with a realistic failure test. Keep later phases in scope for a full epic.
- State the fixed baseline below briefly. Do not ask whether to disable it.
  Confirm only unresolved external actions. Apply the shared skill's scope
  rules for planning, local changes, creation, issue batches and publication.

## Fixed baseline

Apply these constraints to new Dockpipe-Industries projects. Preserve existing
repository conventions during audits and flag any differences.
If a control is unavailable, report the specific gap and continue independent
work. Never silently downgrade policy, purchase an add-on, add a bypass or
change the reference repository. A conflict calls for an explicit policy
decision outside the routine interview.

**Governance.** For new repositories use master as default with protected dev, staging and master.
Feature branches use codex/ and target dev through draft PRs. Promote dev
to staging to master. Inspect the current public PipeLang repository's live
rulesets and branch-effective rules before adapting them. Preserve deletion
and force-push protection, PR review and thread resolution, stale review
dismissal, strict up-to-date checks and the tested dev merge queue. Verify
no unapproved bypasses. Never copy rule IDs or reuse an unrelated app identity.

**Default dev merge queue.** Include the queue in every new repository plan
without an opt-in question. During authorized hosted setup, configure it even
when the repository starts without a queue. Keep audits read-only.

1. Verify every required check runs under its exact name and integration on
   both PRs and `merge_group` with `checks_requested`. Fix missing triggers
   before enforcement so queued candidates can pass.
2. Inspect effective rules for `dev`, including inherited rules. Reuse an
   equivalent active queue. If absent, create a separate active branch ruleset
   with only the `merge_queue` rule targeting `refs/heads/dev`, no bypass
   actors and the current PipeLang dev queue parameters. Preserve other
   protections. Report conflicting rules instead of stacking duplicate queues.
3. Read back the effective rule and compare its parameters with PipeLang.
   Record the ruleset and verification result. If access or plan limits block
   setup, report the exact gap and leave setup incomplete. Keep existing checks
   enforced. Queue configuration grants no permission to enqueue a PR.
4. On the first authorized enqueue, verify required checks on the merge-group
   SHA. Until then, distinguish configuration from a tested queue run.

**CI and security.** Require real test and test-windows checks, plus CodeQL
(Actions) and CodeQL (C/C++) where applicable. For a different stack identify
equivalent real analysis before selecting checks. Do not produce dummy green
jobs. Handle pull requests and merge_group checks_requested. Give ordinary
push results distinct names. Confirm checks come from the intended integration.
Check effective permissions and rules, not only legacy branch protection.

Pin external actions to full commit digests and verify tool downloads against
locks. Use read-only workflow defaults, narrow job permissions, no Actions
PR approval, no persisted checkout credentials and no privileged untrusted
PR execution. Include SECURITY.md, private reporting, vulnerability alerts,
Dependabot security fixes and weekly dependency updates targeting dev, secret
scanning and push protection, and scheduled, PR and merge-candidate analysis.
Compare live PipeLang and DockPipe security settings. Use included features.
Flag unavailable protection before exposing code, particularly for private
repositories. Check that workflows registered, ran on the intended SHA and
produced the exact statuses required. Never weaken protections to unblock CI.

**Delivery.** Use the exact locked DockPipe CLI and repository workflows for
build, check, test and candidate packaging. Mirror the applicable live PipeLang
matrix. For native desktop software cover Linux and Windows x64 and ARM64
plus macOS ARM64 on dev, with Intel Mac added for full qualification on staging
and master. Validate native execution separately from cross-compilation.
Qualify installed artifacts outside the source tree. Report device and simulator
evidence separately. Candidate staging never implies a release.

**Ownership.** Keep application behavior in the product. Look for existing
libraries first. New reusable library capabilities normally belong in
pipelang-packages. Compiler, interop and runtime gaps belong in pipelang.
Track and independently qualify upstream dependencies before consuming
published pinned versions. No committed local overrides or sibling checkout
dependencies. Keep DockPipe wrappers thin and native host support generic.
Never turn a consumer application into a library by default.

**Guidance and planning.** Require a concise AGENTS.md, schema-versioned
docs/agents/index.yaml, focused ownership and validation guides, relevant
task guides and a working route check. Map every planned story code to one
primary route. Check missing files, duplicates and gaps. Include positive,
negative, cancellation and recovery evidence as appropriate. Use linked
upstream work for shared capabilities. Keep public guidance free of private
profile paths, internal session details and operator credentials.
