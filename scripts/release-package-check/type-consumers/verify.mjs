import assert from "node:assert/strict";
import { stripVTControlCharacters } from "node:util";
import { providerCases } from "./fixtures.mjs";

export function verifyCompilerRuns(framework, runs) {
  const matrix = providerCases(framework);
  assert.equal(runs.length, 2, "require both positive and negative compiler runs");
  for (const [index, group] of ["positive", "negative"].entries()) {
    const run = runs[index];
    assert.equal(run.framework, framework);
    assert.equal(run.group, group);
    const cases = matrix.filter(c => (c.issue === "valid") === (group === "positive"));
    assert.deepEqual(run.files, cases, "type consumer fixture drift");
    assert.ok(!run.error && run.signal === null, "compiler must exit normally");
    const errors = diagnostics(framework, stripVTControlCharacters(run.stdout + "\n" + run.stderr));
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
      const site = source.split("\n").findIndex(l => /^<(OTP|Select) |template: |const bindings: /.test(l)) + 1;
      assert.ok(site > 0 && line === site, "error outside the direct binding in " + file);
      const missingCode = { vue: "TS2345", angular: "NG8008", react: "TS2741", lit: "TS2741", svelte: "TS2741" };
      assert.equal(code, issue === "missing" ? missingCode[framework] : "TS2322", "unexpected diagnostic for " + file);
      if (issue === "missing") {
        assert.ok(message.includes("Property '" + key + "' is missing") || message.includes("Required input '" + key + "'"), "diagnostic must identify the missing property " + key);
      } else {
        assert.match(message, /number.+not assignable.+string/);
      }
    }
  }
}

function diagnostics(framework, text) {
  if (framework === "svelte") {
    return text.split(/\r?\n/).filter(line => /^\d+ \{/.test(line)).map(line => JSON.parse(line.substring(line.indexOf("{"))))
      .filter(d => d.type === "ERROR").map(d => ({ file: d.filename, line: d.start.line + 1, code: "TS" + d.code, message: d.message }));
  }
  const results = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^(.+?)(?:\((\d+),\d+\):|:(\d+):\d+ -) error ((?:TS|NG)\d+): (.*)$/.exec(line);
    if (match) results.push({ file: match[1], line: Number(match[2] ?? match[3]), code: match[4], message: match[5] });
    else if (/^\s+Property /.test(line) && results.length) results.at(-1).message += "\n" + line;
    else assert.doesNotMatch(line, /error (?:TS|NG)\d+:/, "unattributed compiler error");
  }
  return results;
}
