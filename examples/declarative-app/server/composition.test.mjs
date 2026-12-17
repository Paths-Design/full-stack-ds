import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { admit, registry, compositionRegistry, feedbackFor } from "../composition.mjs";
import { discover, publish } from "../routes.mjs";
import { checkDefinitions } from "./account.mjs";
import { compilePolicies } from "./policies.mjs";
import { validateFeedback } from "../validate.mjs";

test("changed contracts and unavailable targets invalidate existing authorship",()=>{
  const targets = JSON.parse(readFileSync("../../fsds.targets.json"));
  const spec = name => JSON.parse(readFileSync("../../packages/ds-contracts/components/"+name+"/"+name+".contract.json"));
  const tree = {"fsds.Button":{props:{variant:"secondary",children:"Save"}}};
  const changed = compositionRegistry(name=>{
    const component = spec(name);
    if (name==="Button") component.types.ButtonVariant.values = ["primary"];
    return component;
  },targets);
  admit(tree,"pages/example.json");
  assert.throws(()=>admit(tree,"pages/example.json",changed),/APP_UNSUPPORTED_VARIANT pages\/example.json.fsds.Button.props.variant "secondary" expected primary .*Button.contract.json/);
  const swift = targets.targets.find(t=>t.id==="swiftui");
  swift.components=swift.components.filter(x=>x!=="Button");
  assert.throws(()=>admit(tree,"pages/example.json",compositionRegistry(spec,targets)),/APP_UNSUPPORTED_TARGET swiftui .*Button.contract.json/);
});

test("publishing identifies invalid props, slots and missing adapters at their source",()=>{
  for (const [name,body,code] of [
    ["Button",{props:{variants:"invalid"}},"PROP"],
    ["Field",{slots:{missing:"label"}},"SLOT"],
    ["Menu",{},"COMPONENT"],["DatePicker",{},"COMPONENT"],["Combobox",{},"COMPONENT"]
  ]) {
    const input=discover();
    input.files["index.json"].tree={["fsds."+name]:body};
    assert.throws(()=>publish(input),new RegExp("APP_UNSUPPORTED_"+code+" pages/index.json.*"+name));
  }
});

test("feedback requires direct labels for every dialog and toast control",()=>{
  const input=feedbackFor(discover().records.feedback);
  validateFeedback(input);
  for (const [section,ref,key] of [
    ["dialog","fsds.Dialog","closeLabel"],
    ["saved","fsds.Toast","regionLabel"],
    ["saved","fsds.Toast","dismissLabel"],
  ]) {
    const feedback=structuredClone(input);
    delete feedback[section][ref].props[key];
    assert.throws(()=>validateFeedback(feedback),/Dialog.props|Toast/);
    feedback[section][ref].props[key]=false;
    assert.throws(()=>validateFeedback(feedback),new RegExp(key));
  }
});

test("dialog defaults follow the usage example and unsafe action changes are refused",()=>{
  const authored=discover().records.feedback;
  const copy=structuredClone(registry);
  const footer = copy.dialog.tree["fsds.Dialog"].slots.footer["fsds.Button"];
  footer.props.variant="outline";
  const result=feedbackFor(authored,copy);
  assert.equal(result.dialog["fsds.Dialog"].slots.footer["fsds.Button"].props.variant,"outline");
  validateFeedback(result);
  authored.dialog.action="delete";
  assert.throws(()=>validateFeedback(feedbackFor(authored)),/Dialog.Button.action/);
  assert.equal(footer.action,undefined);
});

test("presentation changes leave authorization intact and progress requires a boolean",()=>{
  const input=discover();
  const sql=compilePolicies(input);
  input.records.progress.packing.label="Ready";
  assert.equal(compilePolicies(input),sql);
  input.records.progress.packing.field="missing";
  assert.throws(()=>compilePolicies(input),/Invalid progress binding/);
});

test("synthesized list progress requires target admission even with no saved rows",()=>{
  const index=structuredClone(registry);
  index.components.Progress.available=["vue","svelte"];
  const input=discover();
  assert.throws(()=>checkDefinitions(publish(input),index),/APP_UNSUPPORTED_TARGET swiftui resources.json.progress.packing.fsds.Progress/);
  delete input.records.progress;
  checkDefinitions(publish(input),index);
});
