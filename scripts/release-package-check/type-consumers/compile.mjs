import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { compilerConfig, verifyCompilerRuns } from "./verify.mjs";
import { providerCases } from "./fixtures.mjs";

const repo = fileURLToPath(new URL("../../../", import.meta.url));

function compiler(framework, consumer) {
  const local = name => join(repo, "packages/ds-" + framework, "node_modules/.bin", name);
  if (framework === "svelte") {
    const directory = process.env.FSDS_SVELTE_CHECK_ROOT ?? join(repo, "packages/ds-svelte");
    const version = root => JSON.parse(readFileSync(join(root, "node_modules/svelte/package.json"), "utf8")).version;
    assert.equal(version(directory), version(consumer), "run svelte-check with the installed peer version");
    return [join(directory, "node_modules/.bin/svelte-check"), "--tsconfig", "./tsconfig.json", "--output", "machine-verbose"];
  }
  if (framework === "angular") return [local("ngc"), "-p", "tsconfig.json"];
  return [framework === "vue" ? local("vue-tsc") : join(repo, "node_modules/.bin/tsc"), "-p", "tsconfig.json", "--pretty", "false"];
}

export function compile(consumer, framework, evidence, mode = "Bundler") {
  consumer = realpathSync(consumer);
  const folder = join(consumer, "node_modules/@fsds", framework);
  assert.equal(realpathSync(folder), folder, "installed package cannot be a workspace link");
  const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  const entry = lock.packages["node_modules/@fsds/" + framework];
  assert.equal(entry.version, JSON.parse(readFileSync(join(folder, "package.json"), "utf8")).version);
  assert.match(entry.integrity, /^sha512-/);
  const cases = providerCases(framework);
  const [tool, ...args] = compiler(framework, consumer);
  assert.ok(existsSync(tool), tool);
  const outputs = [];
  for (const group of ["positive", "negative"]) {
    const directory = mkdtempSync(join(consumer, "labels-" + group + "-"));
    const files = cases.filter(c => (c.issue === "valid") === (group === "positive"));
    const config = compilerConfig(framework, mode, files);
    writeFileSync(join(directory, "package.json"), JSON.stringify({ private: true, type: "module" }));
    for (const { file, source } of files) writeFileSync(join(directory, file), source);
    writeFileSync(join(directory, "tsconfig.json"), JSON.stringify(config));
    const result = spawnSync(tool, args, { cwd: directory, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    const report = { framework, group, entry, directory, tool, args, files, config, status: result.status,
      stdout: result.stdout, stderr: result.stderr, signal: result.signal, error: result.error?.message };
    mkdirSync(evidence, { recursive: true });
    writeFileSync(join(evidence, group + ".json"), JSON.stringify(report, null, 2));
    outputs.push(report);
  }
  verifyCompilerRuns(framework, outputs, mode);
  return outputs;
}

export function compileMatrix(consumer, framework, evidence) {
  return Object.fromEntries(["Bundler", "NodeNext"].map(mode => [
    mode, compile(consumer, framework, join(evidence, mode), mode),
  ]));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , consumer, framework, evidence] = process.argv;
  const matrix = compileMatrix(consumer, framework, evidence);
  for (const [mode, outputs] of Object.entries(matrix)) {
    for (const { group, status } of outputs) console.log(framework, mode, group, status);
  }
}
