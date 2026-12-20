import test from "node:test";
import assert from "node:assert/strict";
import { providerCases } from "./fixtures.mjs";
import { verifyCompilerRuns } from "./verify.mjs";

function reports(framework) {
  return ["positive", "negative"].map(group => {
    const files = providerCases(framework).filter(c => (c.issue === "valid") === (group === "positive"));
    const status = group === "positive" ? 0 : ["angular", "svelte"].includes(framework) ? 1 : 2;
    const lines = status === 0 ? [] : files.map(({ file, key, issue, source }) => {
      const missing = issue === "missing";
      const message = missing ? "Property '" + key + "' is missing in type '{}'." : "Type 'number' is not assignable to type 'string'.";
      const code = missing ? 2741 : 2322;
      const line = source.split("\n").findIndex(l => /^<(OTP|Select) |template: |const bindings: /.test(l)) + 1;
      assert.ok(line > 0);
      if (framework === "svelte") return "167 " + JSON.stringify({ type: "ERROR", filename: file, code, message, start: { line: line - 1 } });
      if (framework === "angular") return file + ":" + line + ":13 - error " + (missing ? "NG8008: Required input '" + key + "' must be specified." : "TS2322: " + message);
      if (framework === "vue" && missing) return file + "(" + line + ",2): error TS2345: Argument is not assignable.\n  " + message;
      return file + "(" + line + ",7): error TS" + code + ": " + message;
    });
    return { framework, group, files, signal: null, stdout: lines.join("\n"), stderr: "", status };
  });
}

for (const framework of ["angular", "vue", "svelte", "react", "lit"]) {
  test(framework + " requires localized calls and an omission and wrong input for each label", () => {
    const runs = reports(framework);
    assert.equal(runs[0].files.length, 2);
    assert.equal(runs[1].files.length, 8);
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
    ["unrelated source location", r => { r[1].stdout = r[1].stdout.replace(/\(\d+,|:\d+:13|"line":\d+/, x => x.replace(/\d+/, "61")); }],
  ]) test(framework + " rejects " + name, () => {
    const runs = reports(framework);
    mutate(runs);
    assert.throws(() => verifyCompilerRuns(framework, runs));
  });
}
