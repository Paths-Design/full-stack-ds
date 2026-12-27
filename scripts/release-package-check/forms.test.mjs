import { valid, controlled, validComposite, digits, completed } from "./form-fixture.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { assertCompositeObservations, assertFormObservations, formSource } from "./forms.mjs";

test("accepts complete successful native equivalence", () => assertFormObservations(valid()));
for (const [name, mutate, message] of [
  ["lost submitted values", r => { r.stages[1].library.data = []; }, /submitted entries/],
  ["unexpected unnamed control", r => { r.stages[1].library.data.push(["undefined", "unused"]); }, /submitted entries/],
  ["missing required validation", r => { r.stages[0].library.valid = true; }, /outer form validity/],
  ["reset retains text", r => { r.stages[2].library.controls[1].value = "نور"; }, /account.value/],
  ["missing form association", r => { r.stages[3].library.controls[1].associated = false; }, /account.associated/],
  ["matching missing control state", r => {
    for (const side of ["library", "native"]) delete r.stages[2][side].controls[1].associated;
  }, /native account.associated/],
  ["matching false native validity", r => {
    for (const side of ["library", "native"]) r.stages[2][side].controls[1].valid = true;
  }, /native account.valid/],
  ["matching detached native owners", r => {
    for (const side of ["library", "native"]) r.stages[3][side].controls[1].associated = false;
  }, /native account.associated/],
  ["matching false disabled state", r => {
    for (const side of ["library", "native"]) r.stages[4][side].controls[0].disabled = false;
  }, /native unnamed.disabled/],
  ["matching missed radio check", r => {
    for (const side of ["library", "native"]) r.stages[5][side].controls[7].checked = false;
  }, /native plan.checked/],
  ["matching renamed input", r => {
    for (const side of ["library", "native"]) r.stages[2][side].controls[1].name = "other";
  }, /native account.name/],
  ["matching missing value", r => {
    for (const side of ["library", "native"]) delete r.stages[2][side].controls[1].value;
  }, /native account.value/],
  ["missing native identity", r => { delete r.stages[0].native.controls[1].case; }, /native account.case/],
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
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

test("aggregate form checks admit linked package peers but keep FSDS and registry inputs local", async t => {
  const root = mkdtempSync(join(tmpdir(), "forms-linked-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const consumer = join(root, "consumer");
  const linkedPeerStore = join(root, "node_modules/.pnpm");
  const peer = join(linkedPeerStore, "react@19/node_modules/react");
  const installed = join(consumer, "node_modules/@fsds/react/dist");
  for (const dir of [peer, installed]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(peer, "index.js"), "export const peer = 19;");
  symlinkSync(peer, join(consumer, "node_modules/react"), "dir");
  writeFileSync(join(installed, "index.js"), "export {peer} from 'react';");
  const require = createRequire(import.meta.url);
  const { build } = createRequire(require.resolve("vite"))("esbuild");
  const { metafile: { inputs } } = await build({
    absWorkingDir: consumer, bundle: true, write: false, metafile: true, tsconfigRaw: { compilerOptions: {} },
    stdin: { contents: 'import {peer} from "@fsds/react/dist/index.js"; console.log(peer)', resolveDir: consumer },
  });
  const options = { consumer, framework: "react", linkedPeerStore };
  assert.ok(Object.keys(inputs).some(input => input.includes(".pnpm/react@19/")));
  assert.throws(() => assertInstalledFormModules(inputs, { consumer, framework: "react" }), /forms bundle inputs/);
  assert.equal(assertInstalledFormModules(inputs, options).length, 1);
  for (const outside of ["unrelated", "node_modules/.pnpm/fsds/node_modules/@fsds/lit/dist"]) {
    mkdirSync(join(root, outside), { recursive: true });
    writeFileSync(join(root, outside, "index.js"), "");
    assert.throws(() => assertInstalledFormModules({ ...inputs, ["../" + outside + "/index.js"]: {} }, options), /forms bundle inputs/);
  }
});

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

for (const [name, mutate] of [
  ["missing immediate reset", r => { delete r.immediateReset; }],
  ["stale control before next frame", r => { r.immediateReset.library[0][1] = "نور"; }],
  ["forged matching reset reference", r => { r.immediateReset.library = r.immediateReset.native = []; }],
]) test("rejects " + name, () => {
  const report = structuredClone(valid());
  mutate(report);
  assert.throws(() => assertFormObservations(report), /immediate reset/);
});

test("accepts repeated local calendar keys and an assembled OTP with leading zeros", () => {
  assertCompositeObservations(validComposite());
});
for (const [name, mutate] of [
  ["collapsed range", r => { r.stages[0].data.shift(); }],
  ["null selection defaults despite refusal", r => { r.nullable.refused.push("2031-03-07"); }],
  ["missing null selection request", r => { r.nullable.calls.pop(); }],
  ["reset reselects a controlled null", r => { r.nullable.restored.push("2031-03-07"); }],
  ["date cells differ after reset", r => { r.trusted.reset.selected.pop(); }],
  ["synthetic reset", r => { r.trusted.events[0].trusted = false; }],
  ["trusted canceled reset clears OTP", r => { r.trusted.canceled.fields[2] = ""; }],
  ["trusted reset triggers a change", r => { r.trusted.reset.changes.push("00"); }],
  ["stale OTP after reset then edit", r => { r.trusted.edited.data[2][1] = "0017"; }],
  ["misordered dates", r => { r.stages[1].data.reverse(); }],
  ["partial range has stale end", r => { r.range.partial.push(["stay","2031-03-09"]); }],
  ["reversed submitted dates", r => { r.range.edited.reverse(); }],
  ["spurious calendar callback", r => { r.range.calls.push([[2031,3,7],[2031,3,9]]); }],
  ["premature canceled reset", r => { r.canceled.immediate[2][1] = "00"; }],
  ["canceled reset changes visible digits", r => { r.canceled.fields[2] = ""; }],
  ["detached form still submits", r => { r.moved.previous.push(["code","0012"]); }],
  ["detached form still controls", r => { r.moved.current[2][1] = "00"; }],
  ["absent calendar edit evidence", r => { delete r.range; }],
  ["absent canceled composite reset", r => { delete r.canceled; }],
  ["absent reassociated composite control", r => { delete r.moved; }],
  ["absent composite immediate reset", r => { delete r.immediateReset; }],
  ["stale immediate assembled value", r => { r.immediateReset[2][1] = "0012"; }],
  ["missing per-edit evidence", r => { delete r.editing; }],
  ["accepts letters as numeric", r => { r.editing.rejected.events.push(["change","x"]); }],
  ["commits composing text", r => { r.editing.composing.events.push(["change","0"]); }],
  ["focus never advances", r => { r.editing.accepted.focus = 0; }],
  ["arrows ignored", r => { r.editing.navigation = [1, 1]; }],
  ["backspace retains stale state", r => { r.editing.backspace.fields[0] = "0"; }],
  ["paste truncated", r => { r.editing.paste.fields = ["2","","",""]; }],
  ["correction missed", r => { r.editing.corrected.events.pop(); }],
  ["controlled rejection completes", r => { r.editing.refused.events.push(["complete", "0012"]); }],
  ["premature completion", r => { r.editing.pending.events.push(["complete", "0012"]); }],
  ["accepted without completion", r => { r.editing.deferred.events.pop(); }],
  ["late duplicate completion", r => { r.editing.deferred.events.push(["complete", "0012"]); }],
  ["stale accepted digits", r => { r.editing.deferred.fields[3] = ""; }],
  ["deferred evidence absent", r => { delete r.editing.pending; }],
  ["deferred acceptance omitted", r => { delete r.editing.deferred; }],
  ["successful reset leaves a stale completion", r => { r.afterReset.external.events.push(["complete","0013"]); }],
  ["cancellation loses a pending completion", r => { r.afterReset.canceled.events.pop(); }],
  ["reset accepts an unapproved request", r => { r.afterReset.restored.fields[3] = "3"; }],
  ["pending edit silently dropped", r => { r.afterReset.requested.events.pop(); }],
  ["missing post-reset proof", r => { delete r.afterReset; }],
  ["read-only edit published", r => { r.editing.readOnly.events.push(["change", "002"]); }],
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

for (const [name, alter] of [
  ["omitted", r => { delete r.shadow; }],
  ["canceled reset lost", r => { r.shadow.canceled.value = "أول"; }],
  ["untrusted reset", r => { r.shadow.trustedCanceled.prevented = "false"; }],
  ["trusted cancellation lost the edit", r => { r.shadow.trustedCanceled.value = "أول"; }],
  ["trusted cancellation changed submission", r => { r.shadow.trustedCanceled.data[0][1] = "أول"; }],
  ["trusted cancellation sent a callback", r => { r.shadow.trustedCanceled.changes.push("أول"); }],
  ["no move observation", r => { delete r.shadow.beforeMove; }],
  ["edit lost during move", r => { r.shadow.afterMove.value = "أول"; }],
  ["untrusted moved reset", r => { delete r.shadow.movedReset.trusted; }],
  ["stale submission after move", r => { r.shadow.movedReset.data[0][1] = "جديد"; }],
  ["stale native default", r => { r.shadow.immediate[0][1] = "تعديل"; }],
  ["stale display", r => { r.shadow.reset.value = "تعديل"; }],
  ["reset callback", r => { r.shadow.reset.changes.push("أول"); }],
]) test("rejects shadow form " + name, () => {
  const observation = valid();
  alter(observation);
  assert.throws(() => assertFormObservations(observation), /shadow form reset/);
});

test("rejects a phantom initial selection when an empty radio value is offered", () => {
  const report = valid();
  for (const side of ["library", "native"]) report.stages[0][side].controls.find(c => c.case === "emptyPlan").checked = true;
  assert.throws(() => assertFormObservations(report), /checked radio differs/);
});

test("rejects omission of the selected empty radio value even in a matching reference", () => {
  const report = valid();
  for (const side of ["library", "native"]) {
    const row = report.stages[1][side];
    row.data = row.data.filter(([name]) => name !== "emptyPlan");
  }
  assert.throws(() => assertFormObservations(report), /completed entries/);
});

for (const [reason, edit] of [
  ["missing radio states", report => { delete report.radio; }],
  ["missing new owner", r => { delete r.radio.newOwner; }],
  ["radio remains with the previous form", r => { r.radio.newOwner.previous.push(["emptyDefault","x"]); }],
  ["previous owner resets moved selection", r => { r.radio.newOwner.oldReset.checked[0] = true; }],
  ["new owner ignores cancellation", r => { r.radio.newOwner.canceled.data[0][1] = ""; }],
  ["new owner submits stale edit", r => { r.radio.newOwner.immediate[0][1] = "x"; }],
  ["new owner loses checked radios", r => { r.radio.newOwner.reset.checked.fill(false); }],
  ["new owner suppresses subsequent request", r => { r.radio.newOwner.again.requests.pop(); }],
  ["empty radio default lost", report => { report.radio.initial.checked[0] = false; }],
  ["accepted empty selection overwritten", report => { report.radio.edited.data[1][1] = "x"; }],
  ["accepted nonempty selection overwritten", report => { report.radio.edited.checked[4] = true; }],
  ["empty request suppressed", report => { report.radio.edited.requests.pop(); }],
  ["stale immediate radio entry", report => { report.radio.immediate[0][1] = "x"; }],
  ["radio reset emits a request", report => { report.radio.reset.requests.push(["emptyDefault", ""]); }],
]) {
  test("rejects " + reason, () => {
    const report = valid();
    edit(report);
    assert.throws(() => assertFormObservations(report), /radio|explicit empty default/);
  });
}
