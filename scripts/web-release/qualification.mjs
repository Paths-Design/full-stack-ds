import assert from "node:assert/strict";

// Shared with the publisher, which has no workspace install. Qualification
// checks that the matrix still includes the workspace's Vue and Svelte.
export const peerCases = [
  ["react", { react: "19.2.6", "react-dom": "19.2.6", "@types/react": "19.2.14", "@types/react-dom": "19.2.3" }],
  ["react", { react: "18.3.1", "react-dom": "18.3.1", "@types/react": "18.3.28", "@types/react-dom": "18.3.7" }],
  ["react", { react: "18.0.0", "react-dom": "18.0.0", "@types/react": "18.3.28", "@types/react-dom": "18.3.7" }],
  ["react", { react: "19.0.0", "react-dom": "19.0.0", "@types/react": "19.0.0", "@types/react-dom": "19.0.0" }],
  ["vue", { vue: "3.5.0" }],
  ["svelte", { svelte: "5.20.0", "@sveltejs/vite-plugin-svelte": "5.0.3", vite: "6.4.1" }],
  ["angular", { "@angular/core": "21.2.13", "@angular/common": "21.2.13", "@angular/platform-browser": "21.2.13", rxjs: "7.8.2" }],
  ["lit", { lit: "3.0.0" }],
  ["vue", { vue: "3.5.34" }],
  ["svelte", { svelte: "5.55.5", "@sveltejs/vite-plugin-svelte": "7.1.2", vite: "8.0.13" }],
].map(([framework, peers]) => ({ framework, peers, id: framework + "-" + Object.values(peers)[0] }));

export function consumerFiles(framework) {
  return [...(framework === "react" ? ["ssr.html"] : []), "install.log", "peer-types.json",
    "package-lock.json", "browser-" + framework + ".json", "browser-" + framework + ".png"];
}

export function installedIdentity(lock, framework, commit) {
  const dependencies = lock.packages[""].dependencies;
  const peer = peerCases.find(row => row.framework === framework &&
    Object.entries(row.peers).every(([name, version]) => dependencies[name] === version));
  assert.ok(peer, "CANDIDATE_PEERS: unrecognized installation for " + framework);
  const archives = {};
  for (const id of [framework, "tokens", "iconography"]) {
    const name = "@fsds/" + id;
    const { version, integrity } = lock.packages["node_modules/" + name];
    archives[name] = { version, integrity };
  }
  return { commit, id: peer.id, archives };
}

function checkBrowser(report, framework, identity) {
  const label = "CANDIDATE_BROWSER: " + identity.id;
  assert.deepEqual(report.installation, identity, label + " installation");
  assert.equal(report.framework, framework, label);
  assert.equal(report.passed, true, label);
  assert.equal(Object.hasOwn(report, "error"), false, label);
  assert.deepEqual(report.failures, [], label);
  assert.deepEqual(report.controls, ["switch", "text-field", "tabs", "dialog"], label);
  assert.deepEqual(report.activation, { enabledCounts: [0, 1, 2], disabledCount: 1 }, label + " activation");
  assert.deepEqual(report.tabsDisabled?.disabledPositions, ["start", "middle", "end"], label);
  assert.deepEqual(report.tabsDisabled?.trace?.map(({ key, focused, selected }) => [key, focused, selected]), [
    ["ArrowRight", "updates"], ["ArrowRight", "overview"], ["ArrowLeft", "updates"],
    ["Home", "overview"], ["End", "updates"], ["ArrowLeft", "overview"],
  ].map(([key, target]) => [key, target, target]), label + " tab focus and selection");
  assert.deepEqual(report.dismissal?.controls?.map(({ id, name, keyboardActivations }) => [id, name, keyboardActivations]),
    ["dismiss-alert", "dismiss-alert-notice", "dismiss-chip"].map(id => [id, "إغلاق 日本語", 2]), label + " dismissal");
  assert.deepEqual(report.selectSearch?.cases?.map(row => [row.id, row.query, row.options.map(s => s.trim()), row.selectedLabel.trim()]), [
    ["default", "aLpHa", ["Alpha العربية"], "Beta 日本語"], ["custom", "秘密", ["Beta 日本語"], "Alpha العربية"],
  ], label + " Select search");
  assert.deepEqual(report.selectSearch.cases[1].queryCalls?.map(call => [call.value, call.term]),
    [["a", "秘密"], ["b", "秘密"], ["c", "秘密"]], label + " Select callback");
  if (framework === "react") assert.equal(report.hydrated, true, label + " hydration");
  if (framework === "lit" || framework === "angular") assert.equal(report.contentTemplate, "svg", label + " projected content");
  assert.equal(report.markdown?.stage, "focused-before-navigation", label + " Markdown");
  assert.equal(report.table?.rows, 4, label + " Table");
  assert.equal(report.links?.disabledAX?.disabled, true, label + " Links");
  assert.equal(report.token, "#440154", label + " token");
  assert.ok(report.icon?.paths?.length > 0, label + " icon");
  for (const key of ["postcard", "blockquote", "breadcrumbs", "navList"]) {
    assert.ok(report[key]?.stages?.length > 1, label + " " + key);
  }
}

// Read only digest-checked records. Files merely present on disk do not count.
export function verifyQualification(candidate, records) {
  const paths = ["payloads.json", "api.json", "missing-iconography.log"];
  for (const { id, framework } of peerCases) {
    for (const file of consumerFiles(framework)) paths.push(id + "-" + file);
  }
  assert.deepEqual([...records.keys()].sort(), paths.sort(), "CANDIDATE_EVIDENCE: expected the complete consumer matrix");
  const json = path => JSON.parse(records.get(path).toString("utf8"));
  const log = path => JSON.parse(records.get(path).toString("utf8").split("\n")[0]);
  const identities = candidate.packages.map(({ name, version, integrity }) => ({ name, version, integrity }));
  const payloads = json("payloads.json").map(({ name, version, integrity }) => ({ name, version, integrity }));
  const byName = (a, b) => a.name.localeCompare(b.name);
  assert.deepEqual(payloads.sort(byName), identities.sort(byName), "CANDIDATE_PAYLOADS: archive mismatch");
  const api = json("api.json");
  const missing = log("missing-iconography.log");
  assert.ok(Number.isInteger(missing.status) && missing.status > 0 &&
    missing.requests.some(([name, status]) => name === "@fsds/iconography" && status === 404) &&
    records.get("missing-iconography.log").toString().includes("E404"), "CANDIDATE_INSTALL: missing iconography control");
  for (const { framework, peers, id } of peerCases) {
    const prefix = id + "-";
    const label = "CANDIDATE_INSTALL: " + id;
    const suffix = framework === "angular" ? "Component" : framework === "lit" ? "Element" : "";
    assert.ok(api[framework + "/."]?.includes("Button" + suffix), "CANDIDATE_API: " + id);
    const install = log(prefix + "install.log");
    assert.equal(install.status, 0, label);
    const lock = json(prefix + "package-lock.json");
    const identity = installedIdentity(lock, framework, candidate.commit);
    assert.equal(identity.id, id, label + " peer case");
    for (const [name, version] of Object.entries(peers)) {
      assert.equal(lock.packages["node_modules/" + name]?.version, version, label + " " + name);
    }
    for (const [name, installed] of Object.entries(identity.archives)) {
      const target = identities.find(row => row.name === name);
      assert.deepEqual({ name, ...installed }, target, label + " " + name);
      const resolved = lock.packages["node_modules/" + name].resolved;
      assert.ok(/^http:\/\/127\.0\.0\.1:\d+\//.test(resolved) && new URL(resolved).pathname === "/" + name + "/archive.tgz", label);
    }
    const types = json(prefix + "peer-types.json");
    for (const mode of ["Bundler", "NodeNext"]) {
      assert.deepEqual(types[mode]?.map(({ line, code }) => [line, code]), [[3, 2322]], "CANDIDATE_TYPES: " + id + " " + mode);
      const diagnostic = types[mode][0];
      assert.ok(diagnostic.file.endsWith("/" + id + "/peer.mts") && diagnostic.message.includes("number"), "CANDIDATE_TYPES: " + id);
    }
    if (framework === "react") assert.match(records.get(prefix + "ssr.html").toString(), /<button\b[^>]*>.*Hydrate.*<\/button>/s, label + " SSR");
    const browser = prefix + "browser-" + framework;
    assert.equal(records.get(browser + ".png").subarray(0, 8).toString("hex"), "89504e470d0a1a0a", label + " screenshot");
    checkBrowser(json(browser + ".json"), framework, identity);
  }
}
