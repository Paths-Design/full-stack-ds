import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";

export const formCases = [
  ["unnamed", "Input", { ariaLabel: "اختياري" }],
  ["account", "Input", { name: "account", required: true, ariaLabel: "الحساب" }],
  ["accepted", "Checkbox", { name: "accepted", ariaLabel: "الموافقة" }],
  ["explicit", "Checkbox", { name: "explicit", value: "yes", ariaLabel: "تأكيد" }],
  ["inactive", "Input", { name: "inactive", disabled: true, defaultValue: "never", ariaLabel: "معطل" }],
  ["city", "TextField", { name: "city", required: true }],
  ["alerts", "Switch", { name: "alerts", value: "yes" }],
  ["plan", "RadioGroup", { name: "plan", ariaLabel: "الخطة", options: [{ value: "a", label: "خطة أ" }] }],
  ["emptyPlan", "RadioGroup", { name: "emptyPlan", ariaLabel: "الاختيار", options: [{ value: "", label: "بدون خطة" }] }],
];
const frameworks = ["react", "vue", "svelte", "angular", "lit"];

function compositeCasesSource() {
  return `
    const host=document.getElementById("library-mount");
    const dates=[new Date(2031,2,7),new Date(2031,2,9)];
    const calendar={mode:"range",defaultMonth:dates[0],defaultValue:dates,locale:"ar-EG",ariaLabel:"التاريخ",previousMonthLabel:"السابق",nextMonthLabel:"التالي"};
    const otp={length:4,defaultValue:"00",label:"الرمز",fieldLabel:"رقم"};
    window.rangeCalls=[]; window.changeCalls=[]; window.completionCalls=[]; window.edits={};
    window.nullRequests=[];
    function editCase(id, props) {
      const events=window.edits[id]=[];
      return [id,"OTP",{...otp,...props,onChange:value=>events.push(["change",value]),onComplete:value=>events.push(["complete",value])}];
    }
    const cases=[
      ["range","Calendar",{...calendar,name:"stay",onChange:value=>window.rangeCalls.push(value.map(d=>[d.getFullYear(),d.getMonth()+1,d.getDate()]))}],
      ["digits","OTP",{...otp,name:"code",onChange:value=>window.changeCalls.push(value),onComplete:value=>window.completionCalls.push(value)}],
      ["disabled-day","Calendar",{...calendar,name:"disabled",disabled:true}],
      ["nullable","Calendar",{...calendar,mode:"single",name:"nullable",value:null,defaultValue:dates[0],
        ariaLabel:"تاريخ اختياري",onChange:d=>window.nullRequests.push([d.getFullYear(),d.getMonth()+1,d.getDate()])}],
      ["unnamed-code","OTP",otp],
      editCase("numeric",{defaultValue:""}),
      editCase("alphanumeric",{mode:"alphanumeric",defaultValue:""}),
      editCase("declined",{value:"001",defaultValue:undefined}),
      editCase("deferred",{value:"001",defaultValue:undefined}),
      editCase("locked",{readOnly:true}),
    ];`;
}

export function assertCompositeObservations(observation) {
  const dates = [["stay", "2031-03-07"], ["stay", "2031-03-09"]];
  const entries = code => [...dates, ["code", code]];
  const initial = ["0", "0", "", ""];
  const filled = ["0", "0", "1", "2"];
  assert.deepEqual(observation.stages, [
    { stage: "initial", data: entries("00"), fields: initial },
    { stage: "completed", data: entries("0012"), fields: filled },
    { stage: "disabled", data: [], fields: filled },
    { stage: "restored", data: entries("0012"), fields: filled },
    { stage: "reset", data: entries("00"), fields: initial },
  ], "composite submission and visible field reset");
  const partial = [["stay", "2031-03-10"], ["code", "0012"]];
  const edited = [["stay", "2031-03-10"], ["stay", "2031-03-12"], ["code", "0012"]];
  assert.deepEqual(observation.range, { partial, edited, calls: [[[2031,3,10]], [[2031,3,10],[2031,3,12]]] }, "composite edited dates, order and callback payload");
  assert.deepEqual(observation.canceled, { immediate: edited, settled: edited, fields: filled }, "composite canceled reset preserves current values");
  assert.deepEqual(observation.moved, { previous: [], current: edited, fields: filled }, "composite moved controls ignore the previous form reset");
  assert.deepEqual(observation.immediateReset, entries("00"), "composite immediate reset must restore submitted values");
  assert.deepEqual(observation.nullable, {
    initial: [], refused: [], restored: [], calls: [[2031,3,10]],
  }, "composite controlled null keeps the calendar empty through a refused request and reset");
  const selected = ["2031-03-07", "2031-03-08", "2031-03-09"];
  const changes = ["001","0012","006"];
  assert.deepEqual(observation.trusted, {
    events: [{ trusted: true, canceled: true }, { trusted: true, canceled: false }],
    canceled: { data: [["stay","2031-03-10"],["code","006"]], fields: ["0","0","6",""], selected: ["2031-03-10"], changes },
    reset: { data: entries("00"), fields: initial, selected, changes },
    edited: { data: entries("007"), fields: ["0","0","7",""], selected, changes: [...changes, "007"] },
    rangeCalls: [[[2031,3,10]], [[2031,3,10],[2031,3,12]], [[2031,3,10]]],
    completions: ["0012"],
  }, "composite trusted reset, selected dates and subsequent edit");
  assert.deepEqual(observation.changes, ["001", "0012"], "composite change callbacks");
  assert.deepEqual(observation.completions, ["0012"], "composite OTP completion once per full entry");
  const edit = (fields, focus, mode, events) => ({ fields, focus, mode, events });
  const empty = ["", "", "", ""];
  const pasteEvents = [["change", "0bC2"], ["complete", "0bC2"]];
  assert.deepEqual(observation.editing, {
    rejected: edit(empty, 0, "numeric", []),
    composing: { focus: 0, events: [] },
    accepted: edit(["0", "", "", ""], 1, "numeric", [["change", "0"]]),
    navigation: [0, 1],
    backspace: edit(empty, 0, "numeric", [["change", "0"], ["change", ""]]),
    paste: edit(["0", "b", "C", "2"], 3, "text", pasteEvents),
    corrected: edit(["0", "b", "C", "9"], 3, "text", [...pasteEvents, ["change", "0bC9"], ["complete", "0bC9"]]),
    refused: edit(["0", "0", "1", ""], 3, "numeric", [["change", "0012"]]),
    pending: edit(["0", "0", "1", ""], 3, "numeric", [["change", "0012"]]),
    deferred: edit(filled, 3, "numeric", [["change", "0012"], ["complete", "0012"]]),
    readOnly: edit(initial, 2, "numeric", []),
  }, "composite accepted edits, focus, paste and completion");
  const requested = [["change", "0012"], ["complete", "0012"], ["change", "0013"]];
  const unchanged = { fields: ["0", "0", "1", ""], events: requested };
  assert.deepEqual(observation.afterReset, {
    requested: unchanged,
    restored: unchanged,
    external: { fields: ["0", "0", "1", "3"], events: requested },
    canceled: { fields: ["0", "0", "1", "4"], events: [...requested, ["change", "0014"], ["complete", "0014"]] },
  }, "composite pending edit survives only a canceled reset");
}

async function exerciseSegmentedEdits(page) {
  const group = id => page.locator('[data-form-case="' + id + '"] input[data-otp-index]');
  const active = fields => fields.findIndex(el => el.getRootNode().activeElement === el);
  const snapshot = async id => {
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))));
    return {
      fields: await group(id).evaluateAll(elements => elements.map(el => el.value)),
      focus: await group(id).evaluateAll(active),
      mode: await group(id).first().evaluate(el => el.inputMode),
      events: await page.evaluate(key => window.edits[key], id),
    };
  };
  const result = {};
  const numeric = group("numeric");
  await numeric.first().focus();
  await page.keyboard.press("x");
  result.rejected = await snapshot("numeric");
  // Deliberately separate a composing input event from the committed event.
  await numeric.first().evaluate(el => {
    el.value = "0";
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, isComposing: true, data: "0" }));
  });
  const draft = await snapshot("numeric");
  result.composing = { focus: draft.focus, events: draft.events };
  await numeric.first().evaluate(el => {
    el.value = "0";
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, isComposing: false, data: "0" }));
  });
  result.accepted = await snapshot("numeric");
  await page.keyboard.press("ArrowLeft");
  result.navigation = [await numeric.evaluateAll(active)];
  await page.keyboard.press("ArrowRight");
  result.navigation.push(await numeric.evaluateAll(active));
  await numeric.first().focus();
  await page.keyboard.press("Backspace");
  result.backspace = await snapshot("numeric");

  const letters = group("alphanumeric");
  await letters.first().focus();
  // Synthetic clipboard payload. OS clipboard permissions are outside this assertion.
  await letters.first().evaluate(el => {
    const event = new Event("paste", { bubbles: true, composed: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { getData: type => type === "text/plain" ? "0bC2" : "" } });
    el.dispatchEvent(event);
  });
  result.paste = await snapshot("alphanumeric");
  await letters.nth(3).fill("9");
  result.corrected = await snapshot("alphanumeric");
  await group("declined").nth(3).fill("2");
  result.refused = await snapshot("declined");
  await group("deferred").nth(3).fill("2");
  result.pending = await snapshot("deferred");
  // The owner waits for a later browser task before accepting the actual request.
  await page.evaluate(() => window.acceptDigit(window.edits.deferred[0]?.[1]));
  result.deferred = await snapshot("deferred");
  await group("locked").nth(2).focus();
  await page.keyboard.press("2");
  await page.keyboard.press("Backspace");
  result.readOnly = await snapshot("locked");
  return result;
}

async function exerciseCompositeForms(page, report) {
  const fields = page.locator('[data-form-case="digits"] input[data-otp-index]');
  let form = page.locator("#library");
  const capture = async stage => {
    await page.evaluate(() => new Promise(resolveFrame => requestAnimationFrame(() => requestAnimationFrame(resolveFrame))));
    report.stages.push({
      stage, data: await form.evaluate(element => [...new FormData(element)]),
      fields: await fields.evaluateAll(elements => elements.map(field => field.value)),
    });
  };
  await fields.nth(3).waitFor({ state: "attached" });
  await capture("initial");
  const selectedDates = id => page.locator('[data-form-case="' + id + '"] [data-date][aria-selected="true"]')
    .evaluateAll(nodes => nodes.map(node => node.dataset.date));
  report.nullable = { initial: await selectedDates("nullable") };
  await page.locator('[data-form-case="nullable"] [data-date="2031-03-10"]').click();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  report.nullable.refused = await selectedDates("nullable");
  report.editing = await exerciseSegmentedEdits(page);
  await fields.nth(2).fill("1");
  await fields.nth(3).fill("2");
  await capture("completed");
  await page.locator("#library > fieldset").evaluate(fieldset => { fieldset.disabled = true; });
  await capture("disabled");
  await page.locator("#library > fieldset").evaluate(fieldset => { fieldset.disabled = false; });
  await capture("restored");
  const day = value => page.locator('[data-form-case="range"] [data-date="' + value + '"]');
  const read = () => form.evaluate(el => [...new FormData(el)]);
  const digits = () => fields.evaluateAll(elements => elements.map(field => field.value));
  const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await day("2031-03-10").click();
  await settle();
  report.range = { partial: await read() };
  await day("2031-03-12").click();
  await settle();
  report.range.edited = await read();
  report.canceled = { immediate: await form.evaluate(element => {
    element.addEventListener("reset", event => event.preventDefault(), { once: true });
    element.reset();
    return [...new FormData(element)];
  }) };
  await settle();
  report.canceled.settled = await read();
  report.canceled.fields = await digits();
  await form.evaluate(element => {
    const destination = document.createElement("form");
    destination.id = "destination";
    document.body.append(destination);
    destination.append(element.querySelector("fieldset"));
    element.reset();
  });
  await settle();
  report.moved = { previous: await read() };
  form = page.locator("#destination");
  report.moved.current = await read();
  report.moved.fields = await digits();
  report.immediateReset = await form.evaluate(element => {
    element.reset();
    return [...new FormData(element)];
  });
  await capture("reset");
  report.nullable.restored = await selectedDates("nullable");
  // A successful reset ends an unaccepted edit. A later prop assignment
  // can display the same code, but cannot complete that abandoned user action.
  const controlled = page.locator('[data-form-case="deferred"] input[data-otp-index]');
  const state = async () => {
    await settle();
    return {
      fields: await controlled.evaluateAll(elements => elements.map(field => field.value)),
      events: await page.evaluate(() => window.edits.deferred),
    };
  };
  const ownerValue = async value => {
    await page.evaluate(next => window.acceptDigit(next), value);
    return state();
  };
  await ownerValue("001");
  await controlled.nth(3).fill("3");
  report.afterReset = { requested: await state() };
  await form.evaluate(element => element.reset());
  report.afterReset.restored = await state();
  report.afterReset.external = await ownerValue("0013");
  await ownerValue("001");
  await controlled.nth(3).fill("4");
  await settle();
  await form.evaluate(element => {
    element.addEventListener("reset", event => event.preventDefault(), { once: true });
    element.reset();
  });
  await settle();
  report.afterReset.canceled = await ownerValue("0014");
  report.range.calls = await page.evaluate(() => window.rangeCalls);
  report.changes = await page.evaluate(() => window.changeCalls);
  report.completions = await page.evaluate(() => window.completionCalls);
  await form.evaluate(element => {
    const trigger = document.createElement("button");
    trigger.type = "reset";
    trigger.textContent = "إعادة ضبط";
    element.append(trigger);
    window.resets = [];
    element.addEventListener("reset", event => {
      if (!window.resets.length) event.preventDefault();
      window.resets.push({ trusted: event.isTrusted, canceled: event.defaultPrevented });
    });
  });
  const trigger = form.getByRole("button", { name: "إعادة ضبط", exact: true });
  const rendered = async () => {
    await settle();
    return { data: await read(), fields: await digits(), selected: await selectedDates("range"),
      changes: await page.evaluate(() => window.changeCalls) };
  };
  await day("2031-03-10").click();
  await fields.nth(2).fill("6");
  await settle();
  await trigger.click();
  report.trusted = { canceled: await rendered() };
  await trigger.click();
  report.trusted.reset = await rendered();
  await fields.nth(2).focus();
  await page.keyboard.press("7");
  report.trusted.edited = await rendered();
  report.trusted.events = await page.evaluate(() => window.resets);
  report.trusted.rangeCalls = await page.evaluate(() => window.rangeCalls);
  report.trusted.completions = await page.evaluate(() => window.completionCalls);
  report.nullable.calls = await page.evaluate(() => window.nullRequests);
  assert.deepEqual(report.errors, [], "composite runtime errors");
  assertCompositeObservations(report);
}

export function formSource(framework, composite = false) {
  assert.ok(frameworks.includes(framework), "unknown forms framework");
  const suffix = framework === "angular" ? "Component" : framework === "lit" ? "Element" : "";
  const names = composite ? ["Calendar", "OTP"] : [...new Set(formCases.map(([, name]) => name))];
  const imports = names.map(name => name + suffix + " as " + name).join(", ");
  const data = composite ? compositeCasesSource() : 'const cases = ' + JSON.stringify(formCases) + '; const host=document.getElementById("library-mount"); window.__resetChanges=[]; for(const [id,,props] of cases) if(id==="account"||id==="accepted") props.onChange=value=>window.__resetChanges.push([id,value]);';
  const mount = {
    react: `import React from "react"; import {createRoot} from "react-dom/client";
const libraryRoot=createRoot(host);
const renderLibrary=()=>libraryRoot.render(cases.map(([id,C,p])=>React.createElement("div",{"data-form-case":id,key:id},
 React.createElement(components[C],{...p,...(C==="TextField"?{slots:{label:"المدينة"}}:{})},C==="Switch"?"رسائل":undefined))));
window.acceptDigit=value=>{cases.find(([id])=>id==="deferred")[2].value=value;renderLibrary()};renderLibrary();`,
    vue: `import {createApp,h,ref} from "vue";
const digit=ref("001");window.acceptDigit=value=>{digit.value=value};
createApp({render:()=>cases.map(([id,C,p])=>h("div",{"data-form-case":id},[h(components[C],id==="deferred"?{...p,value:digit.value}:p,C==="TextField"?{label:()=>"المدينة"}:C==="Switch"?{default:()=>"رسائل"}:undefined)]))}).mount(host);`,
    svelte: `import {mount,createRawSnippet} from "svelte";import {SvelteMap as DigitState} from "svelte/reactivity";
const digit=new DigitState([["value","001"]]);window.acceptDigit=value=>digit.set("value",value);
for(const [id,C,p] of cases){const box=document.createElement("div");box.dataset.formCase=id;host.appendChild(box);mount(components[C],{target:box,props:id==="deferred"?{...p,get value(){return digit.get("value")}}:C==="TextField"?{...p,label:createRawSnippet(()=>({render:()=>"<span>المدينة</span>"}))}:p});}`,
    angular: `import {createApplication} from "@angular/platform-browser"; import {createComponent,provideZonelessChangeDetection} from "@angular/core";
(async()=>{const app=await createApplication({providers:[provideZonelessChangeDetection()]});for(const [id,C,p] of cases){
 const box=document.createElement("div");box.dataset.formCase=id;host.appendChild(box);
 const label=document.createElement("span");label.textContent="المدينة";label.setAttribute("slot","label");
 const ref=createComponent(components[C],{environmentInjector:app.injector,projectableNodes:[[label]]});
 for(const [key,v] of Object.entries(p))ref.setInput(key,v);box.appendChild(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges();
 if(id==="deferred")window.acceptDigit=value=>{ref.setInput("value",value);app.tick()};
}})();`,
    lit: `for(const [id,C,p] of cases){const tag="fsds-"+C.replace(/([a-z])([A-Z])/g,"$1-$2").toLowerCase();
if(!customElements.get(tag))customElements.define(tag,components[C]);
const box=document.createElement("div");box.dataset.formCase=id;host.appendChild(box);
const el=new components[C]();Object.assign(el,p);if(id==="deferred")window.acceptDigit=value=>{el.value=value};if(C==="TextField"||C==="Switch"){const label=document.createElement("span");label.textContent="المدينة";if(C==="TextField")label.slot="label";el.appendChild(label);}box.appendChild(el);}`,
  };
  // JSON configuration keeps the public props identical across all target fixtures.
  return 'import {' + imports + '} from "@fsds/' + framework + '"; const components={' + names.join(",") + '};' + data + mount[framework] + (composite ? "" : controlledSource(framework) + shadowSource(framework) + radioSource(framework) + radioSource(framework, true));
}


function shadowSource(framework) {
  const setup = `
    const shadowHost = document.createElement("div");
    document.body.append(shadowHost);
    const shadow = shadowHost.attachShadow({ mode: "open" });
    const shadowForm = document.createElement("form");
    shadowForm.id = "shadow-reset";
    shadow.append(shadowForm);
    const inputMount = document.createElement("div");
    shadowForm.append(inputMount);
    window.shadowChanges = [];
    const shadowProps = { name: "shadow", defaultValue: "أول", ariaLabel: "الاسم",
      onChange: value => window.shadowChanges.push(value) };
  `;
  return setup + {
    react: 'createRoot(inputMount).render(React.createElement(Input, shadowProps));',
    vue: 'createApp({render: () => h(Input, shadowProps)}).mount(inputMount);',
    svelte: 'mount(Input, {target: inputMount, props: shadowProps});',
    angular: `(async () => {
      const app = await createApplication({providers:[provideZonelessChangeDetection()]});
      const ref = createComponent(Input, {environmentInjector: app.injector, hostElement: inputMount});
      for (const [key, value] of Object.entries(shadowProps)) ref.setInput(key, value);
      app.attachView(ref.hostView);
      ref.changeDetectorRef.detectChanges();
    })();`,
    lit: 'inputMount.append(Object.assign(new Input(), shadowProps));',
  }[framework];
}

async function shadowReset(page) {
  const form = page.locator("#shadow-reset");
  const field = form.locator("input");
  const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const observe = async () => ({ value: await field.inputValue(),
    data: await form.evaluate(el => [...new FormData(el)]), changes: await page.evaluate(() => window.shadowChanges) });
  await field.waitFor({ state: "attached" });
  const initial = await observe();
  await field.fill("تعديل");
  await settle();
  const edited = await observe();
  await form.evaluate(el => {
    el.addEventListener("reset", e => e.preventDefault(), { once: true });
    el.reset();
  });
  await settle();
  const canceled = await observe();
  // Unlike a call to form.reset(), a browser click can run a microtask
  // between the capture handler and the canceling listener on the form.
  await form.evaluate(el => {
    const button = document.createElement("button");
    button.type = "reset";
    button.textContent = "إعادة ضبط";
    el.append(button);
    el.addEventListener("reset", event => {
      event.preventDefault();
      button.dataset.canceled = String(event.isTrusted && event.defaultPrevented);
    }, { once: true });
  });
  const button = form.getByRole("button", { name: "إعادة ضبط", exact: true });
  await button.click();
  await settle();
  const trustedCanceled = { ...await observe(), prevented: await button.getAttribute("data-canceled") };
  const immediate = await form.evaluate(el => {
    el.reset();
    return [...new FormData(el)];
  });
  await settle();
  const reset = await observe();
  await field.fill("جديد");
  await settle();
  const beforeMove = await observe();
  await form.evaluate(el => {
    const host = document.createElement("div");
    document.body.append(host);
    host.attachShadow({ mode: "open" }).append(el);
    el.addEventListener("reset", event => {
      el.dataset.trustedReset = String(event.isTrusted);
    }, { once: true });
  });
  await settle();
  const afterMove = await observe();
  await button.click();
  await settle();
  const movedReset = { ...await observe(), trusted: await form.getAttribute("data-trusted-reset") };
  return { initial, edited, canceled, trustedCanceled, immediate, reset, beforeMove, afterMove, movedReset };
}

function radioSource(framework, moving = false) {
  const setup = `
    {
    const owner = document.createElement("form");
    document.body.append(owner);
    const radioForm = ${moving ? 'document.createElement("div")' : 'owner'};
    owner.id = "${moving ? "radio-original" : "radio-states"}";
    if (owner !== radioForm) {
      radioForm.id = "radio-moving";
      owner.append(radioForm);
    }
    const requests = window.${moving ? "movingRequests" : "radioRequests"} = [];
    const radioProps = [
      ["emptyDefault", { defaultValue: "" }],
      ["acceptedEmpty", { value: "" }],
      ["acceptedOther", { value: "x" }],
    ].map(([name, state]) => ({
      name, ...state, ariaLabel: "خطة " + name,
      options: [{ value: "", label: "بدون" }, { value: "x", label: "أخرى" }],
      onChange: value => requests.push([name, value]),
    }));
  `;
  return setup + {
    react: 'createRoot(radioForm).render(radioProps.map(p=>React.createElement(RadioGroup,{...p,key:p.name})));',
    vue: 'createApp({render:()=>radioProps.map(p=>h(RadioGroup,{...p,key:p.name}))}).mount(radioForm);',
    svelte: 'for(const props of radioProps)mount(RadioGroup,{target:radioForm,props});',
    angular: `(async()=>{
      const app = await createApplication({providers:[provideZonelessChangeDetection()]});
      for (const p of radioProps) {
        const ref = createComponent(RadioGroup, {environmentInjector:app.injector});
        for (const [k,v] of Object.entries(p)) ref.setInput(k,v);
        radioForm.append(ref.location.nativeElement);
        app.attachView(ref.hostView);
        ref.changeDetectorRef.detectChanges();
      }
    })();`,
    lit: 'for(const p of radioProps)radioForm.append(Object.assign(new RadioGroup(),p));',
  }[framework] + "}";
}

async function exerciseNewOwner(page) {
  const group = page.locator("#radio-moving");
  const inputs = group.locator('input[type="radio"]');
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const capture = async () => ({
    checked: await inputs.evaluateAll(nodes => nodes.map(input => input.checked)),
    ...await group.evaluate(node => {
      const owner = node.closest("form");
      return {owner: owner.id, data: [...new FormData(owner)], requests: window.movingRequests};
    }),
  });
  await inputs.nth(5).waitFor({state: "attached"});
  await settle();
  const initial = await capture();
  await inputs.nth(1).click();
  await settle();
  const edited = await capture();
  await group.evaluate(node => {
    const host = document.createElement("div");
    document.body.append(host);
    const next = document.createElement("form");
    next.id = "radio-new";
    host.attachShadow({mode: "open"}).append(next);
    next.append(node);
  });
  await settle();
  const moved = await capture();
  const previous = await page.locator("#radio-original").evaluate(form => {
    form.reset();
    return [...new FormData(form)];
  });
  await settle();
  const oldReset = await capture();
  const owner = page.locator("#radio-new");
  await owner.evaluate(form => {
    form.addEventListener("reset", event => event.preventDefault(), {once: true});
    form.reset();
  });
  await settle();
  const canceled = await capture();
  const immediate = await owner.evaluate(form => {
    form.reset();
    return [...new FormData(form)];
  });
  await settle();
  const reset = await capture();
  await inputs.nth(1).click();
  await settle();
  return {initial, edited, moved, previous, oldReset, canceled, immediate, reset, again: await capture()};
}

async function exerciseRadioStates(page) {
  const form = page.locator("#radio-states");
  const controls = form.locator('input[type="radio"]');
  const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const capture = async () => ({
    checked: await controls.evaluateAll(inputs => inputs.map(input => input.checked)),
    data: await form.evaluate(f => [...new FormData(f)]),
    requests: await page.evaluate(() => window.radioRequests),
  });
  await controls.nth(5).waitFor({state:"attached"});
  await settle();
  const initial = await capture();
  for (const index of [1, 3, 4]) {
    await controls.nth(index).click();
    await settle();
  }
  const edited = await capture();
  const immediate = await form.evaluate(f => { f.reset(); return [...new FormData(f)]; });
  await settle();
  return { initial, edited, immediate, reset: await capture(), newOwner: await exerciseNewOwner(page) };
}

export function assertRadioObservations(result) {
  const requests = [["emptyDefault","x"],["acceptedEmpty","x"],["acceptedOther",""]];
  const selected = [["emptyDefault",""],["acceptedEmpty",""],["acceptedOther","x"]];
  const initial = [true,false,true,false,false,true];
  assert.ok(result, "missing controlled radio observations");
  assert.deepEqual(result.initial, { checked: initial, data: selected, requests: [] }, "explicit empty default and controlled values");
  assert.deepEqual(result.edited, {
    checked: [false,true,true,false,false,true],
    data: [["emptyDefault","x"],...selected.slice(1)],
    requests,
  }, "declined radio requests must preserve both empty and nonempty values");
  assert.deepEqual(result.immediate, selected, "synchronous radio reset restores the explicit default");
  assert.deepEqual(result.reset, { checked: initial, data: selected, requests }, "radio reset preserves controlled selection without callbacks");
  const first = {owner: "radio-original", checked: initial, data: selected, requests: []};
  const edited = {owner: first.owner, checked: [false,true,true,false,false,true],
    data: [["emptyDefault","x"], ...selected.slice(1)], requests: [requests[0]]};
  const moved = {...edited, owner: "radio-new"};
  assert.deepEqual(result.newOwner, {
    initial: first, edited, moved, previous: [], oldReset: moved, canceled: moved,
    immediate: selected, reset: {...first, owner: moved.owner, requests: moved.requests},
    again: {...moved, requests: [requests[0], requests[0]]},
  }, "radio selection follows a new form across shadow roots through cancellation, reset and another edit");
}

function controlledSource(framework) {
  const setup = 'window.__formRequests=[]; const controlHost=document.getElementById("controlled-mount"); const textRequest=v=>window.__formRequests.push(["text",v]); const gateRequest=v=>window.__formRequests.push(["gate",v]);';
  const renderers = {
    react: 'let parentText="دبي",parentGate=false; const controlRoot=createRoot(controlHost); const renderControlled=()=>controlRoot.render(React.createElement(React.Fragment,null,React.createElement(Input,{name:"controlledText",ariaLabel:"متحكم",value:parentText,onChange:textRequest}),React.createElement(Checkbox,{name:"controlledGate",ariaLabel:"اختيار متحكم",checked:parentGate,onChange:gateRequest}))); window.__acceptForms=()=>{parentText="قبول";parentGate=true;renderControlled()};renderControlled();',
    vue: 'import {reactive} from "vue";const parentState=reactive({text:"دبي",gate:false});createApp({render:()=>[h(Input,{name:"controlledText",ariaLabel:"متحكم",value:parentState.text,onChange:textRequest}),h(Checkbox,{name:"controlledGate",ariaLabel:"اختيار متحكم",checked:parentState.gate,onChange:gateRequest})]}).mount(controlHost);window.__acceptForms=()=>{parentState.text="قبول";parentState.gate=true};',
    svelte: 'import {SvelteMap} from "svelte/reactivity";const parentState=new SvelteMap([["text","دبي"],["gate",false]]);mount(Input,{target:controlHost,props:{name:"controlledText",ariaLabel:"متحكم",get value(){return parentState.get("text")},onChange:textRequest}});mount(Checkbox,{target:controlHost,props:{name:"controlledGate",ariaLabel:"اختيار متحكم",get checked(){return parentState.get("gate")},onChange:gateRequest}});window.__acceptForms=()=>{parentState.set("text","قبول");parentState.set("gate",true)};',
    angular: '(async()=>{const app=await createApplication({providers:[provideZonelessChangeDetection()]});const refs=[];for(const [C,props] of [[Input,{name:"controlledText",ariaLabel:"متحكم",value:"دبي",onChange:textRequest}],[Checkbox,{name:"controlledGate",ariaLabel:"اختيار متحكم",checked:false,onChange:gateRequest}]]){const ref=createComponent(C,{environmentInjector:app.injector});for(const [k,v] of Object.entries(props))ref.setInput(k,v);controlHost.appendChild(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges();refs.push(ref)}window.__acceptForms=()=>{refs[0].setInput("value","قبول");refs[1].setInput("checked",true);refs.forEach(r=>r.changeDetectorRef.detectChanges())}})();',
    lit: 'const controlledText=Object.assign(new Input(),{name:"controlledText",ariaLabel:"متحكم",value:"دبي",onChange:textRequest});const controlledGate=Object.assign(new Checkbox(),{name:"controlledGate",ariaLabel:"اختيار متحكم",checked:false,onChange:gateRequest});controlHost.append(controlledText,controlledGate);window.__acceptForms=()=>{controlledText.value="قبول";controlledGate.checked=true};',
  };
  return setup + renderers[framework];
}

export function assertControlledFormObservations(result) {
  assert.deepEqual(result.refused.requests, [["text","رفض"],["gate",true]], "controlled requests preserve callback values");
  assert.deepEqual(result.refused.values, ["دبي",false], "controlled parent refusal restores DOM");
  assert.deepEqual(sorted(result.refused.data), [["controlledText","دبي"]], "controlled refused values cannot enter form data");
  for (const stage of ["accepted","reset"]) {
    assert.deepEqual(result[stage].values, ["قبول",true], stage + ": accepted controlled state");
    assert.deepEqual(sorted(result[stage].data), sorted([["controlledText","قبول"],["controlledGate","on"]]), stage + ": controlled submitted values");
    assert.deepEqual(result[stage].requests, result.refused.requests, stage + ": parent changes and reset cannot emit user callbacks");
  }
  assert.deepEqual(result.explicit.owner, [], "explicit owner excludes the containing form");
  assert.deepEqual(result.explicit.remote, [["account","نور"]], "explicit owner includes the named value");
  assert.deepEqual(result.disabledDefault, { disabled: true, value: "never" }, "individual disabled default survives fieldset changes");
}

async function exerciseControlledForms(page, report) {
  const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const text=page.locator('#controlled input[name="controlledText"]'), gate=page.locator('#controlled input[name="controlledGate"]');
  await text.waitFor({state:"attached"});
  const capture=async()=>({ values:[await text.inputValue(),await gate.isChecked()],data:await page.locator("#controlled").evaluate(f=>[...new FormData(f)]),requests:await page.evaluate(()=>window.__formRequests) });
  const result=report.controlled={};
  await text.fill("رفض");await gate.focus();await page.keyboard.press("Space");await wait();result.refused=await capture();
  await page.evaluate(()=>window.__acceptForms());await wait();result.accepted=await capture();
  await page.locator("#controlled").evaluate(f=>f.reset());await wait();result.reset=await capture();
  // Native controls use their form attribute. Form-associated custom elements own it on their host.
  await page.locator('#library-mount [data-form-case="account"] input').evaluate(input=>{
    let owner=input,root=input.getRootNode();while(root.host){owner=root.host;root=owner.getRootNode()}
    owner.setAttribute("form","explicit-owner");
  });
  await wait();result.explicit={ owner:await page.locator("#library-other").evaluate(f=>[...new FormData(f)].filter(([k])=>k==="account")),remote:await page.locator("#explicit-owner").evaluate(f=>[...new FormData(f)]) };
  await page.locator("#library-other > fieldset").evaluate(f=>{f.disabled=true});
  await wait();await page.locator("#library-other > fieldset").evaluate(f=>{f.disabled=false});await wait();
  const inactive=page.locator('#library-mount [data-form-case="inactive"] input');
  result.disabledDefault={disabled:await inactive.isDisabled(),value:await inactive.inputValue()};
  return result;
}

export const nativeFormMarkup = `<form id="native">
<div data-form-case="unnamed"><input aria-label="اختياري"></div>
<div data-form-case="account"><input name="account" required aria-label="الحساب"></div>
<div data-form-case="accepted"><input type="checkbox" name="accepted" aria-label="الموافقة"></div>
<div data-form-case="explicit"><input type="checkbox" name="explicit" value="yes" aria-label="تأكيد"></div>
<div data-form-case="inactive"><input name="inactive" disabled value="never" aria-label="معطل"></div>
<div data-form-case="city"><label>المدينة<input name="city" required></label></div>
<div data-form-case="alerts"><label>رسائل<input type="checkbox" role="switch" name="alerts" value="yes"></label></div>
<div data-form-case="plan"><label>خطة أ<input type="radio" name="plan" value="a"></label></div>
<div data-form-case="emptyPlan"><label>بدون خطة<input type="radio" name="emptyPlan" value=""></label></div>
</form>`;

function sorted(entries) { return [...entries].sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv)); }
// The reference is an observation too. Matching omissions on the two sides
// cannot establish that a required control is invalid or has the right owner.
function assertNativeControl(reference, [id, type, props], stage) {
  const filled = stage !== "initial" && stage !== "reset";
  const edits = { unnamed: "unused", account: "نور", city: "دبي" };
  const toggle = type === "RadioGroup" || type === "Checkbox" || type === "Switch";
  const value = type === "RadioGroup" ? props.options[0].value
    : toggle ? props.value ?? "on" : (filled ? edits[id] : undefined) ?? props.defaultValue ?? "";
  const expected = {
    case: id, name: props.name ?? "", value, checked: filled && toggle,
    disabled: stage === "disabled" || props.disabled === true,
    valid: !props.required || filled, associated: true, innerAssociated: true,
  };
  for (const [key, fact] of Object.entries(expected)) {
    assert.equal(reference?.[key], fact, stage + ": native " + id + "." + key);
  }
}

export function assertFormObservations(report) {
  assert.equal(report.stages.length, 6, "forms require initial, filled, reset, reassociated, disabled and restored observations");
  assert.deepEqual(report.errors, [], "form fixture runtime errors");
  for (const [index, label] of ["initial", "filled", "reset", "reassociated", "disabled", "restored"].entries()) {
    const { stage, library, native } = report.stages[index];
    assert.equal(stage, label);
    assert.equal(native.controls.length, formCases.length, label + ": native controls mounted");
    assert.equal(library.controls.length, formCases.length, label + ": public controls mounted");
    assert.equal(native.valid, ["filled", "reassociated", "disabled", "restored"].includes(label), label + ": reference validity");
    assert.equal(library.valid, native.valid, label + ": outer form validity");
    assert.deepEqual(sorted(library.data), sorted(native.data), label + ": native submitted entries");
    for (let i = 0; i < formCases.length; i++) {
      const control = library.controls[i], reference = native.controls[i];
      assert.equal(control.case, formCases[i][0], label + ": control identity");
      if (control.case === "emptyPlan") {
        assert.equal(reference.value, "", label + ": reference must offer the empty radio value");
        assert.equal(reference.checked, !["initial", "reset"].includes(label), label + ": checked radio differs from absent selection");
      }
      assertNativeControl(reference, formCases[i], label);
      assert.equal(typeof control.innerAssociated, "boolean", label + ": native or host association");
      for (const key of ["name", "value", "checked", "disabled", "valid", "associated"]) {
        assert.equal(control[key], reference[key], label + ": " + control.case + "." + key);
      }
      assert.ok(!["name", "type", "placeholder"].some(key => control.attributes[key] === "undefined"), label + ": absent attributes cannot become undefined strings");
    }
    assert.deepEqual(sorted(report.stages[index].otherLibrary), sorted(report.stages[index].otherNative), label + ": previous form excludes moved controls");
  }

  assert.deepEqual(sorted(report.stages[4].native.data), [], "disabled fieldset excludes every native control");
  const completed = sorted([["account", "نور"], ["accepted", "on"], ["explicit", "yes"], ["city", "دبي"], ["alerts", "yes"], ["plan", "a"], ["emptyPlan", ""]]);
  for (const index of [1, 3, 5]) assert.deepEqual(sorted(report.stages[index].native.data), completed, "native reference expected completed entries");
  for (const index of [0, 2]) assert.deepEqual(sorted(report.stages[index].native.data), [["account", ""], ["city", ""]], "empty required controls stay named");
  for (const row of report.stages.slice(3)) assert.deepEqual(row.otherNative, [], "previous form must be empty after reassociation");
  const empty = [["account", ""], ["city", ""]];
  assert.deepEqual(report.immediateReset, { library: empty, native: empty }, "immediate reset must restore submitted values in the same task");
  assert.deepEqual(report.canceled, { ...report.stages[1], stage: "canceled" }, "canceled reset must leave the entire filled form intact");
  assert.deepEqual(report.resetCallbacks?.filled, [["account", "نور"], ["accepted", true]], "expected user callbacks before testing reset");
  for (const key of ["canceled", "reset"]) {
    assert.deepEqual(report.resetCallbacks[key], report.resetCallbacks.filled, "silent reset must not add a change callback");
  }
  const shadowEdited = { value: "تعديل", data: [["shadow", "تعديل"]], changes: ["تعديل"] };
  const secondEdit = { value: "جديد", data: [["shadow", "جديد"]], changes: ["تعديل", "جديد"] };
  assert.deepEqual(report.shadow, {
    initial: { value: "أول", data: [["shadow", "أول"]], changes: [] },
    edited: shadowEdited, canceled: shadowEdited, immediate: [["shadow", "أول"]],
    trustedCanceled: { ...shadowEdited, prevented: "true" },
    reset: { value: "أول", data: [["shadow", "أول"]], changes: ["تعديل"] },
    beforeMove: secondEdit, afterMove: secondEdit,
    movedReset: { value: "أول", data: [["shadow", "أول"]], changes: secondEdit.changes, trusted: "true" },
  }, "shadow form reset must preserve cancellation and restore defaults without callbacks");
  assertControlledFormObservations(report.controlled);
  assertRadioObservations(report.radio);
}

export async function exerciseForms({ page, observation }) {
  const report = observation.forms ??= { stages: [], errors: [] };
  const errors = error => report.errors.push(error.message);
  page.on("pageerror", errors);
  const wait = () => page.evaluate(() => new Promise(resolveFrame => requestAnimationFrame(() => requestAnimationFrame(resolveFrame))));
  const snapshot = async stage => {
    const facts = {};
    for (const side of ["library", "native"]) {
      facts[side] = await page.locator("#" + side + (stage === "reassociated" || stage === "disabled" || stage === "restored" ? "-other" : "")).evaluate(form => {
        function inputs(root) {
          return [...root.querySelectorAll("*")].flatMap(el => [
            ...(el.localName === "input" ? [el] : []),
            ...(el.shadowRoot ? inputs(el.shadowRoot) : []),
          ]);
        }
        return { valid: form.checkValidity(), data: [...new FormData(form)], controls: [...form.querySelectorAll("[data-form-case]")].map(box => {
          const input = inputs(box)[0];
          return input ? { case: box.dataset.formCase, name: input.name, value: input.value, checked: input.checked,
            disabled: input.matches(":disabled"), valid: input.checkValidity(), associated: input.form === form || (() => {
              let root = input.getRootNode();
              while (root.host) {
                if ([...form.elements].includes(root.host)) return true;
                root = root.host.getRootNode();
              }
              return false;
            })(), innerAssociated: input.form === form,
            attributes: Object.fromEntries(["name", "type", "placeholder"].map(key => [key, input.getAttribute(key)])) } : { case: box.dataset.formCase, missing: true };
        }) };
      });
    }
    const otherLibrary = await page.locator("#library").evaluate(el => [...new FormData(el)]);
    const otherNative = await page.locator("#native").evaluate(el => [...new FormData(el)]);
    const row = { stage, ...facts, otherLibrary, otherNative };
    if (stage === "canceled") report.canceled = row;
    else report.stages.push(row);
  };
  const fill = async () => {
    for (const side of ["native", "library"]) {
      for (const [id, value] of [["unnamed", "unused"], ["account", "نور"], ["city", "دبي"]]) {
        await page.locator("#" + side + '-mount [data-form-case="' + id + '"] input').fill(value);
      }
      for (const id of ["accepted", "explicit", "alerts", "plan", "emptyPlan"]) {
        await page.locator("#" + side + '-mount [data-form-case="' + id + '"] input').focus();
        await page.keyboard.press("Space");
      }
    }
    await wait();
  };
  try {
    await page.locator('#library [data-form-case="account"] input').waitFor({ state: "attached" });
    await wait();
    await snapshot("initial");
    await fill();
    await snapshot("filled");
    const requests = () => page.evaluate(() => window.__resetChanges);
    report.resetCallbacks = { filled: await requests() };
    await page.evaluate(() => {
      for (const side of ["library", "native"]) {
        const form = document.getElementById(side);
        form.addEventListener("reset", event => event.preventDefault(), { once: true });
        form.reset();
      }
    });
    await wait();
    await snapshot("canceled");
    report.resetCallbacks.canceled = await requests();
    report.immediateReset = await page.evaluate(() => {
      const read = selector => {
        const form = document.querySelector(selector);
        form.reset();
        return [...new FormData(form)];
      };
      return { library: read("#library"), native: read("#native") };
    });
    await wait();
    await snapshot("reset");
    report.resetCallbacks.reset = await requests();
    // A form move must change the controls' actual owner, without remounting.
    await fill();
    await page.evaluate(() => { for (const side of ["library", "native"]) document.querySelector("#" + side + "-other fieldset").appendChild(document.querySelector("#" + side + "-mount")); });
    await wait();
    await snapshot("reassociated");
    await page.evaluate(() => document.querySelectorAll("fieldset").forEach(el => { el.disabled = true; }));
    await wait();
    await snapshot("disabled");
    await page.evaluate(() => document.querySelectorAll("fieldset").forEach(el => { el.disabled = false; }));
    await wait();
    await snapshot("restored");
    await exerciseControlledForms(page, report);
    report.radio = await exerciseRadioStates(page);
    report.shadow = await shadowReset(page);
    assertFormObservations(report);
    return report;
  } finally { page.off("pageerror", errors); }
}

// The detached reader has the recorded esbuild inputs, not the install.
export function formBundleModules(inputs, { consumer, framework }, label) {
  assert.ok(Array.isArray(inputs) && inputs.includes("<stdin>"), label);
  assert.equal(new Set(inputs).size, inputs.length, label);
  const modules = [];
  const component = "node_modules/@fsds/" + framework + "/";
  for (const input of inputs) {
    if (input === "<stdin>") continue;
    assert.ok(typeof input === "string" && input.startsWith("node_modules/") &&
      !input.includes("\\") && !input.includes("\0") &&
      input.split("/").every(part => part && part !== "." && part !== ".."), label);
    if (input.startsWith(component)) {
      assert.ok(input.startsWith(component + "dist/"), label);
      modules.push(consumer + "/" + input);
    }
  }
  assert.ok(modules.length, label);
  return modules;
}

export function assertInstalledFormModules(inputs, { consumer, framework, linkedPeerStore }) {
  const root = realpathSync(consumer);
  const packageRoot = join(root, "node_modules/@fsds", framework);
  assert.equal(realpathSync(packageRoot), packageRoot, "forms package cannot link outside installed consumer");
  const implementation = [];
  const localInputs = [];
  const store = linkedPeerStore && realpathSync(linkedPeerStore);
  for (const input of Object.keys(inputs)) {
    if (input === "<stdin>") { localInputs.push(input); continue; }
    const path = realpathSync(resolve(consumer, input));
    assert.ok(!/[/\\]packages[/\\]ds-[^/\\]+[/\\]src[/\\]/.test(path), "forms bundle imported workspace implementation: " + path);
    // Only the aggregate fixture links framework peers. Its external inputs
    // must resolve into the specified pnpm store and cannot carry FSDS code.
    if (!path.startsWith(join(root, "node_modules") + "/")) {
      assert.ok(store && path.startsWith(store + "/") &&
        !path.includes("/@fsds/") && !input.includes("@fsds/") &&
        path.slice(store.length + 1).includes("/node_modules/"), "forms bundle inputs: " + input);
      continue;
    }
    localInputs.push(input);
    if (path.includes("/@fsds/" + framework + "/")) {
      const local = relative(join(packageRoot, "dist"), path);
      assert.ok(local && !local.startsWith("..") && !isAbsolute(local), "forms implementation escaped installed dist: " + path);
      implementation.push(path);
    }
  }
  assert.ok(implementation.length, "form fixture must load installed public package");
  const recorded = formBundleModules(localInputs, { consumer: root, framework }, "forms bundle inputs");
  assert.deepEqual(implementation, recorded, "forms bundle must use the recorded installed modules");
  return implementation;
}

export const verifyInstalledForms = options => runInstalledForms(options, false);
export const verifyInstalledCompositeForms = options => runInstalledForms(options, true);

async function runInstalledForms({ repo, consumer, evidence, framework, browser, linkedPeerStore }, composite) {
  const file = (composite ? "composite-" : "forms-") + framework;
  assert.ok(frameworks.includes(framework), "unknown forms framework");
  const tools = createRequire(join(repo, "package.json"));
  const installed = createRequire(join(consumer, "package.json"));
  const { build } = createRequire(tools.resolve("vite"))("esbuild");
  const plugins = [];
  if (framework === "svelte") {
    const compiler = installed("svelte/compiler");
    plugins.push({ name: "forms-svelte", setup(builder) {
      builder.onLoad({ filter: /\.svelte$/ }, ({ path }) => ({ contents: compiler.compile(readFileSync(path, "utf8"), { filename: path, generate: "client" }).js.code, loader: "js" }));
      builder.onLoad({ filter: /\.svelte\.js$/ }, ({ path }) => ({ contents: compiler.compileModule(readFileSync(path, "utf8"), { filename: path, generate: "client" }).js.code, loader: "js" }));
    } });
  }
  if (framework === "angular") {
    const angularTools = createRequire(join(repo, "packages/ds-angular/package.json"));
    const babel = createRequire(angularTools.resolve("@angular/compiler-cli/package.json"))("@babel/core");
    const { default: linker } = await import(pathToFileURL(angularTools.resolve("@angular/compiler-cli/linker/babel")).href);
    plugins.push({ name: "forms-angular", setup(builder) { builder.onLoad({ filter: /\.[cm]?js$/ }, ({ path }) => {
      const code = readFileSync(path, "utf8");
      if (code.includes("ngDeclare")) return { contents: babel.transformSync(code, { filename: path, configFile: false, babelrc: false, plugins: [linker] }).code, loader: "js" };
    }); } });
  }
  mkdirSync(evidence, { recursive: true });
  const packageManifest = JSON.parse(readFileSync(join(consumer, "node_modules/@fsds", framework, "package.json"), "utf8"));
  const peerName = { react: "react", vue: "vue", svelte: "svelte", angular: "@angular/core", lit: "lit" }[framework];
  const peerManifest = JSON.parse(readFileSync(join(consumer, "node_modules", peerName, "package.json"), "utf8"));
  const observation = { framework, package: { name: packageManifest.name, version: packageManifest.version }, peer: { name: peerManifest.name, version: peerManifest.version }, node: process.versions.node, consumer: realpathSync(consumer), forms: { stages: [], errors: [] } };
  let ownedBrowser, page;
  try {
    const bundle = await build({ absWorkingDir: resolve(consumer), tsconfigRaw: { compilerOptions: {} }, stdin: { contents: formSource(framework, composite), resolveDir: consumer }, bundle: true, write: false, metafile: true, plugins, conditions: ["browser", "svelte"], define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent" });
    observation.bundleInputs = Object.keys(bundle.metafile.inputs);
    observation.modules = assertInstalledFormModules(bundle.metafile.inputs, { consumer, framework, linkedPeerStore });
    browser ??= ownedBrowser = await tools("@playwright/test").chromium.launch();
    observation.browser = { engine: browser.browserType().name(), version: browser.version() };
    page = await browser.newPage({ locale: "ar-EG" });
    page.setDefaultTimeout(15000);
    if (composite) await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body><form id="library"><fieldset id="library-mount"></fieldset></form></body></html>');
    else await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body><form id="library"><div id="library-mount"></div></form>' + nativeFormMarkup.replace('<form id="native">', '<form id="native"><div id="native-mount">').replace("</form>", "</div></form>") + '<form id="library-other"><fieldset></fieldset></form><form id="native-other"><fieldset></fieldset></form><form id="controlled"><div id="controlled-mount"></div></form><form id="explicit-owner"></form></body></html>');
    page.on("pageerror", error => observation.forms.errors.push(error.message));
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    if (composite) await exerciseCompositeForms(page, observation.forms);
    else await exerciseForms({ page, observation });
    observation.passed = true;
    return observation;
  } catch (error) {
    observation.error = error.stack ?? String(error);
    throw error;
  } finally {
    if (page) await page.screenshot({ path: join(evidence, file + ".png"), fullPage: true }).catch(error => { observation.screenshotError = error.message; });
    writeFileSync(join(evidence, file + ".json"), JSON.stringify(observation, null, 2));
    await page?.close();
    await ownedBrowser?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [, , consumer, evidence, ...selected] = process.argv;
  assert.ok(consumer && evidence, "forms.mjs <installed-consumer> <evidence-dir> [framework ...]");
  const failures = [];
  for (const framework of selected.length ? selected : frameworks) {
    try { await verifyInstalledForms({ repo: process.cwd(), consumer: resolve(consumer), evidence: resolve(evidence), framework }); }
    catch (error) { failures.push(framework); console.error(framework + ": " + error.message); }
  }
  if (failures.length) process.exitCode = 1;
}
