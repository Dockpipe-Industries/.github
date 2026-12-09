import json
import os
import re
import subprocess
from pathlib import Path


SHA = re.compile(r"[0-9a-f]{40}")


def git(*args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", *args], text=True, timeout=30
    ).strip()


def sha(value):
    if not isinstance(value, str) or not SHA.fullmatch(value) or value == "0" * 40:
        raise ValueError("Expected a Git commit or tree SHA.")
    return value


def parents(commit):
    return git("show", "-s", "--format=%P", sha(commit)).split()


def branch_ref(value):
    if not value.startswith("refs/heads/"):
        raise ValueError("Expected a full branch ref.")
    git("check-ref-format", value)
    return value


def approved_stack(approved_head, count):
    heads = []
    commit = approved_head
    for _ in range(count):
        heads.append(commit)
        predecessor = parents(commit)
        if len(predecessor) != 1:
            raise ValueError("The approved fixture must contain one linear commit per layer.")
        commit = sha(predecessor[0])
    return commit, heads


def verify_queue_history(candidate, landing, heads):
    commit = candidate
    for head in heads:
        queue_parents = parents(commit)
        if len(queue_parents) != 2 or queue_parents[1] != head:
            raise ValueError("The queue candidate does not contain the exact approved PR heads.")
        print(f"Queue commit {commit} includes approved head {head}.")
        commit = sha(queue_parents[0])
    if commit != landing:
        raise ValueError("The queue history does not end at the approved landing SHA.")


def main():
    if os.environ["GITHUB_EVENT_NAME"] != "merge_group":
        raise ValueError("This action requires a real merge_group event.")
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    if event["action"] != "checks_requested":
        raise ValueError("Expected a merge-group qualification request.")

    if git("rev-parse", "--is-shallow-repository") != "false":
        raise ValueError("Check out the queue candidate with fetch-depth 0.")

    group = event["merge_group"]
    landing_ref = branch_ref(os.environ["STACK_LANDING_REF"])
    approved_ref = branch_ref(os.environ["STACK_APPROVED_REF"])
    count = int(os.environ["STACK_LAYER_COUNT"])
    if not 2 <= count <= 10 or landing_ref == approved_ref:
        raise ValueError("The benchmark requires distinct refs and between two and ten layers.")
    if group["base_ref"] != landing_ref:
        raise ValueError("Unexpected landing ref in the queue event.")

    candidate = sha(group["head_sha"])
    if candidate != sha(os.environ["GITHUB_SHA"]) or candidate != git("rev-parse", "HEAD"):
        raise ValueError("The checkout does not match the exact GitHub candidate SHA.")
    candidate_parents = parents(candidate)
    if len(candidate_parents) != 2 or candidate_parents[0] != sha(group["base_sha"]):
        raise ValueError("The event base does not match the candidate's queue predecessor.")

    # Query the live refs together. The approved ref must be locked by the caller's ruleset.
    remote_refs = git("ls-remote", "--exit-code", "origin", landing_ref, approved_ref)
    refs = {}
    for line in remote_refs.splitlines():
        revision, ref = line.split("\t")
        refs[ref] = revision
    live_landing = sha(refs[landing_ref])
    approved_head = sha(refs[approved_ref])
    approved_landing, heads = approved_stack(approved_head, count)
    if live_landing != approved_landing:
        raise ValueError("The live landing SHA has changed since the fixture was approved.")

    candidate_tree = sha(git("rev-parse", f"{candidate}^{{tree}}"))
    approved_tree = sha(git("rev-parse", f"{approved_head}^{{tree}}"))
    if candidate_tree != approved_tree:
        raise ValueError("The queue candidate differs from the approved cumulative tree.")

    verify_queue_history(candidate, live_landing, heads)
    print(f"Verified checkout {candidate}, tree {candidate_tree}, and landing {live_landing}.")
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
        summary.write(f"Verified candidate `{candidate}` against landing `{live_landing}`.\n")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, OSError, ValueError, subprocess.SubprocessError) as error:
        raise SystemExit(f"Stack candidate rejected: {error}") from error
