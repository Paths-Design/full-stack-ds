import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { releasePackage, compareVersions } from "./release.mjs";

const selected = { name: "@fsds/react", version: "1.0.0", integrity: "sha512-reviewed", dependencies: { "@fsds/iconography": "1.0.0" }, dependencyIntegrities: { "@fsds/iconography": "sha512-icons" }, tag: "fsds-react-v1.0.0", channel: "latest", commit: "a".repeat(40), notes: "Qualified consumers." };
function registry(overrides = {}) {
  const calls = [];
  let remote = null, channel = null, github = null;
  const adapter = {
    view: async name => name === "@fsds/iconography" ? { version: "1.0.0", integrity: "sha512-icons" } : remote,
    channel: async () => channel,
    publish: async row => { calls.push("publish"); remote = { version: row.version, integrity: row.integrity }; },
    promote: async row => { calls.push("promote"); channel = row.version; },
    wait: async () => calls.push("wait"),
    githubRelease: async () => github,
    createRelease: async row => { calls.push("github"); github = { commit: row.commit, notes: row.notes }; },
    ...overrides,
  };
  return { adapter, calls };
}
test("publishes once and retry reconciles identical registry and GitHub state", async () => {
  const { adapter, calls } = registry();
  const result = await releasePackage(selected, adapter);
  assert.deepEqual(result.map(row => row.state), ["verified", "publish_attempted", "registry_verified", "channel_promoted", "complete"]);
  await releasePackage(selected, adapter);
  assert.deepEqual(calls, ["publish", "promote", "github"]);
});
test("unavailable required dependency prevents upload", async () => {
  const { adapter, calls } = registry({ view: async () => null });
  await assert.rejects(releasePackage(selected, adapter), /RELEASE_DEPENDENCY/);
  assert.deepEqual(calls, []);
});
test("same dependency version with different archive integrity prevents upload", async () => {
  const { adapter, calls } = registry({ view: async name => name === "@fsds/iconography" ? { version: "1.0.0", integrity: "unapproved-icon-archive" } : null });
  await assert.rejects(releasePackage(selected, adapter), /RELEASE_DEPENDENCY/);
  assert.deepEqual(calls, []);
});
test("different existing bytes prevent publication and metadata repair", async () => {
  const { adapter, calls } = registry({ view: async name => name === "@fsds/iconography" ? { version: "1.0.0", integrity: "sha512-icons" } : { version: "1.0.0", integrity: "other" } });
  await assert.rejects(releasePackage(selected, adapter), /RELEASE_CONFLICT/);
  assert.deepEqual(calls, []);
});
test("lost upload response reconciles accepted bytes", async () => {
  const { adapter, calls } = registry();
  const publish = adapter.publish;
  adapter.publish = async row => { await publish(row); throw new Error("socket closed after PUT"); };
  assert.equal((await releasePackage(selected, adapter)).at(-1).state, "complete");
  assert.equal(calls.filter(c => c === "publish").length, 1);
});
test("delayed visibility is polled without retrying upload", async () => {
  const { adapter, calls } = registry();
  const view = adapter.view;
  let reads = 0;
  adapter.view = async name => name === selected.name && reads++ < 3 ? null : view(name);
  await releasePackage(selected, adapter);
  assert.equal(calls.filter(c => c === "publish").length, 1);
  assert.equal(calls.filter(c => c === "wait").length, 2);
});
test("uncertain upload preserves tag and retains attempted state", async () => {
  const { adapter, calls } = registry({ view: async name => name === "@fsds/iconography" ? { version: "1.0.0", integrity: "sha512-icons" } : null });
  await assert.rejects(releasePackage(selected, adapter), error => {
    assert.match(error.message, /RELEASE_UNCERTAIN: preserve fsds-react-v1.0.0/);
    assert.equal(error.states.at(-1).state, "publish_attempted");
    return true;
  });
  assert.equal(calls.filter(c => c === "publish").length, 1);
  assert.equal(calls.includes("github"), false);
});
test("GitHub failure repairs on retry without a second npm upload", async () => {
  const { adapter, calls } = registry();
  const create = adapter.createRelease;
  adapter.createRelease = async () => { throw new Error("GitHub unavailable"); };
  await assert.rejects(releasePackage(selected, adapter), error => {
    assert.match(error.message, /GitHub unavailable/);
    assert.equal(error.states.at(-1).state, "channel_promoted");
    return true;
  });
  adapter.createRelease = create;
  await releasePackage(selected, adapter);
  assert.deepEqual(calls, ["publish", "promote", "github"]);
});
test("conflicting GitHub release is refused", async () => {
  const { adapter } = registry({ githubRelease: async () => ({ commit: "wrong", notes: selected.notes }) });
  await assert.rejects(releasePackage(selected, adapter), /RELEASE_GITHUB_CONFLICT/);
});
test("channel cannot regress or overwrite a concurrent newer version", async () => {
  let reads = 0;
  const { adapter, calls } = registry({ channel: async () => ++reads === 1 ? "0.9.0" : "2.0.0" });
  assert.equal((await releasePackage(selected, adapter)).some(state => state.state === "newer_channel_preserved"), true);
  assert.equal(calls.includes("promote"), false);
  const other = registry({ channel: async () => "2.0.0" });
  await assert.rejects(releasePackage(selected, other.adapter), /RELEASE_CHANNEL/);
  assert.deepEqual(other.calls, []);
});
test("an older identical archive can repair GitHub metadata without moving a newer channel", async () => {
  const { adapter, calls } = registry({
    channel: async () => "2.0.0",
    view: async name => name === "@fsds/iconography" ? { version: "1.0.0", integrity: "sha512-icons" } : { version: selected.version, integrity: selected.integrity },
  });
  const states = await releasePackage(selected, adapter);
  assert.equal(states.some(state => state.state === "newer_channel_preserved"), true);
  assert.deepEqual(calls, ["github"]);
});
test("channel ordering handles stable and numeric prerelease identifiers", () => {
  for (const [a, b] of [["1.0.0-rc.2", "1.0.0-rc.10"], ["1.0.0-rc.10", "1.0.0"], ["1.0.0", "1.1.0"], ["1.0.0-1", "1.0.0-rc"]]) assert.equal(compareVersions(a, b), -1);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
});
test("workflow keeps publication explicit and consumes approved archive artifacts", () => {
  const text = readFileSync(new URL("../../.github/workflows/release.yml", import.meta.url), "utf8");
  assert.match(text, /github\.event_name == 'push' && github\.ref_type == 'tag' && vars\.FSDS_WEB_RELEASE_ENABLED == 'true'/);
  assert.match(text, /environment: Release/);
  assert.match(text, /github\.ref_protected == true/);
  assert.match(text, /gh run download "\$FSDS_WEB_CANDIDATE_RUN_ID"/);
  const release = text.split("  release:")[1];
  assert.doesNotMatch(release, /pnpm (?:build|pack)|verify\.mjs --web/);
  assert.match(release, /id-token: write/);
  assert.match(release, /cancel-in-progress: false/);
  assert.doesNotMatch(text, /pull_request|delete.*tag|git push/);
  for (const id of ["iconography", "tokens", "react", "vue", "svelte", "angular", "lit"]) assert.ok(text.includes(`'fsds-${id}-v*'`));
  assert.doesNotMatch(text, /react-native-v/);
  for (const gate of ["playwright install --with-deps chromium", "pnpm run tokens:build", "pnpm run governed:rail", "committed-tree-check.mjs generated", "pnpm run iconography:ledger:check", "pnpm test", "pnpm run test:frameworks"]) assert.ok(text.includes(gate), `missing ${gate}`);
});
