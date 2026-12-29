import { valid, validComposite } from "../release-package-check/form-fixture.mjs";
import { postcardCases, breadcrumbCases, crumbLabels } from "./composition.mjs";
import { crc32, deflateSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { peerCases } from "./qualification.mjs";
import { integrity } from "./candidate.mjs";

function chunk(type, data) {
  const bytes = Buffer.alloc(12 + data.length);
  bytes.writeUInt32BE(data.length);
  bytes.write(type, 4);
  data.copy(bytes, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}
const screenshot = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"),
  chunk("IHDR", Buffer.from("00000500000002d00802000000", "hex")),
  chunk("IDAT", deflateSync(Buffer.alloc((1280 * 3 + 1) * 720))), chunk("IEND", Buffer.alloc(0))]);

// Only used by the controlled publisher tests. Each record can be independently
// corrupted and rehashed without changing the archives or other observations.
export function fixtureEvidence(root, candidate) {
  const records = [];
  const add = (path, data) => {
    const bytes = typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data);
    writeFileSync(join(root, path), bytes);
    records.push({ path, integrity: integrity(bytes) });
  };
  const api = {};
  add("payloads.json", candidate.packages.map(({ name, version, integrity }) => ({ name, version, integrity })));
  add("missing-iconography.log", JSON.stringify({ status: 1, requests: [["@fsds/iconography", 404]] }) + "\nE404 @fsds/iconography");
  for (const { id, framework, peers } of peerCases) {
    const prefix = id + "-";
    api[framework + "/."] = [framework === "angular" ? "ButtonComponent" : framework === "lit" ? "ButtonElement" : "Button"];
    const packages = { "": { dependencies: { ...peers } } };
    for (const [name, version] of Object.entries(peers)) packages["node_modules/" + name] = { version };
    const archives = {};
    for (const name of ["@fsds/" + framework, "@fsds/tokens", "@fsds/iconography"]) {
      const row = candidate.packages.find(pkg => pkg.name === name);
      archives[name] = { version: row.version, integrity: row.integrity };
      packages["node_modules/" + name] = { ...archives[name], resolved: "http://127.0.0.1:8080/" + name + "/archive.tgz" };
    }
    add(prefix + "package-lock.json", { packages });
    add(prefix + "install.log", { status: 0 });
    const errors = [{ file: "/" + id + "/peer.mts", line: 3, code: 2322, message: "Type 'number' is not assignable to type 'string'." }];
    add(prefix + "peer-types.json", { Bundler: errors, NodeNext: errors });
    if (framework === "react") add(prefix + "ssr.html", "<button>Hydrate</button>");
    const browser = prefix + "browser-" + framework;
    add(browser + ".png", screenshot);

    const runtime = { framework, consumer: "/" + id, node: "22.19.0",
      browser: { engine: "chromium", version: "148.0.0" } };
    const formIdentity = {
      ...runtime,
      passed: true, package: { name: "@fsds/" + framework, version: archives["@fsds/" + framework].version },
      peer: { name: Object.keys(peers)[0], version: Object.values(peers)[0] },
      bundleInputs: ["node_modules/@fsds/" + framework + "/dist/index.js", "<stdin>"],
      modules: [runtime.consumer + "/node_modules/@fsds/" + framework + "/dist/index.js"],
    };
    add(browser + ".json", {
      forms: { ...formIdentity, forms: valid() },
      composite: { ...formIdentity, forms: { ...validComposite(), errors: [] } },
      installation: { id, commit: candidate.commit, archives }, ...runtime, passed: true, failures: [],
      controls: ["switch", "text-field", "tabs", "dialog"], activation: { enabledCounts: [0, 1, 2], disabledCount: 1 },
      tabsDisabled: { disabledPositions: ["start", "middle", "end"],
        trace: ["ArrowRight", "ArrowRight", "ArrowLeft", "Home", "End", "ArrowLeft"].map((key, i) => {
          const focused = i % 2 === 0 ? "updates" : "overview";
          return { key, focused, selected: focused };
        }) },
      dismissal: { controls: ["dismiss-alert", "dismiss-alert-notice", "dismiss-chip"].map(id => ({ id, name: "إغلاق 日本語", keyboardActivations: 2 })) },
      selectSearch: { cases: [
        { id: "default", query: "aLpHa", options: ["Alpha العربية"], selectedLabel: "Beta 日本語" },
        { id: "custom", query: "秘密", options: ["Beta 日本語"], selectedLabel: "Alpha العربية",
          queryCalls: ["a", "b", "c"].map(value => ({ value, term: "秘密" })) },
      ] },
      ...(framework === "react" ? { stackRefs: {
        mounted: { hosts: ["BUTTON", "BUTTON", "DIV"], matches: [true, true, true] },
        detached: [true, true, true],
      } } : {}),
      hydrated: framework === "react", contentTemplate: "svg", markdown: { stage: "focused-before-navigation", keyboard: [
        { input: "Tab from before", anchorFocused: true }, { input: "Tab from anchor", afterFocused: true },
        { input: "Shift+Tab from after", anchorFocused: true }, { input: "Enter", hash: "#packed-markdown-approved", openedPages: 0 },
      ] },
      table: {
        rows: 4, cells: [1, 2, 2, 1], padding: "11px", span: 2, referencesResolve: true, sameHeaderAfterUpdate: true,
        header: { headers: "header-group", scope: "col", abbr: "Pl.", lang: "fr", dir: "ltr", title: "Nombre de places", sort: "ascending" },
        cell: { headers: "header-group header-seats row-team-a", lang: "ar", dir: "rtl", title: "المقاعد", direction: "rtl" },
      },
      viewport: { keyboard: ["ltr", "rtl"].map(direction => ({ direction, contentBefore: { fullyVisible: false }, contentAfter: { fullyVisible: true } })) },
      links: { disabledAX: { disabled: true } }, token: "#440154", icon: { paths: ["M0 0"] },
      postcard: { stages: postcardCases.map(postcardFixture) },
      blockquote: { stages: ["undefined", "source", "changed", "empty", "cleared"].map((stage, i) => ({
        stage, sameElement: true, quote: { tag: "BLOCKQUOTE", cite: [null, "https://example.test/مصدر/日本語?quote=Prêt&edition=2#نص", "../sources/別の引用?edition=3&lang=ar#مقطع", "", null][i] },
      })) },
      breadcrumbs: { stages: breadcrumbCases.map(row => breadcrumbFixture(framework, row)) },
      navList: { stages: ["default", "horizontal", "vertical", "horizontal-again", "omitted-again"]
        .map((stage, i) => ({ stage, list: { tag: "UL", direction: i % 2 ? "row" : "column" }, sameFirstNode: true, items: [{ current: null }, { current: "page" }] })) },
    });
  }
  add("api.json", api);
  for (const row of candidate.packages) row.qualification.evidence = records;
}

export function rewriteRecord(root, candidate, name, mutate) {
  const path = join(root, name);
  const data = JSON.parse(readFileSync(path, "utf8"));
  mutate(data);
  writeFileSync(path, JSON.stringify(data));
  for (const row of candidate.packages) row.qualification.evidence.find(record => record.path === name).integrity = integrity(readFileSync(path));
}

function postcardFixture({ stage, stats, name, direction, width, displayName, username, language, body, iso }) {
  return {
    stage, width, stats, body, timestamp: { datetime: iso, text: iso },
    article: { tag: "ARTICLE", label: name, direction, fontFamily: "Arial", fontSize: "16px" },
    viewport: { language, width, left: 0, right: width, clientWidth: width, scrollWidth: width },
    textGeometry: [displayName, username, iso, body, ...stats].map(text => ({
      text, width: 120, height: 16, scrollWidth: 120, clientWidth: 120, visibility: "visible",
      rects: [{ left: 8, right: 128 }], clipping: [],
    })),
  };
}

function breadcrumbFixture(framework, { stage, ...expected }) {
  const { ids, label, language, separator } = expected;
  const node = (role, value) => ({ role: { value: role }, name: { value }, ignored: false });
  const content = JSON.stringify(separator).replace("\\n", "\\a ") + ' / ""';
  return {
    stage, expected, structure: { tag: "NAV", list: "OL", direction: "rtl", ids },
    consumer: { width: 240, clientWidth: 240, scrollWidth: 240, language },
    nativeTabAndEnter: stage === "initial",
    roots: ids.map((id, index) => ({
      tag: id === "b" && framework === "lit" ? "FSDS-BREADCRUMBS-ITEM" : "LI",
      className: "crumb-item crumb-" + id, pseudo: index && separator ? [{ content }] : [],
      link: { text: crumbLabels[id], href: "#crumb-" + id, title: "Authored " + id, language: "ar", current: id === "c" ? "page" : null },
    })),
    ax: [node("navigation", label), node("list", ""), ...ids.flatMap(id => [
      node("listitem", ""), node("link", crumbLabels[id]), node("StaticText", crumbLabels[id]),
    ])],
  };
}
