import assert from "node:assert/strict";
import test from "node:test";
import { assertCompositeObservations, assertFormObservations, formCases, formSource } from "./forms.mjs";

function valid() {
  const names = ["", "account", "accepted", "explicit", "inactive", "city", "alerts", "plan"];
  const initial = ["", "", "on", "yes", "never", "", "yes", "a"];
  const filled = ["unused", "نور", "on", "yes", "never", "دبي", "yes", "a"];
  const base = formCases.map(([id], i) => ({ case: id, name: names[i], value: initial[i], checked: false,
    disabled: i === 4, valid: ![1, 5].includes(i), associated: true, attributes: { name: names[i] || null, type: null, placeholder: null } }));
  const report = { controlled: controlled(), errors: [], stages: ["initial", "filled", "reset", "reassociated", "disabled", "restored"].map(stage => {
    const active = ["filled", "reassociated", "disabled", "restored"].includes(stage);
    const data = stage === "disabled" ? [] : active ?
      [["account", "نور"], ["accepted", "on"], ["explicit", "yes"], ["city", "دبي"], ["alerts", "yes"], ["plan", "a"]] : [["account", ""], ["city", ""]];
    const native = { valid: active, data, controls: base.map((c, i) => ({ ...c, value: active ? filled[i] : initial[i], checked: active && [2, 3, 6, 7].includes(i), valid: active || c.valid, disabled: stage === "disabled" || c.disabled })) };
    return { stage, native, library: structuredClone(native), otherLibrary: [], otherNative: [] };
  }) };
  report.canceled = { ...structuredClone(report.stages[1]), stage: "canceled" };
  report.resetCallbacks = { filled: [["account","نور"],["accepted",true]], canceled: [["account","نور"],["accepted",true]], reset: [["account","نور"],["accepted",true]] };
  return report;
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
  ["missing canceled reset", r => { delete r.canceled; }, /canceled reset/],
  ["canceled reset rewrites controls", r => { r.canceled.library.controls[1].value = ""; }, /canceled reset/],
  ["reset emits a change", r => { r.resetCallbacks.reset.push(["account", ""]); }, /silent reset/],
  ["no working listener", r => { r.resetCallbacks = { filled: [], canceled: [], reset: [] }; }, /user callbacks/],
  ["both forms lose reassociated data", r => { r.stages[3].library.data = r.stages[3].native.data = []; }, /expected completed entries/],
  ["both forms retain the prior owner", r => { r.stages[3].otherLibrary = r.stages[3].otherNative = [["account", "نور"]]; }, /previous form/],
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
  for (const stage of [...report.stages, report.canceled]) for (const control of stage.library.controls) control.innerAssociated = false;
  assertFormObservations(report);
});
test("rejects unknown framework", () => assert.throws(() => formSource("native"), /unknown forms framework/));

import { assertInstalledFormModules, assertControlledFormObservations } from "./forms.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

test("nested consumer ignores parent workspace aliases and rejects contaminated provenance", async t => {
  const root=mkdtempSync(join(tmpdir(),"forms-resolution-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const consumer=join(root,"consumer"), workspace=join(root,"packages/ds-react/src");
  mkdirSync(join(consumer,"node_modules/@fsds/react/dist"),{recursive:true});
  mkdirSync(workspace,{recursive:true});
  writeFileSync(join(root,"tsconfig.json"),JSON.stringify({compilerOptions:{baseUrl:".",paths:{"@fsds/react":["packages/ds-react/src/index.js"]}}}));
  writeFileSync(join(workspace,"index.js"),"export const marker='workspace';");
  writeFileSync(join(consumer,"node_modules/@fsds/react/package.json"),JSON.stringify({name:"@fsds/react",exports:"./dist/index.js"}));
  writeFileSync(join(consumer,"node_modules/@fsds/react/dist/index.js"),"export const marker='installed';");
  const require=createRequire(import.meta.url),{build}=createRequire(require.resolve("vite"))("esbuild");
  const options={absWorkingDir:consumer,stdin:{contents:'import {marker} from "@fsds/react";console.log(marker)',resolveDir:consumer},write:false,bundle:true,metafile:true};
  const contaminated=await build(options);
  assert.throws(()=>assertInstalledFormModules(contaminated.metafile.inputs,{consumer,framework:"react"}),/workspace implementation/);
  const installed=await build({...options,tsconfigRaw:{compilerOptions:{}}});
  assert.equal(assertInstalledFormModules(installed.metafile.inputs,{consumer,framework:"react"}).length,1);
});

function controlled() {
  const requests=[["text","رفض"],["gate",true]];
  return {
    refused:{values:["دبي",false],data:[["controlledText","دبي"]],requests},
    accepted:{values:["قبول",true],data:[["controlledText","قبول"],["controlledGate","on"]],requests:structuredClone(requests)},
    reset:{values:["قبول",true],data:[["controlledText","قبول"],["controlledGate","on"]],requests:structuredClone(requests)},
    explicit:{owner:[],remote:[["account","نور"]]},
    disabledDefault:{disabled:true,value:"never"},
  };
}
test("accepts controlled refusal, parent acceptance and explicit association",()=>assertControlledFormObservations(controlled()));
for(const [label,mutate,pattern] of [
  ["refused input enters DOM",r=>{r.refused.values[0]="رفض"},/refusal restores/],
  ["refused value enters form data",r=>{r.refused.data[0][1]="رفض"},/refused values/],
  ["parent change emits callback",r=>{r.accepted.requests.push(["gate",true])},/cannot emit/],
  ["reset loses controlled state",r=>{r.reset.values[0]=""},/accepted controlled/],
  ["explicit owner retains containing submission",r=>{r.explicit.owner.push(["account","نور"])},/excludes/],
  ["explicit owner loses remote submission",r=>{r.explicit.remote=[]},/includes/],
  ["disabled default is erased",r=>{r.disabledDefault.value=""},/disabled default/],
]) test("rejects "+label,()=>{const r=controlled();mutate(r);assert.throws(()=>assertControlledFormObservations(r),pattern)});

const initial = [["stay", "2031-03-07"], ["stay", "2031-03-09"], ["code", "00"]];
const completed = [...initial.slice(0, 2), ["code", "0012"]];
const blank = ["0", "0", "", ""];
const digits = ["0", "0", "1", "2"];
function validComposite() {
  return {
    stages: [
      ["initial", initial, blank], ["completed", completed, digits], ["disabled", [], digits],
      ["restored", completed, digits], ["reset", initial, blank],
    ].map(([stage, data, fields]) => ({ stage, data, fields })),
    changes: ["001", "0012"],
    completions: ["0012"],
  };
}
test("accepts repeated local calendar keys and an assembled OTP with leading zeros", () => {
  assertCompositeObservations(validComposite());
});
for (const [name, mutate] of [
  ["collapsed range", r => { r.stages[0].data.shift(); }],
  ["misordered dates", r => { r.stages[1].data.reverse(); }],
  ["per-digit form values", r => { r.stages[1].data.push(["code", "2"]); }],
  ["no completion", r => { r.completions = []; }],
  ["completion on reset", r => { r.completions.push("00"); }],
  ["duplicate change", r => { r.changes.push("0012"); }],
  ["stale visible digits", r => { r.stages[4].fields = digits; }],
  ["disabled submission", r => { r.stages[2].data = completed; }],
]) test("rejects " + name, () => {
  const observation = structuredClone(validComposite());
  mutate(observation);
  assert.throws(() => assertCompositeObservations(observation), /composite/);
});
