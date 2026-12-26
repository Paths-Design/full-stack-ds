import assert from "node:assert/strict";
import test from "node:test";
import { assertExample, fallback } from "./scenarios.mjs";
import { source } from "./verify.mjs";
import { readStylesheet } from "./verify.mjs";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("CSS bytes must come from the installed owner even when resolved through a link", () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "fsds-example-css-")));
  try {
    const tokens = join(root, "node_modules/@fsds/tokens/generated");
    mkdirSync(tokens, {recursive: true});
    const specifier = "@fsds/tokens/tokens.css";
    const file = join(tokens, "tokens.css");
    const external = join(root, "workspace.css");
    writeFileSync(external, "body { width: 123px }");
    symlinkSync(external, file);
    assert.throws(() => readStylesheet(root, {resolve: () => file}, specifier), /linked example stylesheet/);
    assert.throws(() => readStylesheet(root, {resolve: () => external}, specifier), /outside installed package/);
    const valid = join(tokens, "valid.css");
    writeFileSync(valid, "body { width: 456px }");
    const sheet = readStylesheet(root, {resolve: () => valid}, specifier);
    assert.equal(sheet.content, "body { width: 456px }");
    assert.equal(sheet.input.file, "node_modules/@fsds/tokens/generated/valid.css");
    assert.throws(() => readStylesheet(root, {resolve: () => valid}, "@fsds/vue/styles.css"), /outside installed package/);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});
const progress=()=>({errors:[],calls:[[50,100],[50,100],[50,100],[50,100],[50,100],[50,100]],items:["linear","circular"].flatMap(variant=>["sm","md","lg"].map((size,i)=>({id:variant+"-"+size,text:"قيمة 50",role:{name:"التقدم",value:"50"},track:{width:variant==="circular"?16*(i+1):240,height:variant==="circular"?16*(i+1):2**(i+1)}})))});
const valid={
 Progress:progress,
 Image:()=>({errors:[],source:fallback,complete:true,decoded:true,naturalWidth:12,alt:"صورة تجريبية"}),
 Divider:()=>({errors:[],decorative:{hidden:true,title:"فاصل",thickness:8},semantic:{role:"separator",orientation:"vertical",thickness:8,title:"فاصل عمودي",separators:1},decorativeCount:0}),
 Spinner:()=>({errors:[],early:{elapsed:40,visible:false},late:{elapsed:3100,visible:true},namedStatuses:1}),
};
for(const component of Object.keys(valid))test(component+" accepts expected observable behavior",()=>assertExample(component,valid[component]()));
for(const [component,label,mutate]of[
 ["Progress","incorrect formatter arguments",f=>f.calls[0]=[5,10]],
 ["Progress","repeated size",f=>f.items[4]=f.items[3]],
 ["Progress","fixed circular diameter",f=>f.items[5].track={width:32,height:32}],
 ["Image","decode rejected despite completed loading",f=>f.decoded=false],
 ["Divider","vertical stroke ignored",f=>f.semantic.thickness=1],
 ["Divider","vertical title ignored",f=>f.semantic.title=""],
 ["Divider","decorative element still exposed",f=>f.decorativeCount=1],
 ["Divider","semantic element hidden",f=>f.semantic.separators=0],
 ["Spinner","negative elapsed time",f=>f.early.elapsed=-12],
 ["Progress","uncalled formatter",f=>f.calls=[]],
 ["Progress","empty formatted value",f=>f.items[0].text=""],
 ["Progress","flat circular geometry",f=>f.items[3].track.height=8],
 ["Progress","ignored size",f=>f.items[1].track.height=f.items[0].track.height],
 ["Image","failed source retained",f=>f.source="bad"],
 ["Image","fallback fails decoding",f=>f.naturalWidth=0],
 ["Divider","decorative separator exposed",f=>f.decorative.hidden=false],
 ["Divider","thickness ignored",f=>f.decorative.thickness=1],
 ["Spinner","shown prematurely",f=>f.early.visible=true],
 ["Spinner","never appears",f=>f.late.visible=false],
 ["Spinner","too late for early evidence",f=>f.early.elapsed=3100],
])test(component+" rejects "+label,()=>{const f=valid[component]();mutate(f);assert.throws(()=>assertExample(component,f))});
for(const framework of ["react","vue","svelte","angular","lit"])test(framework+" uses installed public imports and explicit inputs",()=>{const s=source(framework);assert.ok(s.includes('from "@fsds/'+framework+'"'));for(const name of ["Progress","Image","Divider","Spinner"])assert.ok(s.includes(name));assert.ok(s.includes("formatValue"));assert.ok(s.includes("showAfterMs"))});
test("rejects unknown components and frameworks",()=>{assert.throws(()=>source("native"));assert.throws(()=>assertExample("Unknown",{errors:[]}))});
import {interactionSource,assertInteraction} from "./interactions.mjs";
const atomicAttempt=()=>({injections:1,attempts:[{inputValue:"لا توجد",inputConnected:true,keys:["ArrowDown","Enter"],beforeActions:[],afterActions:[]}]});
const interactionFacts={
 NavTree:()=>({errors:[],fixtureKind:"native-flat",listCount:1,items:[{parent:"list"}],directChildren:["LI"],axe:{violations:[],incomplete:[]},labelVisible:true}),
 Command:()=>({errors:[],sameTask:atomicAttempt(),trace:{filters:[["Alpha","لا توجد"]],actions:[]},visibleOptions:0,
   initialOption:{count:1,owned:true,visible:true},restoredOption:{count:1,owned:true,visible:true},
   restoredTrace:{filters:[["Alpha","اعرض"]],actions:["alpha"]}}),
 OTP:()=>({errors:[],values:["1","2"],trace:{changes:["1","12"],complete:["12"]}}),
};
for(const component of Object.keys(interactionFacts))test(component+" accepts meaningful interaction facts",()=>assertInteraction(component,interactionFacts[component]()));
for(const [component,label,mutate]of[
 ["NavTree","duplicate accessible listitems",f=>f.items.push({parent:"listitem"})],
 ["NavTree","axe list violation",f=>f.axe.violations=[{id:"list"}]],
 ["NavTree","custom host invalid under native list",f=>f.directChildren=["FSDS-NAV-TREE"]],
 ["NavTree","missing list parent",f=>f.items[0].parent="main"],
 ["Command","missing same-task injection",f=>f.sameTask.injections=0],
 ["Command","same-task stale action",f=>f.sameTask.attempts[0].afterActions=["alpha"]],
 ["Command","ignored caller filter",f=>f.trace.filters=[]],
 ["Command","stale filter query",f=>f.trace.filters=[["Alpha","stale"]]],
 ["Command","rejected action executes",f=>f.trace.actions.push("Alpha")],
 ["Command","rejected result remains visible",f=>f.visibleOptions=1],
 ["Command","no visible option before filtering",f=>f.initialOption.count=0],
 ["Command","unrelated initial option",f=>f.initialOption.owned=false],
 ["Command","unrelated restored option",f=>f.restoredOption.owned=false],
 ["Command","positive query ignored",f=>f.restoredTrace.filters=[]],
 ["Command","no activation when restored",f=>f.restoredTrace.actions=[]],
 ["Command","duplicate activation",f=>f.restoredTrace.actions.push("alpha")],
 ["OTP","completion callback absent",f=>f.trace.complete=[]],
 ["OTP","duplicate completion",f=>f.trace.complete.push("12")],
])test(component+" rejects "+label,()=>{const f=interactionFacts[component]();mutate(f);assert.throws(()=>assertInteraction(component,f))});
for(const framework of ["react","vue","svelte","angular","lit"])test(framework+" mounts exported interaction components",()=>{const code=interactionSource(framework);assert.ok(code.includes('from "@fsds/'+framework+'"'));assert.ok(code.includes("CommandItem"));assert.ok(code.includes("__mountCommand"))});
import {contentCases,assertContent} from "./content.mjs";
function contentFacts(component) {
 const c=contentCases.find(c=>c.component===component);
  const badge = component === "Badge" ? {
    svgBox: {width:16,height:16}, iconHidden:"true", accessibleText:"تم",
    mutedVisible:true, mutedAccessibleText:"خطأ",
    mutedIcons:[], mutedText:"خطأ", successBackground:"rgb(0, 80, 0)", dangerBackground:"rgb(180, 0, 0)",
    successToken:"rgb(0, 80, 0)", dangerToken:"rgb(180, 0, 0)",
  } : {};
 return {errors:[],tag:c.tag,text:component==="Avatar"?"ل":c.text??c.props.text,svgVisible:true,visualOpacity:1,images:0,exposedLabelCount:0,svgBox:{width:24,height:24},...badge,injectedChildren:0,associated:true,cite:c.props.cite,href:c.props.href,target:c.props.target,disabled:true,title:c.props.title,actions:[],icons:component==="Badge"?["star"]:["check"],rows:3,busy:"true",role:component==="Avatar"?"img":component==="Card"?"group":component==="Skeleton"?"status":null,name:component==="Avatar"?"ليلى":component==="Skeleton"?"جار التحميل":null,summary:"خيارات",states:[true,false,true],expanded:["false","true","false"],lines:1,labels:component==="ShowMore"?["المزيد","أقل","المزيد"]:["توسيع","طي","توسيع"]};
}
for(const c of contentCases)test(c.component+" accepts declared public content",()=>assertContent(c.component,contentFacts(c.component)));
for(const [component,label,mutate]of[
 ["ShowMore","expanded state ignored",f=>f.expanded=["false","false","false"]],
 ["Truncate","line limit ignored",f=>f.lines=3],
 ["Icon","decorative image exposed",f=>f.images=1],
 ["Icon","decorative label exposed",f=>f.exposedLabelCount=1],
 ["Icon","decorative glyph hidden",f=>f.svgBox.width=0],
 ["Icon","decorative glyph transparent",f=>f.visualOpacity=0],
 ["Avatar","initials ignored",f=>f.text=""],
 ["Skeleton","text line count ignored",f=>f.rows=1],
 ["Status","intent icon ignored",f=>f.icons=["info"]],
 ["Badge","unrequested intent glyph",f=>f.icons=["check"]],
 ["Badge","two glyphs for one status",f=>f.icons=["star","check"]],
 ["Badge","status icon absent",f=>f.icons=[]],
 ["Badge","default size silently replaced by medium",f=>f.svgBox={width:20,height:20}],
 ["Badge","decoration exempted from hiding",f=>f.iconHidden=null],
 ["Badge","status text missing from the accessibility tree",f=>f.accessibleText=""],
 ["Badge","explicitly suppressed icon displayed",f=>f.mutedIcons=["star"]],
  ["Badge","hiding the icon hides its entire badge",f=>f.mutedVisible=false],
  ["Badge","hiding the icon hides the accessible text",f=>f.mutedAccessibleText=""],
 ["Badge","comparison content missing",f=>f.mutedText=""],
 ["Badge","success background ignored",f=>f.successBackground=f.dangerBackground],
 ["Badge","danger background ignored",f=>f.dangerBackground=f.successBackground],
 ["Badge","unresolved status colors",f=>{f.successBackground=f.successToken=undefined}],
 ["Card","grouping role absent",f=>f.role=null],
 ["Details","disclosure does not toggle",f=>f.states=[true,true,true]],
 ["Text","wrong semantic element",f=>f.tag="SPAN"],
 ["CodeSnippet","source parsed as markup",f=>f.injectedChildren=1],
 ["Label","association absent",f=>f.associated=false],
 ["Blockquote","citation ignored",f=>f.cite=null],
 ["Links","destination ignored",f=>f.href=null],
 ["Button","disabled activation runs",f=>f.actions.push("run")],
])test(component+" rejects "+label,()=>{const f=contentFacts(component);mutate(f);assert.throws(()=>assertContent(component,f))});

import {assertDisclosure, source as disclosureHarness} from "./disclosures.mjs";
import {source as controlHarness} from "./controls.mjs";

test("Angular template fixtures import the consumer compiler", async () => {
  for (const harness of [disclosureHarness, controlHarness]) {
    const entry = await harness("angular", {consumer: "/installed"});
    assert.ok(entry.startsWith('import "@angular/compiler";'));
    assert.ok(entry.includes('from "@fsds/angular"'));
  }
});
const disclosureFacts={List:()=>({errors:[],lists:1,items:1,text:"عنصر القائمة",axe:{violations:[],incomplete:[]}}),Accordion:()=>({errors:[],visible:[false,true,false],expanded:["false","true","false"]}),Popover:()=>({errors:[],visible:[false,true,false],focusRestored:true}),Tooltip:()=>({errors:[],visible:[false,true,false],description:"tooltip-id"})};
for(const [component,make]of Object.entries(disclosureFacts))test(component+" accepts nested disclosure facts",()=>assertDisclosure(component,make()));
for(const [component,mutate]of [["List",f=>f.items=0],["List",f=>f.axe.incomplete=[{id:"list"}]],["Accordion",f=>f.expanded=["false","false","false"]],["Popover",f=>f.focusRestored=false],["Tooltip",f=>f.description=null]])test(component+" rejects incorrect disclosure outcomes "+String(mutate),()=>{const f=disclosureFacts[component]();mutate(f);assert.throws(()=>assertDisclosure(component,f))});

import {assertOverlay,source as overlaySource} from "./overlays.mjs";
const overlayFacts={Sheet:()=>({body:"محتوى الجانب",errors:[],visible:[true,false],content:true,trace:{changes:[false]}}),Toast:()=>({body:"حفظ التغييرات",errors:[],visible:[true,false],content:true,trace:{changes:[false]}}),Walkthrough:()=>({errors:[],visible:true,trace:{steps:[1],next:["next"],previous:["previous"],skip:["skip"]}})};
for(const [component,make]of Object.entries(overlayFacts))test(component+" accepts pointer and public callback outcomes",()=>assertOverlay(component,make()));
for(const [component,mutate]of [["Sheet",f=>f.visible=[true,true]],["Sheet",f=>f.trace.changes=[]],["Toast",f=>f.content=false],["Toast",f=>f.visible=[true,true]],["Walkthrough",f=>f.trace.steps=[]],["Walkthrough",f=>f.trace.next=[]],["Walkthrough",f=>f.trace.skip=[]]])test(component+" rejects failed overlay outcome "+String(mutate),()=>{const f=overlayFacts[component]();mutate(f);assert.throws(()=>assertOverlay(component,f))});
for(const framework of ["react","vue","svelte","angular","lit"])test(framework+" isolates overlay lifetime",()=>{const s=overlaySource(framework);assert.ok(s.includes("__unmountOverlay"));assert.ok(s.includes('from "@fsds/'+framework+'"'))});

import {assertControl,code as controlCode} from "./controls.mjs";
const controlFacts={Tabs:()=>({orientation:"vertical",selection:[["false","true"],["false","true"],["true","false"],["true","false"],["false","true"]],panels:[[false,true],[false,true],[true,false],[true,false],[false,true]],callsAtFocus:[0,1],trace:{values:["one","two"]},width:240,boxes:[{width:120,height:32,y:0},{width:120,height:32,y:32}]}),CodeBlock:()=>({code:controlCode,injected:0,lines:["1","2"]}),Field:()=>({labelled:1,focusBeforeLabel:false,labelActivated:true,accessible:{role:"textbox",name:"الحساب",description:"الحساب مطلوب"},required:true,controlId:"account-identity",errorLinked:true,name:"account",initial:"قبل",errorVisible:true,trace:{values:["بعد"]}}),ProfileFlag:()=>({name:true,bio:true,dataNameVisible:false}),Carousel:()=>({trace:{indices:[1,0]}}),Pagination:()=>({trace:{indices:[2,0]},current:["true","true"]}),PageNavigator:()=>({trace:{indices:[1,2]},atEnd:true}),Shuttle:()=>({trace:{values:[["الكتاب"],[]]},selected:[0,1,0]}),ToggleSwitch:()=>({trace:{checked:[true,false]},checked:["false","true","false"]})};
for (const [reason, mutate] of [
  ["the placeholder as name", f => { f.accessible.name = "اكتب الحساب"; }],
  ["hidden error semantics", f => { f.accessible.description = ""; }],
  ["label activation missing", f => { f.labelActivated = false; }],
  ["a control that already had focus", f => { f.focusBeforeLabel = true; }],
  ["a wrapper as target", f => { f.accessible.role = "group"; }],
]) test("Field rejects " + reason, () => {
  const facts = { errors: [], ...controlFacts.Field() };
  mutate(facts);
  assert.throws(() => assertControl("Field", facts));
});
for(const [component,make]of Object.entries(controlFacts))test(component+" accepts public control outcomes",()=>assertControl(component,{errors:[],...make()}));
for(const [component,mutate]of [["Tabs",f=>f.callsAtFocus=[1,2]],["Tabs",f=>f.orientation="horizontal"],["Tabs",f=>f.selection[1]=["true","false"]],["Tabs",f=>f.boxes[1].y=0],["PageNavigator",f=>f.atEnd=false],["CodeBlock",f=>f.code=""],["CodeBlock",f=>f.injected=1],["Field",f=>f.labelled=0],["Field",f=>f.trace.values=[]],["Field",f=>f.errorLinked=false],["Field",f=>f.controlId="wrong-id"],["ProfileFlag",f=>f.name=false],["ProfileFlag",f=>f.dataNameVisible=true],["Carousel",f=>f.trace.indices=[]],["Pagination",f=>f.current=["false","true"]],["PageNavigator",f=>f.trace.indices=[1]],["Shuttle",f=>f.selected=[0,0,0]],["ToggleSwitch",f=>f.trace.checked=[]]])test(component+" rejects lost public behavior "+String(mutate),()=>{const f={errors:[],...controlFacts[component]()};mutate(f);assert.throws(()=>assertControl(component,f))});

import {assertMultiple} from "./multiple.mjs";
import {obligations} from "./controls.mjs";
const multipleFacts=()=>({errors:[],initial:{value:["a"],selected:["true","false"]},refused:{value:["a"],selected:["true","false"]},accepted:{value:["a","b"],selected:["true","true"]},deselected:{value:["b"],selected:["false","true"]},requests:[["a","b"],["a","b"],["b"]]});
test("Select multiple retains controlled array ownership",()=>assertMultiple(multipleFacts()));
for(const mutate of [f=>f.requests[0]="b",f=>f.refused.value=["b"],f=>f.refused.selected=["false","true"],f=>f.accepted.value=["a"],f=>f.deselected.value=["a","b"],f=>f.requests[2]=["a","b"],f=>f.cleanupError="failed cleanup"])test("Select rejects invalid multiple outcome "+String(mutate),()=>{const f=multipleFacts();mutate(f);assert.throws(()=>assertMultiple(f))});
test("representative content does not credit unverified public data",()=>{const result=obligations("react","ProfileFlag");assert.deepEqual(result.obligationIds,[]);assert.deepEqual(result.unverifiedObligationIds,["react:ProfileFlag:prop:profile"]);const carousel=obligations("react","Carousel");assert.ok(carousel.obligationIds.includes("react:Carousel:callback:onIndexChange"));assert.ok(carousel.unverifiedObligationIds.includes("react:Carousel:prop:rotationStopLabel"))});
const nesting={outerItems:["LI"],branchParent:"LI",innerParent:"FSDS-NAV-TREE",innerTag:"UL",innerItems:["LI"],itemParent:"LI",linkParent:"FSDS-NAV-TREE-ITEM"};
const literalTree=()=>({errors:[],fixtureKind:"literal-nested",listCount:2,items:[{parent:"list"},{parent:"list"}],directChildren:["LI"],axe:{violations:[],incomplete:[]},labelVisible:true,childVisible:true,navigation:["#tree-buttons","#tree-buttons"],literal:{beforeRegistered:{branch:false,item:false},afterUpgraded:{branch:true,item:true},sourceHTML:"<ul><li><fsds-nav-tree><ul><li><fsds-nav-tree-item><a>Buttons</a></fsds-nav-tree-item></li></ul></fsds-nav-tree></li></ul>",before:structuredClone(nesting),after:structuredClone(nesting)}});
test("NavTree literal native hierarchy survives parse and upgrade",()=>assertInteraction("NavTree",literalTree()));
for(const mutate of [f=>f.literal.beforeRegistered.branch=true,f=>f.literal.afterUpgraded.item=false,f=>f.literal.before.innerParent="LI",f=>f.literal.after.itemParent="FSDS-NAV-TREE",f=>f.items.push({parent:"listitem"}),f=>f.listCount=3,f=>f.childVisible=false,f=>f.navigation=[]])test("NavTree rejects invalid literal hierarchy "+String(mutate),()=>{const f=literalTree();mutate(f);assert.throws(()=>assertInteraction("NavTree",f))});

import {createRequire as createFixtureRequire} from "node:module";
test("interaction client sources parse as JavaScript",async()=>{const require=createFixtureRequire(import.meta.url);const {transform}=createFixtureRequire(require.resolve("vite"))("esbuild");for(const framework of ["react","vue","svelte","angular","lit"])await transform(interactionSource(framework),{loader:"js",format:"esm"})});

import { assertExampleRun, installedInputs, observationDigest, exampleModules, exampleRunIdentity, expectedExamples, observeExample, verifyExampleCoverage, verifyExamples } from "./receipts.mjs";
import { listComponentContracts } from "../../../packages/ds-codegen/src/contracts-fs.ts";
import { fileURLToPath as contractsPath } from "node:url";

for (const framework of ["react", "vue", "svelte", "angular", "lit"]) {
  test(framework + " registers a public example for every discovered web component", () => {
    const root = contractsPath(new URL("../../../packages/ds-contracts/", import.meta.url));
    const contracts = listComponentContracts(root).map(item => item.name);
    assert.ok(contracts.length > 0);
    assert.deepEqual(expectedExamples(framework).map(item => item.component).sort(), contracts.sort());
  });

  test(framework + " requires each registered scenario exactly once", () => {
    const cells = expectedExamples(framework);
    verifyExampleCoverage(framework, cells.toReversed());
    assert.throws(() => verifyExampleCoverage(framework, []), /missing examples/);
    for (const [index, cell] of cells.entries()) {
      assert.throws(() => verifyExampleCoverage(framework, cells.toSpliced(index, 1)), /missing required/);
      const duplicate = cells[(index + 1) % cells.length];
      assert.throws(() => verifyExampleCoverage(framework, cells.with(index, duplicate)), /duplicate/);
      for (const substitute of [
        {id: "other"}, {component: "Extra"}, {obligationIds: ["wrong:" + cell.component]},
        {unverifiedObligationIds: ["unrelated"]},
      ]) assert.throws(() => verifyExampleCoverage(framework, cells.with(index, {...cell, ...substitute})));
    }
  });

  test(framework + " rechecks observations even when every status says pass", () => {
    const cells = expectedExamples(framework).map(c => ({...c, passed: true, facts: {}}));
    const report = {schemaVersion: 2, framework, errors: [], cells, passed: true};
    assert.throws(() => verifyExamples(framework, report), /Progress: runtime errors/);
    cells[0] = observeExample(framework, "Progress", progress());
    assert.equal(cells[0].passed, true);
    cells[0].facts.items[0].text = "";
    assert.throws(() => verifyExamples(framework, report), /visible formatter output/);
    for (const passed of [false, "true", 1, undefined]) {
      cells[0].passed = passed;
      assert.throws(() => verifyExamples(framework, report), /public example failed/);
    }
    assert.throws(() => verifyExamples(framework, {...report, framework: "other"}), /wrong example framework/);
    assert.throws(() => verifyExamples(framework, {...report, error: "timeout"}), /failed example run/);
    for (const passed of [undefined, false, "true"]) {
      assert.throws(() => verifyExamples(framework, {...report, passed}), /missing example run success/);
    }
    assert.throws(() => verifyExamples(framework, {...report, errors: ["late exception"]}), /page errors/);
  });
}

test("installed examples cannot mix consumers, runs, package bytes or runner revisions", () => {
  const runnerModules = exampleModules();
  const input = "node_modules/@fsds/react/dist/index.js";
  const report = {
    framework: "react", consumer: "/installed", browser: {engine: "chromium", version: "145.0.0"},
    runId: "b8887b46-c7da-4f0a-9ab6-a2e98456b8cf", node: "22.19.0", package: "1.0.0",
    integrity: "sha512-" + "A".repeat(86) + "==", runnerModules, runnerSha256: runnerModules["verify.mjs"],
    inputs: [input], implementation: ["/installed/" + input],
    styles: [
      {specifier: "@fsds/tokens/tokens.css", file: "node_modules/@fsds/tokens/generated/tokens.css", sha256: "a".repeat(64)},
      {specifier: "@fsds/react/styles.css", file: "node_modules/@fsds/react/dist/index.css", sha256: "b".repeat(64)},
    ],
  };
  const capture = component => {
    const cell = {component, facts: {text: component}, runIdentity: exampleRunIdentity(report)};
    return {...cell, observationSha256: observationDigest(cell.runIdentity, cell)};
  };
  const cell = capture("Progress");
  const run = {...report, cells: [cell, capture("Image")]};
  assertExampleRun(JSON.parse(JSON.stringify(run)));
  const [tokens, framework] = report.styles;
  for (const styles of [
    undefined, [tokens], [framework, tokens], [tokens, framework, framework],
    [{...tokens, file: "/workspace/packages/ds-tokens/generated/tokens.css"}, framework],
    [tokens, {...framework, file: "node_modules/@fsds/react/dist/../../vue/dist/vue.css"}],
    [tokens, {...framework, sha256: "c".repeat(64)}],
  ]) assert.throws(() => assertExampleRun({...run, styles}), /stylesheet|different installation or run/);
  assert.throws(() => installedInputs(report, () => "/workspace/linked.js"), /linked example input/);
  assert.throws(() => assertExampleRun({...run, inputs: [input, "node_modules/react/index.js"]}),
    /different installation or run/);
  for (const file of [
    "/workspace/packages/ds-react/src/index.ts",
    "/another/node_modules/@fsds/react/dist/index.js",
    "node_modules/other/node_modules/@fsds/react/dist/index.js",
    "node_modules/@fsds/react/src/extra.js",
    "<stdin>/packages/ds-react/src/extra.js",
  ]) {
    assert.throws(() => assertExampleRun({...run, inputs: [input, file]}),
      /unexpected example input|escaped installed dist/, file);
  }
  assert.throws(() => assertExampleRun({...run, cells: [
    {...cell, facts: {text: "substituted"}}, run.cells[1],
  ]}), /observation differs/);
  for (const change of [
    {runId: "f8887b46-c7da-4f0a-9ab6-a2e98456b8cf"},
    {integrity: "sha512-" + "B".repeat(86) + "=="},
    {consumer: "/another", implementation: ["/another/" + input]},
  ]) {
    const foreign = {...cell, runIdentity: exampleRunIdentity({...report, ...change})};
    assert.throws(() => assertExampleRun({...run, cells: [foreign, run.cells[1]]}), /different installation or run/);
  }
  for (const change of [
    {runId: undefined}, {runnerModules: {}}, {runnerSha256: "old"},
    {runnerModules: {...runnerModules, "controls.mjs": "old"}}, {implementation: []},
    {browser: {engine: "chromium"}}, {integrity: undefined}, {inputs: []},
    {inputs: ["node_modules/@fsds/react/dist/../src/index.js"]}, {cells: [cell, {component: "Image"}]},
  ]) assert.throws(() => assertExampleRun({...run, ...change}));
});

test("Lit requires evidence of the literal nested composition", () => {
  const facts = literalTree();
  assert.equal(observeExample("lit", "NavTree", facts).passed, true);
  assert.equal(observeExample("react", "NavTree", facts).passed, false);
  const flat = {...facts, fixtureKind: "native-flat", items: [{parent:"list"}]};
  assert.equal(observeExample("react", "NavTree", flat).passed, true);
  assert.equal(observeExample("lit", "NavTree", flat).passed, false);
});

import { samples, expectedOutcome } from "./public-inputs.mjs";
for (const {component} of samples) {
  test(component + " rejects dropped observations", () => {
    const outcome = expectedOutcome(component);
    assert.ok(Object.keys(outcome).length > 0);
    assert.equal(observeExample("react", component, {errors: [], outcome}).passed, true);
    for (const other of samples) {
      if (other.component === component) continue;
      const swapped = {errors: [], outcome: expectedOutcome(other.component)};
      assert.equal(observeExample("react", component, swapped).passed, false, other.component);
    }
    for (const key of Object.keys(outcome)) {
      const partial = {...outcome};
      delete partial[key];
      assert.equal(observeExample("react", component, {errors: [], outcome: partial}).passed, false, key);
    }
    assert.equal(observeExample("react", component, {errors: ["runtime"], outcome}).passed, false);
  });
}
test("overlay receipts cannot trade dismissal results", () => {
  const names = ["Dialog", "Sheet", "Toast"];
  const bodies = ["محتوى التأكيد", "محتوى الجانب", "حفظ التغييرات"];
  for (const [index, component] of names.entries()) {
    for (const [other, body] of bodies.entries()) {
      const facts = {errors: [], body, content: true, visible: [true, false], trace: {changes: [false]}};
      assert.equal(observeExample("vue", component, facts).passed, index === other, component + " vs " + names[other]);
    }
  }
});
test("Dialog requires visible content, a dismissed surface and a closed callback", () => {
  const facts = {errors: [], body: "محتوى التأكيد", content: true, visible: [true, false], trace: {changes: [false]}};
  assert.equal(observeExample("lit", "Dialog", facts).passed, true);
  for (const change of [{visible: [true, true]}, {content: false}, {trace: {changes: []}}]) {
    assert.equal(observeExample("lit", "Dialog", {...facts, ...change}).passed, false);
  }
});

test("overlay setup props cannot earn credit for effects the scenario does not assert", () => {
  const toast = expectedExamples("react").find(c => c.component === "Toast");
  assert.deepEqual(toast.unverifiedObligationIds, ["react:Toast:prop:title", "react:Toast:prop:duration"]);
  assert.ok(!toast.obligationIds.includes("react:Toast:prop:duration"));
});
