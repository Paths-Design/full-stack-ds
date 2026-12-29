import { fixtureEvidence, rewriteRecord } from "./qualification-fixture.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { packages, integrity, parseTag, validateCandidate, selectRelease, authorizePublication, supportsReleaseNpm, publicationEnvironment } from "./candidate.mjs";
import { isolateGitFixture } from "../isolate-git-fixture.mjs";

// Git hooks export repository selection variables to all descendant commands.
// Clear them before any foreign-repository fixture or nested checker runs.
isolateGitFixture();

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "fsds-tag-candidate-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "source/package"), { recursive: true });
  const commit = "a".repeat(40);
  const rows = packages.map((id, i) => {
    const dependencies = i > 1 ? { "@fsds/iconography": "1.0.0" } : {};
    const manifest = { name: `@fsds/${id}`, version: "1.0.0", dependencies };
    writeFileSync(join(root, "source/package/package.json"), JSON.stringify(manifest));
    const archive = `fsds-${id}-1.0.0.tgz`;
    const result = spawnSync("tar", ["-czf", join(root, archive), "package/package.json"], { cwd: join(root, "source") });
    assert.equal(result.status, 0);
    const hash = integrity(readFileSync(join(root, archive)));
    return { ...manifest, archive, integrity: hash, qualification: { passed: true, commit, integrity: hash, evidence: [] } };
  });
  const candidate = { schemaVersion: 1, commit, toolchain: { node: "22.19.0", pnpm: "10.14.0" }, packages: rows };
  fixtureEvidence(root, candidate);
  return { root, candidate };
}
test("all seven real tar archives and bound evidence verify", t => {
  const { root, candidate } = fixture(t);
  assert.equal(validateCandidate(candidate, root), candidate);
});
test("CLI rehearses all seven real archives without tags, approval or network commands", t => {
  const { root, candidate } = fixture(t);
  const path = join(root, "candidate.json");
  writeFileSync(path, JSON.stringify(candidate));
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./cli.mjs", import.meta.url)), "rehearse", path], { cwd: root, env: { PATH: "/usr/bin:/bin" }, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout).rehearsal;
  assert.equal(output.publicPublication, false);
  assert.equal(output.releases.length, 7);
  assert.equal(output.releases[0].name, "@fsds/iconography");
  for (const row of output.releases) {
    assert.equal(row.states.at(-1).state, "complete");
    assert.equal(row.retry.some(state => state.state === "publish_attempted"), false);
    assert.equal(row.integrity, candidate.packages.find(item => item.name === row.name).integrity);
  }
});
for (const [name, mutate, pattern] of [
  ["private target", c => { c.packages[2].name = "@fsds/react-native"; }, /CANDIDATE_PACKAGES/],
  ["duplicate target", c => { c.packages[2] = c.packages[3]; }, /CANDIDATE_PACKAGES/],
  ["unreviewed toolchain", c => { c.toolchain.pnpm = "12.4.2"; }, /CANDIDATE_TOOLCHAIN/],
  ["unsupported Node", c => { c.toolchain.node = "22.18.0"; }, /CANDIDATE_TOOLCHAIN/],
  ["archive traversal", c => { c.packages[2].archive = "../react.tgz"; }, /CANDIDATE_PACKAGE/],
  ["wrong digest", c => { c.packages[2].integrity = "sha512-wrong"; }, /CANDIDATE_INTEGRITY/],
  ["wrong archive identity", c => { c.packages[2].version = "1.0.1"; }, /CANDIDATE_IDENTITY/],
  ["unapproved dependency", c => { c.packages[2].dependencies["@fsds/contracts"] = "1.0.0"; }, /CANDIDATE_DEPENDENCIES/],
  ["qualification failure", c => { c.packages[2].qualification.passed = false; }, /CANDIDATE_QUALIFICATION/],
  ["qualification on different bytes", c => { c.packages[2].qualification.integrity = "sha512-wrong"; }, /CANDIDATE_QUALIFICATION/],
  ["qualification on different commit", c => { c.packages[2].qualification.commit = "b".repeat(40); }, /CANDIDATE_QUALIFICATION/],
  ["changed evidence", c => { c.packages[2].qualification.evidence = [{ path: "api.json", integrity: "sha512-wrong" }]; }, /CANDIDATE_EVIDENCE/],
]) test(`rejects ${name}`, t => {
  const { root, candidate } = fixture(t);
  mutate(candidate);
  assert.throws(() => validateCandidate(candidate, root), pattern);
});
test("rejects symlinked artifacts", t => {
  const { root, candidate } = fixture(t);
  symlinkSync(candidate.packages[2].archive, join(root, "link.tgz"));
  candidate.packages[2].archive = "link.tgz";
  assert.throws(() => validateCandidate(candidate, root), /CANDIDATE_LINK/);
});
test("rejects archive links even with a valid digest", t => {
  const { root, candidate } = fixture(t);
  symlinkSync("package.json", join(root, "source/package/extra"));
  const row = candidate.packages[2];
  assert.equal(spawnSync("tar", ["-czf", join(root, row.archive), "package/package.json", "package/extra"], { cwd: join(root, "source") }).status, 0);
  row.integrity = integrity(readFileSync(join(root, row.archive)));
  row.qualification.integrity = row.integrity;
  assert.throws(() => validateCandidate(candidate, root), /CANDIDATE_ARCHIVE/);
});
test("tag parser allows independent stable and prerelease versions only", () => {
  assert.equal(parseTag("fsds-react-v1.2.3").channel, "latest");
  assert.equal(parseTag("fsds-react-v1.2.3-rc.2").channel, "next");
  for (const tag of ["v1.0.0", "fsds-react-native-v1.0.0", "fsds-codegen-v1.0.0", "fsds-react-v01.0.0", "fsds-react-v1.0.0-01", "fsds-react-v1.0.0+copy", "fsds-react-v1.0.0 --tag latest"]) assert.throws(() => parseTag(tag), /RELEASE_TAG/);
});
test("selection binds exact tag, source manifest, commit, ancestry and changelog", t => {
  const { candidate } = fixture(t);
  const context = { refType: "tag", commit: candidate.commit, tagCommit: candidate.commit, onMain: true, sourceManifest: { name: "@fsds/react", version: "1.0.0" }, notes: "Qualified production consumers." };
  assert.equal(selectRelease(candidate, "fsds-react-v1.0.0", context).name, "@fsds/react");
  for (const patch of [{ refType: "branch" }, { commit: "b".repeat(40) }, { tagCommit: "b".repeat(40) }, { onMain: false }, { sourceManifest: { name: "@fsds/react", version: "2.0.0" } }, { notes: "" }]) assert.throws(() => selectRelease(candidate, "fsds-react-v1.0.0", { ...context, ...patch }), /RELEASE_/);
});
test("publication requires the protected approval for the exact candidate digest", () => {
  const selected = { tag: "fsds-react-v1.0.0", commit: "a".repeat(40) }, digest = "c".repeat(64);
  const env = { GITHUB_ACTIONS: "true", GITHUB_REF_PROTECTED: "true", GITHUB_SHA: selected.commit, GITHUB_REPOSITORY: "Paths-Design/full-stack-ds", GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: selected.tag, FSDS_WEB_RELEASE_ENABLED: "true", FSDS_WEB_CANDIDATE_SHA256: digest };
  authorizePublication(selected, digest, env);
  for (const patch of [{ GITHUB_ACTIONS: "false" }, { GITHUB_REF_PROTECTED: "false" }, { GITHUB_SHA: "b".repeat(40) }, { GITHUB_REPOSITORY: "another/repo" }, { GITHUB_REF_TYPE: "branch" }, { GITHUB_REF_NAME: "fsds-react-v1.0.1" }, { FSDS_WEB_RELEASE_ENABLED: "false" }, { FSDS_WEB_CANDIDATE_SHA256: "d".repeat(64) }]) assert.throws(() => authorizePublication(selected, digest, { ...env, ...patch }), /RELEASE_AUTHORIZATION/);
  assert.throws(() => authorizePublication(undefined, digest, env), /RELEASE_AUTHORIZATION/);
});
test("OIDC release requires npm distribution tag support", () => {
  for (const version of ["10.9.0", "11.5.1", "11.20.9", "12.0.0", "12.1.9", "11.21.0-rc.0", "invalid"]) assert.equal(supportsReleaseNpm(version), false, version);
  for (const version of ["11.21.0", "11.21.3", "12.2.0", "13.0.0"]) assert.equal(supportsReleaseNpm(version), true, version);
});
test("OIDC publication discards ambient tokens and all npm configuration", () => {
  const env = publicationEnvironment({ NPM_TOKEN: "a", NODE_AUTH_TOKEN: "b", npm_config_userconfig: "injected", npm_config_registry: "https://example.invalid", "npm_config_//registry.npmjs.org/:_authToken": "c", ACTIONS_ID_TOKEN_REQUEST_URL: "oidc", PATH: "bin" });
  assert.deepEqual(env, { ACTIONS_ID_TOKEN_REQUEST_URL: "oidc", PATH: "bin" });
});
test("CLI publishes the reviewed archive through controlled commands without rebuilding", t => {
  const { root, candidate } = fixture(t);
  const git = args => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  mkdirSync(join(root, "packages/ds-react"), { recursive: true });
  writeFileSync(join(root, "packages/ds-react/package.json"), JSON.stringify({ name: "@fsds/react", version: "1.0.0" }));
  writeFileSync(join(root, "packages/ds-react/CHANGELOG.md"), "# React\n\n## [1.0.0]\n\nQualified package.\n");
  git(["init", "--quiet"]);
  git(["add", "packages"]);
  git(["-c", "user.name=Release Test", "-c", "user.email=release@example.invalid", "commit", "--quiet", "-m", "test candidate"]);
  const commit = git(["rev-parse", "HEAD"]);
  git(["tag", "fsds-react-v1.0.0"]);
  git(["update-ref", "refs/remotes/origin/main", commit]);
  candidate.commit = commit;
  for (const row of candidate.packages) row.qualification.commit = commit;
  fixtureEvidence(root, candidate);
  const manifest = join(root, "candidate.json");
  writeFileSync(manifest, JSON.stringify(candidate));
  const digest = createHash("sha256").update(readFileSync(manifest)).digest("hex");
  const bin = join(root, "bin"), stateFile = join(root, "commands.json");
  mkdirSync(bin);
  const header = `#!${process.execPath}\nconst fs=require('node:fs'),crypto=require('node:crypto');const path=${JSON.stringify(stateFile)};const state=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{};const args=process.argv.slice(2);`;
  writeFileSync(join(bin, "npm"), header + `
if(args[0]==='--version'){console.log('11.21.3');process.exit(0)}
if(args[0]==='view'){
 if(args[2]==='dist-tags'){console.log(JSON.stringify(state.published?state.tags:{error:{code:'E404'}}));process.exit(state.published?0:1)}
 if(args[1].startsWith('@fsds/iconography@')){console.log(JSON.stringify({version:'1.0.0','dist.integrity':${JSON.stringify(candidate.packages[0].integrity)}}));process.exit(0)}
 console.log(JSON.stringify(state.published?{version:'1.0.0','dist.integrity':state.integrity}:{error:{code:'E404'}}));process.exit(state.published?0:1)
}
if(args[0]==='publish'){state.published=true;state.args=args;state.tags={[args[args.indexOf('--tag')+1]]:'1.0.0'};state.cwd=process.cwd();state.tokenPresent=!!process.env.NODE_AUTH_TOKEN;state.integrity='sha512-'+crypto.createHash('sha512').update(fs.readFileSync(args[1])).digest('base64');fs.writeFileSync(path,JSON.stringify(state));process.exit(0)}
if(args[0]==='dist-tag'&&args[1]==='add'){state.tags[args[3]]='1.0.0';state.promotion=args;fs.writeFileSync(path,JSON.stringify(state));process.exit(0)}
throw new Error('unexpected npm command '+args.join(' '));`, { mode: 0o755 });
  writeFileSync(join(bin, "gh"), header + `
if(args[0]==='api'&&args[1].includes('/git/ref/tags/')){console.log(JSON.stringify({object:{type:'commit',sha:${JSON.stringify(commit)}}}));process.exit(0)}
if(args[0]==='api'){console.error('HTTP 404');process.exit(1)}
if(args[0]==='release'&&args[1]==='create'){state.github=args;fs.writeFileSync(path,JSON.stringify(state));process.exit(0)}
throw new Error('unexpected GitHub command');`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_ACTIONS: "true", GITHUB_REF_PROTECTED: "true", GITHUB_SHA: commit, GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: "fsds-react-v1.0.0", GITHUB_REPOSITORY: "Paths-Design/full-stack-ds", ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.invalid/oidc", ACTIONS_ID_TOKEN_REQUEST_TOKEN: "test", FSDS_WEB_RELEASE_ENABLED: "true", FSDS_WEB_CANDIDATE_SHA256: digest, NODE_AUTH_TOKEN: "must-be-filtered" };
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./cli.mjs", import.meta.url)), "publish", manifest, "fsds-react-v1.0.0"], { cwd: root, env, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const state = JSON.parse(readFileSync(stateFile));
  assert.equal(state.args[1], realpathSync(join(root, candidate.packages[2].archive)));
  assert.equal(state.args.includes("--ignore-scripts"), true);
  assert.equal(state.args.includes("--provenance"), true);
  assert.equal(state.args[state.args.indexOf("--tag") + 1], "fsds-candidate");
  assert.equal(state.tags.latest, "1.0.0");
  assert.deepEqual(state.promotion.slice(0, 4), ["dist-tag", "add", "@fsds/react@1.0.0", "latest"]);
  assert.equal(state.tokenPresent, false);
  assert.notEqual(state.cwd, root);
  assert.equal(state.integrity, candidate.packages[2].integrity);
  assert.equal(state.github[2], "fsds-react-v1.0.0");
  assert.equal(JSON.parse(result.stdout).states.at(-1).state, "complete");
  if (process.env.FSDS_RELEASE_TEST_EVIDENCE_DIR) {
    mkdirSync(process.env.FSDS_RELEASE_TEST_EVIDENCE_DIR, { recursive: true });
    const sourceRevision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();
    writeFileSync(join(process.env.FSDS_RELEASE_TEST_EVIDENCE_DIR, "cli-observation.json"), JSON.stringify({ mode: "controlled-cli-test", publicPublication: false, runtimeNode: process.versions.node, sourceRevision, candidateCommit: candidate.commit, npm: state, cli: JSON.parse(result.stdout) }, null, 2));
  }
});

for (const [name, mutate] of [
  ["payloads alone", records => records.filter(row => row.path === "payloads.json")],
  ["missing framework", records => records.filter(row => !row.path.startsWith("lit-"))],
  ["missing one peer observation", records => records.filter(row => row.path !== "react-18.0.0-browser-react.json")],
  ["duplicate evidence", records => [...records, records[0]]],
]) test("refuses " + name + " even when files remain on disk", t => {
  const { root, candidate } = fixture(t);
  for (const row of candidate.packages) row.qualification.evidence = mutate(row.qualification.evidence);
  assert.throws(() => validateCandidate(candidate, root), /CANDIDATE_EVIDENCE/);
});

for (const [label, file, mutate, error] of [
  ["failed install", "lit-3.0.0-install.log", r => { r.status = 1; }, /CANDIDATE_INSTALL/],
  ["wrong peer", "vue-3.5.0-package-lock.json", r => { r.packages["node_modules/vue"].version = "3.5.1"; }, /CANDIDATE_INSTALL/],
  ["wrong archive in lock", "lit-3.0.0-package-lock.json", r => { r.packages["node_modules/@fsds/lit"].integrity = "other"; }, /CANDIDATE_INSTALL/],
  ["missing negative type check", "svelte-5.20.0-peer-types.json", r => { r.NodeNext = []; }, /CANDIDATE_TYPES/],
  ["failed browser", "react-18.0.0-browser-react.json", r => { r.passed = false; }, /CANDIDATE_BROWSER/],
  ["missing ref observation", "react-18.0.0-browser-react.json", r => { delete r.stackRefs; }, /CANDIDATE_BROWSER.*Stack/],
  ["lost Stack callback", "react-18.3.1-browser-react.json", r => { r.stackRefs.mounted.matches[1] = false; }, /CANDIDATE_BROWSER.*Stack/],
  ["wrong polymorphic host", "react-19.0.0-browser-react.json", r => { r.stackRefs.mounted.hosts[1] = "DIV"; }, /CANDIDATE_BROWSER.*Stack/],
  ["retained object ref", "react-19.2.6-browser-react.json", r => { r.stackRefs.detached[2] = false; }, /CANDIDATE_BROWSER.*Stack/],
  ["reported exception", "react-18.0.0-browser-react.json", r => { r.failures = ["pageerror"]; }, /CANDIDATE_BROWSER/],
  ["another revision", "react-18.0.0-browser-react.json", r => { r.installation.commit = "d".repeat(40); }, /CANDIDATE_BROWSER/],
  ["another peer report", "react-18.0.0-browser-react.json", r => { r.installation.id = "react-19.2.6"; }, /CANDIDATE_BROWSER/],
  ["missing callback", "vue-3.5.0-browser-vue.json", r => { r.selectSearch.cases[1].queryCalls = []; }, /CANDIDATE_BROWSER/],
  ["empty navigation observations", "lit-3.0.0-browser-lit.json", r => { r.navList.stages = [null, null]; }, /CANDIDATE_BROWSER/],
  ["missing time", "vue-3.5.0-browser-vue.json", r => { delete r.postcard.stages[0].timestamp; }, /CANDIDATE_BROWSER/],
  ["missing geometry", "react-18.0.0-browser-react.json", r => { delete r.postcard.stages[0].textGeometry; }, /CANDIDATE_BROWSER/],
  ["stale translated stats", "angular-21.2.13-browser-angular.json", r => { r.postcard.stages[2].stats = ["Likes: 7"]; }, /CANDIDATE_BROWSER/],
  ["incorrect accessible links", "lit-3.0.0-browser-lit.json", r => { r.breadcrumbs.stages[5].ax = []; }, /CANDIDATE_BROWSER/],
  ["wrong separators", "react-18.0.0-browser-react.json", r => { r.breadcrumbs.stages[1].roots[1].pseudo = []; }, /CANDIDATE_BROWSER/],
  ["wrong crumb order", "lit-3.0.0-browser-lit.json", r => { r.breadcrumbs.stages[5].roots.reverse(); }, /CANDIDATE_BROWSER/],
  ["wrong current page", "vue-3.5.0-browser-vue.json", r => { r.breadcrumbs.stages[0].roots[2].link.current = null; }, /CANDIDATE_BROWSER/],
  ["wrong crumb href", "svelte-5.20.0-browser-svelte.json", r => { r.breadcrumbs.stages[5].roots[2].link.href = "#other"; }, /CANDIDATE_BROWSER/],
  ["clipped stat", "vue-3.5.0-browser-vue.json", r => { r.postcard.stages[6].textGeometry[4].rects[0].right = 450; }, /CANDIDATE_BROWSER/],
  ["missing form report", "react-18.0.0-browser-react.json", r => { delete r.forms; }, /CANDIDATE_FORMS/],
  ["wrong form peer", "lit-3.0.0-browser-lit.json", r => { r.forms.peer.version = "3.1.0"; }, /CANDIDATE_FORMS/],
  ["different installation root", "react-18.0.0-browser-react.json", r => {
    for (const row of [r, r.forms, r.composite]) {
      row.consumer = "/unrelated/react-18.0.0";
      if (row.modules) row.modules = [row.consumer + "/node_modules/@fsds/react/dist/index.js"];
    }
  }, /CANDIDATE_FORMS/],
  ["stolen peer directory", "react-18.0.0-browser-react.json", r => {
    for (const row of [r, r.forms, r.composite]) {
      row.consumer = "/react-19.2.6";
      if (row.modules) row.modules = [row.consumer + "/node_modules/@fsds/react/dist/index.js"];
    }
  }, /CANDIDATE_FORMS/],
  ["inconsistent diagnostic directory", "react-18.0.0-peer-types.json", r => { r.NodeNext[0].file = "/other/react-18.0.0/peer.mts"; }, /CANDIDATE_TYPES/],
  ["missing form inputs", "lit-3.0.0-browser-lit.json", r => { delete r.forms.bundleInputs; }, /CANDIDATE_FORMS/],
  ["mixed workspace inputs", "lit-3.0.0-browser-lit.json", r => {
    r.forms.bundleInputs = ["node_modules/@fsds/lit/dist/index.js", "/packages/ds-lit/src/index.ts", "<stdin>"];
  }, /CANDIDATE_FORMS/],
  ["unrecorded installed module", "vue-3.5.0-browser-vue.json", r => {
    r.composite.bundleInputs = ["node_modules/@fsds/vue/dist/extra.js", "node_modules/@fsds/vue/dist/index.js", "<stdin>"];
  }, /CANDIDATE_FORMS/],
  ["unverified form native control", "react-18.0.0-browser-react.json", r => {
    for (const side of ["library", "native"]) delete r.forms.forms.stages[2][side].controls[1].valid;
  }, /native account.valid/],
  ["workspace form implementation", "lit-3.0.0-browser-lit.json", r => { r.forms.modules = ["/packages/ds-lit/src/index.ts"]; }, /CANDIDATE_FORMS/],
  ["form validity failure", "vue-3.5.0-browser-vue.json", r => { r.forms.forms.stages[0].library.valid = true; }, /outer form validity/],
  ["missing control trace", "vue-3.5.0-browser-vue.json", r => { delete r.forms.forms.controlled; }, /CANDIDATE_FORMS/],
  ["omitted same-task form reset", "lit-3.0.0-browser-lit.json", r => { delete r.forms.forms.immediateReset; }, /immediate reset/],
  ["controlled null replaced by a date", "svelte-5.20.0-browser-svelte.json", r => { r.composite.forms.nullable.refused.push("2031-03-07"); }, /composite controlled null/],
  ["synthetic composite reset", "react-19.0.0-browser-react.json", r => { r.composite.forms.trusted.events[1].trusted = false; }, /composite trusted reset/],
  ["missing edit after reset", "angular-21.2.13-browser-angular.json", r => { delete r.composite.forms.trusted.edited; }, /composite trusted reset/],
  ["copied composite installation", "lit-3.0.0-browser-lit.json", r => { r.composite.consumer = "/different"; r.composite.modules = ["/different/node_modules/@fsds/lit/dist/index.js"]; }, /CANDIDATE_FORMS/],
  ["mixed form Node versions", "react-19.0.0-browser-react.json", r => { r.forms.node = "20.0.0"; }, /CANDIDATE_FORMS/],
  ["noncanonical form path", "react-18.0.0-browser-react.json", r => { r.composite.modules = ["/consumer/node_modules/@fsds/react/dist/../src/index.ts"]; }, /CANDIDATE_FORMS/],
  ["contradictory form framework", "lit-3.0.0-browser-lit.json", r => { r.forms.framework = "react"; }, /CANDIDATE_FORMS/],
  ["form modules in another consumer", "vue-3.5.0-browser-vue.json", r => { r.forms.modules = ["/different/node_modules/@fsds/vue/dist/index.js"]; }, /CANDIDATE_FORMS/],
  ["mixed form browser versions", "react-18.0.0-browser-react.json", r => { r.composite.browser.version = "1.0.1"; }, /CANDIDATE_FORMS/],
  ["absent controlled OTP acceptance", "angular-21.2.13-browser-angular.json", r => { delete r.composite.forms.editing.deferred; }, /composite accepted edits/],
  ["omitted OTP editing trace", "react-19.0.0-browser-react.json", r => { delete r.composite.forms.editing; }, /composite accepted edits/],
  ["stale same-task OTP", "svelte-5.20.0-browser-svelte.json", r => { r.composite.forms.immediateReset[2][1] = "0012"; }, /composite immediate reset/],
  ["missing composite report", "svelte-5.20.0-browser-svelte.json", r => { delete r.composite; }, /CANDIDATE_FORMS/],
  ["missed completion", "angular-21.2.13-browser-angular.json", r => { r.composite.forms.completions = []; }, /composite OTP completion/],
  ["reset retains stale digits", "react-18.0.0-browser-react.json", r => { r.composite.forms.stages[4].data[2][1] = "0012"; }, /composite submission/],
  ["wrong table association", "lit-3.0.0-browser-lit.json", r => { r.table.header.scope = "row"; }, /CANDIDATE_BROWSER/],
  ["lost keyboard focus", "lit-3.0.0-browser-lit.json", r => { r.markdown.keyboard[0].anchorFocused = false; }, /CANDIDATE_BROWSER/],
  ["wrong active tab", "angular-21.2.13-browser-angular.json", r => { r.tabsDisabled.trace[0].focused = "overview"; }, /CANDIDATE_BROWSER/],
]) test("rejects rehashed result with " + label, t => {
  const { root, candidate } = fixture(t);
  rewriteRecord(root, candidate, file, mutate);
  assert.throws(() => validateCandidate(candidate, root), error);
});

for (const mode of ["truncated", "corrupt"]) test("rejects a rehashed " + mode + " screenshot", t => {
  const { root, candidate } = fixture(t);
  const record = candidate.packages[0].qualification.evidence.find(row => row.path.endsWith(".png"));
  const path = join(root, record.path);
  const bytes = readFileSync(path);
  bytes[40] ^= 1;
  writeFileSync(path, mode === "truncated" ? bytes.subarray(0, 8) : bytes);
  record.integrity = integrity(readFileSync(path));
  assert.throws(() => validateCandidate(candidate, root), /CANDIDATE_SCREENSHOT/);
});
