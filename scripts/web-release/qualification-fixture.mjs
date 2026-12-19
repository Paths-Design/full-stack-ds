import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { peerCases } from "./qualification.mjs";
import { integrity } from "./candidate.mjs";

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
    add(browser + ".png", Buffer.from("89504e470d0a1a0a", "hex"));
    const stages = ["initial", "updated"];
    add(browser + ".json", {
      installation: { id, commit: candidate.commit, archives }, framework, passed: true, failures: [],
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
      hydrated: framework === "react", contentTemplate: "svg", markdown: { stage: "focused-before-navigation" },
      table: { rows: 4 }, links: { disabledAX: { disabled: true } }, token: "#440154", icon: { paths: ["M0 0"] },
      postcard: { stages }, blockquote: { stages }, breadcrumbs: { stages }, navList: { stages },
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
