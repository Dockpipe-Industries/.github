import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const commitSha = /^[a-f0-9]{40}$/i;

export function classify(eventName, event) {
  if (eventName !== "pull_request")
    return "full";

  const pullRequest = event?.pull_request;
  const stack = pullRequest?.stack;

  if (pullRequest?.state !== "open" || !stack)
    return "full";

  const { number, position, size, base } = stack;
  if (
    !Number.isSafeInteger(number) || number < 1 ||
    !Number.isSafeInteger(position) || position < 1 ||
    !Number.isSafeInteger(size) || position > size ||
    typeof base?.ref !== "string" || base.ref.trim() === "" ||
    typeof base?.sha !== "string" || !commitSha.test(base.sha) ||
    typeof pullRequest.head?.sha !== "string" || !commitSha.test(pullRequest.head.sha)
  ) {
    return "full";
  }

  if (position === size)
    return "tip";

  return "intermediate";
}

export function writeRole({ GITHUB_EVENT_PATH, GITHUB_EVENT_NAME, GITHUB_OUTPUT }) {
  let event;
  try {
    event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
  } catch {
    // An unreadable event must keep the caller's usual work eligible.
  }

  const role = classify(GITHUB_EVENT_NAME, event);
  appendFileSync(GITHUB_OUTPUT, `role=${role}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  writeRole(process.env);
