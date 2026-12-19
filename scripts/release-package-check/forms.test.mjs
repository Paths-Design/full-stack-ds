import assert from "node:assert/strict";
import test from "node:test";
import { assertFormObservations, formCases, formSource } from "./forms.mjs";

function valid() {
  const names = ["", "account", "accepted", "explicit", "inactive", "city", "alerts", "plan"];
  const initial = ["", "", "on", "yes", "never", "", "yes", "a"];
  const filled = ["unused", "نور", "on", "yes", "never", "دبي", "yes", "a"];
  const base = formCases.map(([id], i) => ({ case: id, name: names[i], value: initial[i], checked: false,
    disabled: i === 4, valid: ![1, 5].includes(i), associated: true, attributes: { name: names[i] || null, type: null, placeholder: null } }));
  return { errors: [], stages: ["initial", "filled", "reset", "reassociated", "disabled", "restored"].map(stage => {
    const active = ["filled", "reassociated", "disabled", "restored"].includes(stage);
    const data = stage === "disabled" ? [] : active ?
      [["account", "نور"], ["accepted", "on"], ["explicit", "yes"], ["city", "دبي"], ["alerts", "yes"], ["plan", "a"]] : [["account", ""], ["city", ""]];
    const native = { valid: active, data, controls: base.map((c, i) => ({ ...c, value: active ? filled[i] : initial[i], checked: active && [2, 3, 6, 7].includes(i), valid: active || c.valid, disabled: stage === "disabled" || c.disabled })) };
    return { stage, native, library: structuredClone(native), otherLibrary: [], otherNative: [] };
  }) };
}
test("accepts complete successful native equivalence", () => assertFormObservations(valid()));
for (const [name, mutate, message] of [
  ["lost submitted values", r => { r.stages[1].library.data = []; }, /submitted entries/],
  ["unexpected unnamed control", r => { r.stages[1].library.data.push(["undefined", "unused"]); }, /submitted entries/],
  ["missing required validation", r => { r.stages[0].library.valid = true; }, /outer form validity/],
  ["reset retains text", r => { r.stages[2].library.controls[1].value = "نور"; }, /account.value/],
  ["missing form association", r => { r.stages[3].library.controls[1].associated = false; }, /account.associated/],
  ["disabled control submitted", r => { r.stages[4].library.data.push(["account", "نور"]); }, /submitted entries/],
  ["stringified undefined placeholder", r => { r.stages[0].library.controls[0].attributes.placeholder = "undefined"; }, /absent attributes/],
  ["incomplete observations", r => { r.stages.pop(); }, /require initial/],
  ["missing public control", r => { r.stages[0].library.controls.pop(); }, /public controls mounted/],
  ["runtime exception", r => { r.errors.push("broken mount"); }, /runtime errors/],
  ["native fixture is also broken", r => { r.stages[1].native.data = []; r.stages[1].library.data = []; }, /expected completed entries/],
  ["previous form retains moved control", r => { r.stages[3].otherLibrary.push(["account", "نور"]); }, /previous form/],
]) test("rejects " + name, () => {
  const report = valid();
  mutate(report);
  assert.throws(() => assertFormObservations(report), message);
});
for (const framework of ["react", "vue", "svelte", "angular", "lit"]) test(framework + " fixtures consume public exported controls", () => {
  const source = formSource(framework);
  assert.ok(source.includes('from "@fsds/' + framework + '"'));
  for (const component of ["Input", "Checkbox", "TextField", "Switch", "RadioGroup"]) assert.ok(source.includes(component));
});
test("effective host association permits an unassociated shadow input", () => {
  const report = valid();
  for (const stage of report.stages) for (const control of stage.library.controls) control.innerAssociated = false;
  assertFormObservations(report);
});
test("rejects unknown framework", () => assert.throws(() => formSource("native"), /unknown forms framework/));
