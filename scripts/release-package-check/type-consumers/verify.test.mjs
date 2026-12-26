import test from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile } from "./compile.mjs";
import { providerCases } from "./fixtures.mjs";
import { verifyCompilerRuns } from "./verify.mjs";
import { fileURLToPath } from "node:url";
import { listComponentContracts } from "../../../packages/ds-codegen/src/contracts-fs.ts";

function stringProperties() {
  const root = fileURLToPath(new URL("../../../packages/ds-contracts", import.meta.url));
  const result = new Map();
  for (const { name, absPath } of listComponentContracts(root)) {
    const { props, messages } = JSON.parse(readFileSync(absPath, "utf8"));
    const keys = Object.values(props ?? {}).flatMap(group => group.members ?? [])
      .filter(prop => prop.required && (prop.propType?.kind ?? prop.type) === "string").map(prop => prop.name);
    for (const message of Object.values(messages ?? {})) {
      if (message.sourceProp) assert.ok(keys.includes(message.sourceProp), name + "." + message.sourceProp);
    }
    if (keys.length) result.set(name, keys);
  }
  assert.ok(result.has("Select") && result.has("OTP"), "required consumer contracts");
  return result;
}

test("the imported compiler rejects accepted omissions and retains both reports", t => {
  const consumer = mkdtempSync(join(tmpdir(), "fsds-label-compiler-"));
  const evidence = join(consumer, "receipt");
  const folder = "node_modules/@fsds/react";
  const version = "1.0.0";
  t.after(() => rmSync(consumer, { recursive: true, force: true }));
  mkdirSync(join(consumer, folder), { recursive: true });
  writeFileSync(join(consumer, folder, "package.json"), JSON.stringify({ version }));
  writeFileSync(join(consumer, "package-lock.json"), JSON.stringify({
    packages: { [folder]: { version, integrity: "sha512-test" } },
  }));
  const spawn = t.mock.method(childProcess, "spawnSync", () => ({
    status: 0, signal: null, stdout: "", stderr: "",
  }));
  syncBuiltinESMExports();
  try {
    assert.throws(() => compile(consumer, "react", evidence), /compiler must reject invalid examples/);
    assert.equal(spawn.mock.callCount(), 2);
    for (const group of ["positive", "negative"]) {
      const report = JSON.parse(readFileSync(join(evidence, group + ".json"), "utf8"));
      assert.equal(report.group, group);
      assert.equal(report.status, 0);
    }
  } finally {
    spawn.mock.restore();
    syncBuiltinESMExports();
  }
});

function reports(framework, mode = "Bundler") {
  return ["positive", "negative"].map(group => {
    const files = providerCases(framework).filter(c => (c.issue === "valid") === (group === "positive"));
    const status = group === "positive" ? 0 : ["angular", "svelte"].includes(framework) ? 1 : 2;
    const lines = status === 0 ? [] : files.map(({ file, key, issue, source }) => {
      const missing = issue === "missing";
      const rejected = issue === "wrong" ? "number" : issue;
      const message = missing ? "Property '" + key + "' is missing in type '{}'." : "Type '" + rejected + "' is not assignable to type 'string'.";
      const code = missing ? 2741 : 2322;
      const line = source.split("\n").findIndex(l => /^<[^ ]+ .*\/>$|^template: |^const bindings: /.test(l)) + 1;
      assert.ok(line > 0);
      if (framework === "svelte") return "167 " + JSON.stringify({ type: "ERROR", source: "ts", filename: file, code, message, start: { line: line - 1 } });
      if (framework === "angular") return file + ":" + line + ":13 - error " + (missing ? "NG8008: Required input '" + key + "' must be specified." : "TS2322: " + message);
      if (framework === "vue" && missing) return file + "(" + line + ",2): error TS2345: Argument is not assignable.\n  " + message;
      return file + "(" + line + ",7): error TS" + code + ": " + message;
    });
    const directory = "/consumer/labels-" + group;
    if (framework === "svelte") {
      const errors = lines.length;
      lines.unshift("166 START " + JSON.stringify(directory));
      lines.push("168 COMPLETED " + files.length + " FILES " + errors + " ERRORS 0 WARNINGS " + errors + " FILES_WITH_PROBLEMS");
    }
    const config = {
      compilerOptions: {
        target: "ES2022", module: mode === "Bundler" ? "ESNext" : "NodeNext", moduleResolution: mode, types: [],
        strict: true, noEmit: true, skipLibCheck: false, isolatedModules: true, verbatimModuleSyntax: true,
        ...(framework === "react" ? { jsx: "react-jsx" } : {}),
        ...(framework === "angular" ? { experimentalDecorators: true, useDefineForClassFields: false } : {}),
      },
      ...(framework === "angular" ? { angularCompilerOptions: { strictTemplates: true } } : {}),
      ...(framework === "vue" ? { vueCompilerOptions: { strictTemplates: true } } : {}),
      include: files.map(c => "./" + c.file),
    };
    return { framework, group, files, config, directory, signal: null, stdout: lines.join("\n"), stderr: "", status };
  });
}

for (const framework of ["angular", "vue", "svelte", "react", "lit"]) {
  test(framework + " rejects Bundler receipts substituted for NodeNext", () => {
    verifyCompilerRuns(framework, reports(framework, "NodeNext"), "NodeNext");
    assert.throws(() => verifyCompilerRuns(framework, reports(framework), "NodeNext"), /compiler configuration/);
  });
  for (const [name, mutate] of [
    ["disabled strictness", config => { config.compilerOptions.strict = false; }],
    ["skipLibCheck", config => { config.compilerOptions.skipLibCheck = true; }],
    ["source alias", config => { config.compilerOptions.paths = { "@fsds/*": ["../../packages/ds-*/src"] }; }],
    ["missing valid input", config => { config.include.pop(); }],
  ]) test(framework + " rejects " + name, () => {
    const runs = reports(framework);
    mutate(runs[0].config);
    assert.throws(() => verifyCompilerRuns(framework, runs), /compiler configuration/);
  });
  test(framework + " requires localized calls and rejects omissions, numbers, null and undefined", () => {
    const runs = reports(framework);
    const required = stringProperties();
    assert.deepEqual(runs[0].files.map(f => f.file.split("-")[0]).sort(), [...required.keys()].sort());
    assert.equal(runs[0].files.length, required.size);
    assert.equal(runs[1].files.length, [...required.values()].flat().length * 4);
    for (const [name, keys] of required) for (const key of keys) {
      const inputs = runs[1].files.filter(input => input.file.startsWith(name + "-") && input.key === key);
      assert.deepEqual(inputs.map(input => input.issue), ["missing", "wrong", "undefined", "null"]);
      for (const { issue, source } of inputs.slice(2)) {
        const binding = {
          react: key + "={" + issue + "}", svelte: key + "={" + issue + "}",
          angular: "[" + key + ']="' + issue + '"', vue: ":" + key + "='" + issue + "'",
          lit: '"' + key + '": ' + issue,
        }[framework];
        assert.ok(source.includes(binding), binding);
      }
    }
    verifyCompilerRuns(framework, runs);
  });
  for (const [name, mutate] of [
    ["compiler signal", r => { r[1].signal = "SIGKILL"; }],
    ["accepted omissions", r => { r[1].status = 0; }],
    ["missing positive execution", r => { r.shift(); }],
    ["uncompiled positive", r => { r[0].status = 1; }],
    ["stale fixture", r => { r[1].files[2].source += " "; }],
    ["missing report text", r => { r[1].stdout = ""; }],
    ["duplicate filename", r => { r[1].stdout = r[1].stdout.replace("OTP-missing-label.", "OTP-missing-fieldLabel."); }],
    ["unrelated property", r => { r[1].stdout = r[1].stdout.replace("'label'", "'value'"); }],
    ["unresolved import", r => { r[1].stdout = r[1].stdout.replace(/NG8008|2741|2345/, "2307"); }],
    ["incorrect primitive", r => { r[1].stdout = r[1].stdout.replace("'number'", "'boolean'"); }],
    ["unrelated null diagnostic", r => { r[1].stdout = r[1].stdout.replace("'null'", "'undefined'"); }],
    ["unrelated undefined diagnostic", r => { r[1].stdout = r[1].stdout.replace("'undefined'", "'number'"); }],
    ["unrelated source location", r => { r[1].stdout = r[1].stdout.replace(/\(\d+,|:\d+:13|"line":\d+/, x => x.replace(/\d+/, "61")); }],
  ]) test(framework + " rejects " + name, () => {
    const runs = reports(framework);
    mutate(runs);
    assert.throws(() => verifyCompilerRuns(framework, runs));
  });
}

for (const [name, mutate] of [
  ["no positive execution", runs => { runs[0].stdout = ""; }],
  ["missing completion", runs => { runs[1].stdout = runs[1].stdout.split("\n").slice(0, -1).join("\n"); }],
  ["completion before final diagnostic", runs => {
    const lines = runs[1].stdout.split("\n");
    lines.splice(1, 0, lines.pop());
    runs[1].stdout = lines.join("\n");
  }],
  ["duplicate completion", runs => { runs[1].stdout += "\n" + runs[1].stdout.split("\n").at(-1); }],
  ["fatal stderr after expected diagnostics", runs => { runs[1].stderr = "Error: checker failed after diagnostics"; }],
  ["unparsed output", runs => { runs[0].stdout = runs[0].stdout.replace("\n", "\nfailed to load compiler\n"); }],
  ["wrong invocation", runs => { runs[1].stdout = runs[1].stdout.replace("labels-negative", "labels-positive"); }],
  ["empty input set", runs => { runs[0].stdout = runs[0].stdout.replace(/\d+ FILES /, "0 FILES "); }],
  ["wrong error total", runs => { runs[1].stdout = runs[1].stdout.replace(/\d+ ERRORS/, "0 ERRORS"); }],
  ["hidden warning", runs => { runs[1].stdout = runs[1].stdout.replace("0 WARNINGS", "1 WARNINGS"); }],
  ["wrong affected file count", runs => { runs[1].stdout = runs[1].stdout.replace(/\d+ FILES_WITH/, "1 FILES_WITH"); }],
  ["foreign diagnostic producer", runs => { runs[1].stdout = runs[1].stdout.replace('"source":"ts"', '"source":"css"'); }],
]) test("Svelte rejects " + name, () => {
  const runs = reports("svelte");
  mutate(runs);
  assert.throws(() => verifyCompilerRuns("svelte", runs));
});
