import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

test("agent-workflow is pinned to one commit and its tag in apm.yml, apm.lock.yaml and lefthook.yml", () => {
  const commit = read("apm.yml").match(/ProjectKokage\/agent-workflow#([0-9a-f]{40})/)?.[1];
  assert.ok(commit, "apm.yml must pin agent-workflow to a full commit");
  const entry = read("apm.lock.yaml").match(
    /^- repo_url: projectkokage\/agent-workflow\n((?: {2}.*\n)*)/m,
  )?.[1];
  assert.ok(entry, "apm.lock.yaml must record agent-workflow; run apm install");
  assert.equal(entry.match(/^ {2}resolved_commit: ([0-9a-f]{40})$/m)?.[1], commit);
  const hook = read("lefthook.yml").match(
    new RegExp(
      "git_url: https://github\\.com/ProjectKokage/agent-workflow\\n" +
        ` {4}ref: &agent_workflow_ref (v\\d+\\.\\d+\\.\\d+) # commit ${commit}\\n`,
    ),
  );
  assert.ok(hook, "lefthook.yml must name the agent-workflow tag and the pinned commit");
  // agent-workflow tags each release with the version its packages declare.
  assert.equal(hook[1], `v${entry.match(/^ {2}version: (\S+)$/m)?.[1]}`);
});
