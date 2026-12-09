#!/usr/bin/env bash
set -euo pipefail

fixture_dir=.github/stack-ci-pilot/fixtures
approved_ref=refs/remotes/origin/codex/stack-ci-pilot-approved

check_fixture() {
  local path=$1
  local expected=$2

  [[ "$(cat "$path")" == "$expected" ]]
}

check_stack_fixtures() {
  local layer
  for layer in 1 2 3 4; do
    check_fixture "$fixture_dir/layer-$layer" "pilot-layer-$layer"
  done
}

if [[ "$GITHUB_EVENT_NAME" == "merge_group" ]]; then
  approved_base=$(git rev-parse "$approved_ref~4")
  approved_tree=$(git rev-parse "$approved_ref^{tree}")
  actual_sha=$(git rev-parse HEAD)
  actual_tree=$(git rev-parse HEAD^{tree})

  {
    printf 'Candidate SHA `%s`\n\n' "$actual_sha"
    printf 'Event candidate SHA `%s`\n\n' "$CANDIDATE_SHA"
    printf 'Event base SHA `%s`\n\n' "$CANDIDATE_BASE"
    printf 'Approved base SHA `%s`\n\n' "$approved_base"
    printf 'Candidate tree `%s`\n\n' "$actual_tree"
    printf 'Approved tree `%s`\n\n' "$approved_tree"
  } | tee -a "$GITHUB_STEP_SUMMARY"

  if [[ "$actual_sha" != "$CANDIDATE_SHA" || "$CANDIDATE_BASE" != "$approved_base" ]]; then
    echo '::error::The candidate checkout or landing base does not match.'
    exit 1
  fi

  if [[ "$actual_tree" != "$approved_tree" ]]; then
    echo '::error::This candidate does not contain the exact approved four-layer tree.'
    exit 1
  fi

  check_stack_fixtures
  echo 'Passed full stack qualification on the exact provider candidate.' | tee -a "$GITHUB_STEP_SUMMARY"
  exit 0
fi

case "$STACK_ROLE" in
  intermediate|tip)
    if [[ ! "$PR_HEAD" =~ ^codex/stack-ci-pilot-layer-([1-4])$ ]]; then
      echo '::error::A non-stack fixture appeared in the native stack.'
      exit 1
    fi
    layer=${BASH_REMATCH[1]}
    check_fixture "$fixture_dir/layer-$layer" "pilot-layer-$layer"
    printf 'Passed story checks for layer %s (%s). The queue qualifies the complete candidate.\n' \
      "$layer" "$STACK_ROLE" >> "$GITHUB_STEP_SUMMARY"
    ;;
  *)
    if [[ "$PR_HEAD" == "codex/stack-ci-pilot-standalone" ]]; then
      check_fixture "$fixture_dir/standalone" "pilot-standalone"
      test "$(find "$fixture_dir" -type f | wc -l)" -eq 1
      printf 'Passed full standalone qualification on checkout `%s`.\n' \
        "$(git rev-parse HEAD)" | tee -a "$GITHUB_STEP_SUMMARY"
    else
      # A stack member may be opened before native linking. Validate every visible story.
      test -d "$fixture_dir"
      for path in "$fixture_dir"/layer-*; do
        layer=${path##*-}
        check_fixture "$path" "pilot-layer-$layer"
      done
      echo 'Passed full fallback checks before native membership was available.' >> "$GITHUB_STEP_SUMMARY"
    fi
    ;;
esac
