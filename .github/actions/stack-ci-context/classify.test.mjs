import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { classify, writeRole } from "./classify.mjs";

function stackEvent(overrides = {}) {
  return {
    pull_request: {
      state: "open",
      head: { sha: "a".repeat(40) },
      stack: {
        number: 2,
        size: 4,
        position: 4,
        base: { ref: "dev", sha: "b".repeat(40) },
        ...overrides,
      },
    },
  };
}

test("an unchanged four-layer event set has three intermediate layers and one tip", () => {
  const positions = [1, 2, 3, 4];
  const roles = positions.map(position => classify("pull_request", stackEvent({ position })));

  assert.deepEqual(roles, ["intermediate", "intermediate", "intermediate", "tip"]);
});

test("a fresh event can move a layer to or from the tip", () => {
  assert.equal(classify("pull_request", stackEvent({ position: 3 })), "intermediate");
  assert.equal(classify("pull_request", stackEvent({ position: 3, size: 3 })), "tip");
  assert.equal(classify("pull_request", stackEvent({ size: 5 })), "intermediate");
});

test("uses the event for each stack independently", () => {
  const otherStackTip = stackEvent({ number: 3, position: 2, size: 2 });

  assert.equal(classify("pull_request", stackEvent({ position: 2 })), "intermediate");
  assert.equal(classify("pull_request", otherStackTip), "tip");
});

test("standalone, closed, and non-PR events keep full eligibility", () => {
  const closed = stackEvent();
  closed.pull_request.state = "closed";

  assert.equal(classify("pull_request", { pull_request: { state: "open" } }), "full");
  assert.equal(classify("pull_request", closed), "full");

  for (const event of ["push", "workflow_dispatch", "pull_request_target", "merge_group"]) {
    assert.equal(classify(event, stackEvent({ position: 2 })), "full");
  }
});

test("ambiguous payloads keep full eligibility", () => {
  const invalidFields = [
    { number: 0 },
    { number: "2" },
    { position: 0 },
    { position: 5 },
    { size: null },
    { size: 4.5 },
    { base: null },
    { base: { ref: "", sha: "b".repeat(40) } },
    { base: { ref: "dev", sha: "HEAD" } },
  ];
  for (const fields of invalidFields) {
    assert.equal(classify("pull_request", stackEvent({ position: 2, ...fields })), "full");
  }

  const event = stackEvent({ position: 2 });
  delete event.pull_request.head;
  assert.equal(classify("pull_request", event), "full");
});

test("writes the Actions output for valid, malformed, and unreadable events", t => {
  const folder = mkdtempSync(join(tmpdir(), "stack-ci-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));

  const event = join(folder, "event.json");
  const output = join(folder, "output");
  const env = {
    GITHUB_EVENT_NAME: "pull_request",
    GITHUB_EVENT_PATH: event,
    GITHUB_OUTPUT: output,
  };

  writeFileSync(event, JSON.stringify(stackEvent({ position: 2 })));
  writeRole(env);
  writeFileSync(event, "{");
  writeRole(env);
  rmSync(event);
  writeRole(env);

  assert.equal(readFileSync(output, "utf8"), "role=intermediate\nrole=full\nrole=full\n");
});
