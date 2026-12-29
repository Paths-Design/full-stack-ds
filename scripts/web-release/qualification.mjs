import { assertFormObservations, assertCompositeObservations, formBundleModules } from "../release-package-check/forms.mjs";
import { checkPostcard, checkBreadcrumbs } from "./composition.mjs";
import { crc32, inflateSync } from "node:zlib";
import { posix } from "node:path";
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

function checkForms(report, run, identity, composite) {
  const { framework, consumer } = run;
  const label = "CANDIDATE_FORMS: " + identity.id;
  const name = "@fsds/" + framework;
  const version = identity.archives[name].version;
  const peer = framework === "angular" ? "@angular/core" : framework;
  assert.equal(report?.passed, true, label);
  assert.equal(report.framework, framework, label);
  assert.ok(typeof consumer === "string" && posix.isAbsolute(consumer) && posix.resolve(consumer) === consumer, label);
  assert.equal(report.consumer, consumer, label);
  assert.match(report.node, /^\d+\.\d+\.\d+$/, label);
  assert.equal(report.node, run.node, label);
  assert.deepEqual(report.browser, run.browser, label);
  assert.ok(!Object.hasOwn(report, "error"), label);
  assert.deepEqual(report.package, { name, version }, label);
  assert.deepEqual(report.peer, { name: peer, version: peerCases.find(row => row.id === identity.id).peers[peer] }, label);
  assert.equal(report.browser?.engine, "chromium", label);
  assert.match(report.browser.version, /^[0-9]+\./, label);
  assert.ok(Array.isArray(report.modules) && report.modules.length, label);
  const prefix = posix.join(consumer, "node_modules", name, "dist") + "/";
  for (const file of report.modules) {
    assert.ok(typeof file === "string" && file.startsWith(prefix) && posix.resolve(file) === file, label);
  }
  assert.deepEqual(report.modules, formBundleModules(report.bundleInputs, run, label), label);
  assert.deepEqual(report.forms?.errors, [], label);
  if (composite) assertCompositeObservations(report.forms);
  else {
    assert.ok(report.forms.controlled && Array.isArray(report.forms.stages), label);
    assertFormObservations(report.forms);
  }
}

function checkBrowser(report, framework, identity) {
  const label = "CANDIDATE_BROWSER: " + identity.id;
  assert.deepEqual(report.installation, identity, label + " installation");
  assert.equal(report.framework, framework, label);
  assert.equal(report.passed, true, label);
  assert.equal(Object.hasOwn(report, "error"), false, label);
  assert.deepEqual(report.failures, [], label);
  checkForms(report.forms, report, identity, false);
  checkForms(report.composite, report, identity, true);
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
  if (framework === "react") {
    assert.equal(report.hydrated, true, label + " hydration");
    assert.deepEqual(report.stackRefs, {
      mounted: { hosts: ["BUTTON", "BUTTON", "DIV"], matches: [true, true, true] },
      detached: [true, true, true],
    }, label + " Stack mount and removal");
  }
  if (framework === "lit" || framework === "angular") assert.equal(report.contentTemplate, "svg", label + " projected content");
  assert.equal(report.markdown?.stage, "focused-before-navigation", label + " Markdown");
  const keyboard = report.markdown.keyboard;
  assert.deepEqual(keyboard?.map(step => step.input), ["Tab from before", "Tab from anchor", "Shift+Tab from after", "Enter"], label);
  assert.deepEqual([keyboard[0].anchorFocused, keyboard[1].afterFocused, keyboard[2].anchorFocused,
    keyboard[3].hash, keyboard[3].openedPages], [true, true, true, "#packed-markdown-approved", 0], label + " Markdown activation");
  assert.deepEqual(report.table, {
    rows: 4, cells: [1, 2, 2, 1], padding: "11px", span: 2,
    header: { scope: "col", headers: "header-group", abbr: "Pl.", lang: "fr", dir: "ltr", title: "Nombre de places", sort: "ascending" },
    cell: { headers: "header-group header-seats row-team-a", lang: "ar", dir: "rtl", title: "المقاعد", direction: "rtl" },
    referencesResolve: true, sameHeaderAfterUpdate: true,
  }, label + " Table");
  assert.deepEqual(report.viewport?.keyboard?.map(row => [row.direction, row.contentBefore?.fullyVisible, row.contentAfter?.fullyVisible]),
    [["ltr", false, true], ["rtl", false, true]], label + " Table scrolling");
  assert.equal(report.links?.disabledAX?.disabled, true, label + " Links");
  assert.equal(report.token, "#440154", label + " token");
  assert.ok(report.icon?.paths?.length > 0, label + " icon");
  checkPostcard(report.postcard?.stages, label + " Postcard");
  assert.deepEqual(report.blockquote?.stages?.map(row => [row?.stage, row?.sameElement, row?.quote?.tag, row?.quote?.cite]), [
    ["undefined", null], ["source", "https://example.test/مصدر/日本語?quote=Prêt&edition=2#نص"],
    ["changed", "../sources/別の引用?edition=3&lang=ar#مقطع"], ["empty", ""], ["cleared", null],
  ].map(([stage, cite]) => [stage, true, "BLOCKQUOTE", cite]), label + " Blockquote");
  checkBreadcrumbs(report.breadcrumbs?.stages, framework, label + " Breadcrumbs");
  assert.deepEqual(report.navList?.stages?.map(row => [row?.stage, row?.list?.tag, row?.list?.direction,
    row?.sameFirstNode, row?.items?.map(item => item.current)]),
    ["default", "horizontal", "vertical", "horizontal-again", "omitted-again"]
      .map(stage => [stage, "UL", stage.startsWith("horizontal") ? "row" : "column", true, [null, "page"]]), label + " NavList");
}

// Playwright's fixed 1280x720 viewport yields non-interlaced 8-bit RGB(A).
// Bound decoding to one frame, including one filter byte per scanline.
function verifyScreenshot(bytes, id) {
  const label = "CANDIDATE_SCREENSHOT: " + id;
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", label);
  const data = [];
  let stride;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = bytes.readUInt32BE(offset);
    const end = offset + 8 + size;
    assert.ok(end + 4 <= bytes.length, label);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    assert.equal(crc32(bytes.subarray(offset + 4, end)), bytes.readUInt32BE(end), label);
    const chunk = bytes.subarray(offset + 8, end);
    if (offset === 8) {
      assert.equal(type, "IHDR", label);
      assert.equal(size, 13, label);
      assert.deepEqual([chunk.readUInt32BE(), chunk.readUInt32BE(4), chunk[8], ...chunk.subarray(10)], [1280, 720, 8, 0, 0, 0], label);
      assert.ok(chunk[9] === 2 || chunk[9] === 6, label);
      stride = 1 + 1280 * (chunk[9] === 2 ? 3 : 4);
    } else if (type === "IDAT") data.push(chunk);
    else if (type === "IEND") {
      assert.ok(data.length && !size && end + 4 === bytes.length, label);
      const pixels = inflateSync(Buffer.concat(data), { maxOutputLength: 720 * stride });
      assert.equal(pixels.length, 720 * stride, label);
      for (let line = 0; line < pixels.length; line += stride) assert.ok(pixels[line] <= 4, label);
      return;
    }
    offset = end + 4;
  }
  assert.fail(label + " missing image data or terminator");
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
  let matrixRoot;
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
    const report = json(prefix + "browser-" + framework + ".json");
    const directory = posix.dirname(types.Bundler?.[0]?.file ?? "");
    matrixRoot ??= posix.dirname(directory);
    for (const mode of ["Bundler", "NodeNext"]) {
      assert.deepEqual(types[mode]?.map(({ line, code }) => [line, code]), [[3, 2322]], "CANDIDATE_TYPES: " + id + " " + mode);
      const diagnostic = types[mode][0];
      assert.ok(diagnostic.file.endsWith("/" + id + "/peer.mts") && diagnostic.message.includes("number"), "CANDIDATE_TYPES: " + id);
      assert.equal(diagnostic.file, posix.join(matrixRoot, id, "peer.mts"), "CANDIDATE_TYPES: " + id + " " + mode);
    }
    if (framework === "react") assert.match(records.get(prefix + "ssr.html").toString(), /<button\b[^>]*>.*Hydrate.*<\/button>/s, label + " SSR");
    const browser = prefix + "browser-" + framework;
    verifyScreenshot(records.get(browser + ".png"), id);
    assert.equal(report.consumer, posix.join(matrixRoot, id), "CANDIDATE_FORMS: " + id + " installation");
    checkBrowser(report, framework, identity);
  }
}
