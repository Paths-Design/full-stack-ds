import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { verifyCompilerRuns } from "./verify.mjs";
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

export function compile(consumer, framework, evidence) {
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
    const config = {
      compilerOptions: {
        target: "ES2022", module: "ESNext", moduleResolution: "Bundler", types: [],
        strict: true, noEmit: true, skipLibCheck: false, isolatedModules: true, verbatimModuleSyntax: true,
        ...(framework === "react" ? { jsx: "react-jsx" } : {}),
        ...(framework === "angular" ? { experimentalDecorators: true, useDefineForClassFields: false } : {}),
      },
      ...(framework === "angular" ? { angularCompilerOptions: { strictTemplates: true } } : {}),
      ...(framework === "vue" ? { vueCompilerOptions: { strictTemplates: true } } : {}),
      include: files.map(c => "./" + c.file),
    };
    for (const { file, source } of files) writeFileSync(join(directory, file), source);
    writeFileSync(join(directory, "tsconfig.json"), JSON.stringify(config));
    const result = spawnSync(tool, args, { cwd: directory, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    const report = { framework, group, entry, directory, tool, args, files, config, status: result.status,
      stdout: result.stdout, stderr: result.stderr, signal: result.signal, error: result.error?.message };
    mkdirSync(evidence, { recursive: true });
    writeFileSync(join(evidence, group + ".json"), JSON.stringify(report, null, 2));
    outputs.push(report);
  }
  verifyCompilerRuns(framework, outputs);
  return outputs;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , consumer, framework, evidence] = process.argv;
  const outputs = compile(consumer, framework, evidence);
  for (const { group, status, stdout, stderr, error } of outputs) console.log(framework, group, status, error ?? "", (stdout + stderr).slice(0, 720));
}
