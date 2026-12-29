#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { publicSurface } from "./api.mjs";
import { assertIOSInputPayload } from "./native-ios.mjs";
import { assertNativeInputPayload } from "./native-input.mjs";
import { assertReleasePayload } from "./payload.mjs";
import { registryChecks, writeCandidate } from "./matrix.mjs";
import { integrity } from "./registry.mjs";
import { verifyBrowsers } from "./browser.mjs";
import { mixedRuntimeFixture, runtimeFixture } from "./runtime.mjs";
import { verifyNativeBundles } from "./native.mjs";
import { verifyPackageWatch } from "./watch.mjs";
import { nativeCases, webCases } from "../public-types-consumer/fixtures.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const evidence = realpathSync(mkdtempSync(join(tmpdir(), "fsds-release-packages-")));
const artifacts = join(evidence, "tarballs");
const consumer = join(evidence, "consumer");
mkdirSync(artifacts);
mkdirSync(consumer);
console.log("Release package evidence: " + evidence);
function run(label, command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });
  writeFileSync(join(evidence, label + ".log"), `command: ${command} ${args.join(" ")}\ncwd: ${cwd}\nexit: ${result.status}\nstdout:\n${result.stdout ?? ""}\nstderr:\n${result.stderr ?? ""}`);
  if (result.error) throw result.error;
  assert.equal(result.status, 0, label + " failed; inspect " + evidence);
  return result.stdout;
}

if (process.argv.includes("--watch-only")) {
  await verifyPackageWatch({ repo, evidence });
  console.log("Library watch builds verified: " + evidence);
  process.exit(0);
}

// The build and payload helpers are exercised before the expensive consumer checks.
run("module-build-unit", process.execPath, ["--test", join(repo, "scripts/emit-commonjs-facades.test.mjs"), join(repo, "scripts/release-package-check/payload.test.mjs"), join(repo, "scripts/release-package-check/watch.test.mjs"), join(repo, "packages/ds-iconography/build/ownership.test.mjs")], repo);

// Pack runs each package's prepack build before checking its emitted payload.
const web = process.argv.includes("--web");
const destination = process.argv.indexOf("--candidate-dir");
if (destination !== -1) assert.ok(web && process.argv[destination + 1], "candidate requires --web and a directory");
const initialCommit = destination === -1 ? null : run("revision", "git", ["rev-parse", "HEAD"], repo).trim();
if (initialCommit) assert.equal(run("tree", "git", ["status", "--porcelain"], repo), "", "dirty candidate before qualification");
const names = ["iconography", "tokens", "react", "vue", "svelte", "angular", "lit"];
if (!web) names.push("react-native");
const sources = Object.fromEntries(names.map(name => [name, JSON.parse(readFileSync(join(repo, `packages/ds-${name}/package.json`), "utf8"))]));
const licenseText = readFileSync(join(repo, "LICENSE"), "utf8");
const noticeText = readFileSync(join(repo, "THIRD_PARTY_NOTICES"), "utf8");
const ledger = JSON.parse(readFileSync(join(repo, "packages/ds-iconography/emission-ledger.json"), "utf8"));
const iconOutputs = new Map(ledger.rows.flatMap(row => row.attachments.map(item => [item.relPath.replace("packages/ds-iconography/", ""), item.ref])));
const runtimeOutputs = ["index.mjs", "index.d.ts"];
for (const file of runtimeOutputs) assert.ok(iconOutputs.has(file), "Missing ledger binding for " + file);
// SHA-256 of sorted JSON archive paths. Only bundler content hashes are normalized.
// Inspect list-<package>.log and review every changed path before updating.
const inventory = {
  tokens: "ad190476dd73a610b5b369f526d109a4edfaa0c3868665b06b8394180c52ecc0",
  react: "8c0e05c49a57eecdd15e58a3776104a0ce1f16ca640ab34b556cdd15ab6447d1",
  vue: "0786222727a2b02c501fa251755b83b6f58a8a3f10c6b309f7c2b5410eec2d99",
  svelte: "d94d70ac147441aabae10f64006024c8431329fd429f561d312fa037aa728e6d",
  angular: "60dcb834d4749c351f16ecc984cb7e49bcca9860f7beef9a4fe885265c1e83e5",
  lit: "90ddecb6d2cc9be3341adb870e4f54b612060f165511f890f598a0d9b950ba7d",
  "react-native": "b495544c75e1743f8e4fcd12e59072da54522215f776be2e68b1a4cc2ce0f59d",
  iconography: ["index.mjs", "index.d.ts", "README.md", "LICENSE", "THIRD_PARTY_NOTICES", "package.json"],
};
const tarballs = [];
const payloads = [];
for (const name of names) {
  const source = sources[name];
  const directory = join(repo, `packages/ds-${name}`);
  run("pack-" + name, "pnpm", ["pack", "--pack-destination", artifacts], directory);
  const tarball = join(artifacts, source.name.replace(/^@/, "").replaceAll("/", "-") + "-" + source.version + ".tgz");
  assert.ok(existsSync(tarball), "Missing " + tarball);
  tarballs.push(tarball);
  const listing = run("list-" + name, "tar", ["-tzf", tarball], consumer).trimEnd().split("\n");
  const details = run("entries-" + name, "tar", ["-tvzf", tarball], consumer).trimEnd().split("\n");
  assert.equal(details.length, listing.length, "Archive listing must preserve every entry");
  assert.equal(new Set(listing).size, listing.length, "Duplicate archive entries are forbidden");
  listing.forEach((entry, i) => {
    assert.match(entry, /^package\/[A-Za-z0-9_./@-]+$/, "Unexpected archive path");
    assert.ok(!entry.split("/").some(part => part === "." || part === ".."), "Archive traversal forbidden");
    assert.ok(details[i].startsWith("-") || details[i].startsWith("d"), "Archive links and special files are forbidden");
  });
  const unpacked = join(evidence, "unpacked-" + name);
  mkdirSync(unpacked);
  run("extract-" + name, "tar", ["-xzf", tarball, "-C", unpacked], consumer);
  const files = new Map(listing.filter((_, i) => details[i].startsWith("-")).map(entry => [entry.slice(8), readFileSync(join(unpacked, entry))]));
  const manifest = JSON.parse(files.get("package.json").toString("utf8"));
  const expected = {
    name: source.name, version: source.version, directory: `packages/ds-${name}`, licenseText,
    ...(name === "tokens" ? {} : { noticeText }),
    dependencies: name === "tokens" || name === "iconography" ? {} : { "@fsds/iconography": sources.iconography.version },
    requiredExports: Object.keys(source.exports), exports: source.exports, peerDependencies: source.peerDependencies, inventory: inventory[name],
    requiredFiles: name === "iconography" ? runtimeOutputs :
      ["react", "lit"].includes(name) ? ["dist/index.d.cts", "dist/primitives/index.d.cts"] : [],
    wildcardWitnesses: {},
  };
  const checked = assertReleasePayload({ manifest, files, expected });
  if (name === "react-native") {
    assertNativeInputPayload(directory, files);
    assertIOSInputPayload(directory, files);
  }
  if (["react", "vue", "lit"].includes(name)) {
    const facadeTargets = Object.values(manifest.exports).filter(value => value && typeof value === "object" && typeof value.require === "string").map(value => value.require.slice(2));
    assert.deepEqual([...files.keys()].filter(path => path.endsWith(".cjs")).sort(), facadeTargets.sort(), name + ": only public CommonJS facades may be packed");
    for (const path of facadeTargets) assert.match(files.get(path).toString("utf8"), /^"use strict";\n\/\/ Node >=22\.19: share the canonical ESM implementation\.\nmodule\.exports = require\("\.\/index\.js"\);\n$/, name + ": CommonJS entry must forward to its ESM sibling");
    assert.ok(![...files.keys()].some(path => path.endsWith(".cjs.map")), name + ": stale CommonJS implementation map packed");
  }
  if (["react", "lit"].includes(name)) {
    const queue = ["dist/index.d.ts", "dist/primitives/index.d.ts", "dist/index.d.cts", "dist/primitives/index.d.cts"];
    const visited = new Set();
    for (const entry of queue) {
      if (visited.has(entry)) continue;
      visited.add(entry);
      const source = files.get(entry);
      assert.ok(source, "Missing reachable declaration: " + name + "/" + entry);
      for (const imported of ts.preProcessFile(source.toString("utf8"), true, true).importedFiles) {
        if (!imported.fileName.startsWith(".")) continue;
        const found = ts.resolveModuleName(imported.fileName, join(unpacked, "package", entry), {
          moduleResolution: ts.ModuleResolutionKind.NodeNext, module: ts.ModuleKind.NodeNext,
        }, ts.sys).resolvedModule;
        assert.ok(found, "Unresolved declaration edge: " + name + "/" + entry + " -> " + imported.fileName);
        const path = found.resolvedFileName.slice(join(unpacked, "package").length + 1);
        assert.ok(files.has(path) && /\.d\.(?:ts|mts|cts)$/.test(path), "Declaration edge escapes packed graph: " + path);
        queue.push(path);
      }
    }
    writeFileSync(join(evidence, "declarations-" + name + ".json"), JSON.stringify({ entries: [...visited].sort(), passed: true }, null, 2));
  }
  if (name === "iconography") for (const file of runtimeOutputs) {
    assert.equal("sha256:" + createHash("sha256").update(files.get(file)).digest("hex"), iconOutputs.get(file), "Packed icon runtime differs from ledger: " + file);
  }
  payloads.push({ ...checked, integrity: integrity(readFileSync(tarball)), sha256: createHash("sha256").update(readFileSync(tarball)).digest("hex"), files: [...files.keys()].sort() });
  console.log(name + ": packed exports, notices, and file inventory verified");
}
writeFileSync(join(evidence, "payloads.json"), JSON.stringify(payloads, null, 2));
writeFileSync(join(consumer, "package.json"), JSON.stringify({ name: "release-packages-consumer", private: true, version: "1.0.0", type: "module" }));
run("install", "npm", ["install", "--ignore-scripts", "--legacy-peer-deps", "--offline", "--package-lock=false", "--no-audit", "--no-fund", "--cache", join(evidence, "npm-cache"), ...tarballs], consumer);
for (const name of names) {
  const installed = join(consumer, "node_modules/@fsds", name);
  assert.equal(realpathSync(installed), installed, name + " must be installed from tarball");
}
const peers = [
  ["react", "react"], ["react-dom", "react"], ["@types/react", "react"], ["@types/react-dom", "react"],
  ["vue", "vue"], ["svelte", "svelte"], ["lit", "lit"],
  ["@angular/core", "angular"], ["@angular/common", "angular"], ["rxjs", "angular"],
  ["react-native", "react-native"], ["react-native-svg", "react-native"],
];
for (const [name, framework] of peers) {
  if (web && framework === "react-native") continue;
  const resolver = createRequire(join(repo, `packages/ds-${framework}/package.json`));
  const source = resolver.resolve.paths(name)?.map(directory => join(directory, name)).find(directory => existsSync(join(directory, "package.json")) && JSON.parse(readFileSync(join(directory, "package.json"), "utf8")).name === name);
  assert.ok(source, "Missing pinned peer " + name);
  const destination = join(consumer, "node_modules", name);
  mkdirSync(dirname(destination), { recursive: true });
  symlinkSync(realpathSync(source), destination, "dir");
}

const api = publicSurface(consumer, names.filter(name => name !== "react-native" && name !== "tokens"));
writeFileSync(join(evidence, "api.json"), JSON.stringify(api, null, 2));
// Public declaration names grouped by entry. Compare api.json before changing
// the baseline. The type fixtures separately check representative signatures.
assert.equal(createHash("sha256").update(JSON.stringify(api)).digest("hex"),
  "25966bfdea677b0832e46b37681ee262d0483dc6899d103bb21b638756ca8065", "Public API drift. Inspect " + join(evidence, "api.json"));
for (const id of ["react", "vue", "svelte", "angular", "lit"]) {
  const suffix = id === "angular" ? "Component" : id === "lit" ? "Element" : "";
  for (const component of ["Button", "Dialog", "Switch", "Tabs", "TabsList", "TabsTab", "TabsPanel", "TextField", "Icon", "NavTree"]) {
    assert.ok(api[id + "/."].includes(component + suffix), id + " missing " + component + suffix);
  }
}
const css = ["tokens/tokens.css", "react/styles.css", "react/primitives/styles.css", "vue/styles.css", "svelte/styles.css", "angular/styles.css"];
const valid = css.map(path => `import "@fsds/${path}";`).join("\n") + '\nimport tokens from "@fsds/tokens/generated/resolved.tokens.json" with { type: "json" };\nconst value: string = tokens.core.color.datavis.viridis["1"].$value;\nvoid value;\n';
for (const mode of ["Bundler", "NodeNext"]) for (const invalid of [false, true]) {
  const label = "styles-json-" + mode + (invalid ? "-invalid" : "-valid");
  const file = join(consumer, label + ".mts");
  writeFileSync(file, valid + (invalid ? 'import "@fsds/react/not-a-real-stylesheet.css";\n' : ""));
  const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([file], { noEmit: true, strict: true, skipLibCheck: false, noUncheckedSideEffectImports: true, resolveJsonModule: true, types: [], target: ts.ScriptTarget.ES2022, module: mode === "Bundler" ? ts.ModuleKind.ESNext : ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind[mode] }));
  const messages = diagnostics.map(diagnostic => ({ code: diagnostic.code, message: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n") }));
  writeFileSync(join(evidence, label + ".json"), JSON.stringify(messages, null, 2));
  if (invalid) {
    assert.equal(messages.length, 1, label);
    assert.equal(messages[0].code, 2882, label);
    assert.match(messages[0].message, /not-a-real-stylesheet/);
  } else assert.deepEqual(messages, [], label);
  console.log(label + ": " + (invalid ? "rejected intended TS2882" : "accepted"));
}
// Reuse the public API contract against these exact eight installed tarballs.
const modes = [
  { id: "bundler", extension: "ts", module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler },
  { id: "nodenext-esm", extension: "mts", module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
  { id: "nodenext-cjs", extension: "cts", module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
];
function checkPublicTypes(group, mode, fixtures) {
  const cases = fixtures.map(fixture => {
    const label = [group, mode.id, fixture.name].join("-");
    const file = join(consumer, label + "." + mode.extension);
    writeFileSync(file, fixture.source);
    return { fixture, label, file };
  });
  // Modules share one declaration graph. Keep every diagnostic and reject
  // any outside a fixture, including failures in installed declarations.
  const inputs = new Map(cases.map(row => [row.file, []]));
  assert.equal(inputs.size, fixtures.length, "duplicate fixture");
  const program = ts.createProgram([...inputs.keys()], { noEmit: true, strict: true, skipLibCheck: false, ...(group === "native" ? { lib: ["lib.es2022.d.ts"] } : {}), target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, types: [], module: mode.module, moduleResolution: mode.moduleResolution });
  for (const file of inputs.keys()) assert.ok(ts.isExternalModule(program.getSourceFile(file)), "Type fixture must be a module: " + file);
  const external = [];
  for (const diagnostic of ts.getPreEmitDiagnostics(program)) {
    const file = diagnostic.file?.fileName;
    (inputs.get(file) ?? external).push({ code: diagnostic.code, file, start: diagnostic.start, message: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n") });
  }
  writeFileSync(join(evidence, group + "-" + mode.id + "-external.json"), JSON.stringify(external, null, 2));
  assert.deepEqual(external, [], "unexpected diagnostics outside consumer fixtures: " + JSON.stringify(external.slice(0, 2)));
  for (const { file, fixture, label } of cases) {
    const messages = inputs.get(file);
    writeFileSync(join(evidence, label + ".json"), JSON.stringify(messages, null, 2));
    if (fixture.error) {
      const allowed = Array.isArray(fixture.error) ? fixture.error : [fixture.error];
      assert.equal(messages.length, fixture.count ?? 1, label + ": diagnostic count");
      assert.ok(messages.every(message => allowed.includes(message.code)), label + ": wrong diagnostic " + JSON.stringify(messages));
      assert.ok(messages.some(message => message.message.includes(fixture.fragment)), label + ": missing intended coordinate");
    } else assert.deepEqual(messages, [], label);
    console.log(label + ": " + (fixture.error ? "rejected intended public type error" : "accepted"));
  }
}
for (const mode of modes) checkPublicTypes("web", mode, webCases);
if (!web) checkPublicTypes("native", modes[0], nativeCases);

// Framework-specific compilation follows the Node entry checks.
for (const format of ["esm", "cjs"]) {
  const file = "runtime-" + format + ".mjs";
  writeFileSync(join(consumer, file), runtimeFixture(format));
  run("runtime-" + format, process.execPath, [file], consumer);
}
for (const first of ["esm", "cjs"]) {
  const file = "runtime-mixed-" + first + ".mjs";
  writeFileSync(join(consumer, file), mixedRuntimeFixture(first));
  run("runtime-mixed-" + first, process.execPath, [file], consumer);
}
await verifyBrowsers({ repo, consumer, evidence });
if (web) {
  const result = await registryChecks({ repo, evidence, tarballs });
  for (const [i, archive] of result.archives.entries()) assert.equal(integrity(archive.bytes), payloads[i].integrity, "Archive changed after qualification");
  if (destination !== -1) writeCandidate({ ...result, initialCommit, repo, target: resolve(process.argv[destination + 1]), evidence });
} else {
  await verifyNativeBundles({ repo, consumer, evidence });
  await verifyPackageWatch({ repo, evidence });
}
console.log("Release checks completed without public publication: " + evidence);
