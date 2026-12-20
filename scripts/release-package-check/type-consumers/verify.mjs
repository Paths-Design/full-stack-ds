import assert from "node:assert/strict";
import { stripVTControlCharacters } from "node:util";
import { providerCases } from "./fixtures.mjs";

export function compilerConfig(framework, mode, files) {
  assert.ok(["Bundler", "NodeNext"].includes(mode), "unknown compiler configuration");
  return {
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
}

export function verifyCompilerRuns(framework, runs, mode = "Bundler") {
  const matrix = providerCases(framework);
  assert.equal(runs.length, 2, "require both positive and negative compiler runs");
  for (const [index, group] of ["positive", "negative"].entries()) {
    const run = runs[index];
    assert.equal(run.framework, framework);
    assert.equal(run.group, group);
    const cases = matrix.filter(c => (c.issue === "valid") === (group === "positive"));
    assert.deepEqual(run.files, cases, "type consumer fixture drift");
    assert.deepEqual(run.config, compilerConfig(framework, mode, cases), "compiler configuration drift");
    assert.ok(!run.error && run.signal === null, "compiler must exit normally");
    const errors = framework === "svelte"
      ? svelteDiagnostics(run)
      : diagnostics(stripVTControlCharacters(run.stdout + "\n" + run.stderr));
    if (group === "positive") {
      assert.equal(run.status, 0, "localized examples failed to compile");
      assert.equal(errors.length, 0);
      continue;
    }
    assert.equal(run.status, ["angular", "svelte"].includes(framework) ? 1 : 2, "compiler must reject invalid examples");
    assert.equal(errors.length, cases.length, "each omission and incorrect type needs one diagnostic");
    for (const { file, issue, key, source } of cases) {
      const hits = errors.filter(e => e.file === file);
      assert.equal(hits.length, 1, "expected one diagnostic for " + file);
      const [{ message, code, line }] = hits;
      const tag = "<" + file.split("-")[0] + " ";
      const site = source.split("\n").findIndex(l => l.startsWith(tag) || /^(template: |const bindings: )/.test(l)) + 1;
      assert.ok(site > 0 && line === site, "error outside the direct binding in " + file);
      const missingCode = { vue: "TS2345", angular: "NG8008", react: "TS2741", lit: "TS2741", svelte: "TS2741" };
      assert.equal(code, issue === "missing" ? missingCode[framework] : "TS2322", "unexpected diagnostic for " + file);
      if (issue === "missing") {
        assert.ok(message.includes("Property '" + key + "' is missing") || message.includes("Required input '" + key + "'"), "diagnostic must identify the missing property " + key);
      } else {
        const rejected = issue === "wrong" ? "number" : issue;
        assert.match(message, new RegExp("'" + rejected + "'.+not assignable.+'string'"), file);
      }
    }
  }
}

// A checker failure can share the expected negative exit code. Only a
// completed machine-verbose run accounts for the whole diagnostic stream.
function svelteDiagnostics(run) {
  assert.equal(run.stderr.trim(), "", "unexpected Svelte checker stderr");
  const lines = stripVTControlCharacters(run.stdout).trimEnd().split(/\r?\n/);
  const start = /^\d+ START (".*")$/.exec(lines.shift());
  assert.ok(start, "missing Svelte checker start");
  assert.equal(JSON.parse(start[1]), run.directory, "wrong Svelte checker directory");
  const end = /^\d+ COMPLETED (\d+) FILES (\d+) ERRORS (\d+) WARNINGS (\d+) FILES_WITH_PROBLEMS$/.exec(lines.pop());
  assert.ok(end, "missing Svelte checker completion");
  const records = lines.map(line => {
    const message = /^\d+ (\{.*\})$/.exec(line);
    assert.ok(message, "unexpected Svelte checker output");
    const record = JSON.parse(message[1]);
    assert.ok(record.type === "ERROR" || record.type === "WARNING", "unknown Svelte diagnostic");
    assert.equal(typeof record.filename, "string");
    return record;
  });
  const errors = records.filter(record => record.type === "ERROR");
  assert.ok(Number(end[1]) >= run.files.length, "checker examined fewer files than the fixtures");
  assert.equal(Number(end[2]), errors.length, "Svelte error total");
  assert.equal(Number(end[3]), records.length - errors.length, "Svelte warning total");
  assert.equal(Number(end[4]), new Set(records.map(r => r.filename)).size, "Svelte affected file total");
  return errors.map(d => {
    assert.equal(d.source, "ts", "expected a Svelte TypeScript diagnostic");
    return { file: d.filename, line: d.start.line + 1, code: "TS" + d.code, message: d.message };
  });
}

function diagnostics(text) {
  const results = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^(.+?)(?:\((\d+),\d+\):|:(\d+):\d+ -) error ((?:TS|NG)\d+): (.*)$/.exec(line);
    if (match) results.push({ file: match[1], line: Number(match[2] ?? match[3]), code: match[4], message: match[5] });
    else if (/^\s+Property /.test(line) && results.length) results.at(-1).message += "\n" + line;
    else assert.doesNotMatch(line, /error (?:TS|NG)\d+:/, "unattributed compiler error");
  }
  return results;
}
