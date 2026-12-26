import {samples,measureSample} from "./public-inputs.mjs";
import {prepare as prepareLiteralTree} from "./literal-tree.mjs";
import {source as multipleSource,measure as measureMultiple} from "./multiple.mjs";
import {source as controlSource,measure as measureControls} from "./controls.mjs";
import {source as overlaySource,measure as measureOverlays} from "./overlays.mjs";
import assert from "node:assert/strict";
import {source as disclosureSource,measure as measureDisclosures} from "./disclosures.mjs";
import {contentCases,measureContent} from "./content.mjs";
import {interactionSource,measureInteractions} from "./interactions.mjs";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { scenarios, entries, fallback } from "./scenarios.mjs";
import { assertStylesheet, stylesheetInputs, installedInputs, observationDigest, exampleModules, exampleRunIdentity, expectedExamples, observeExample, assertExampleObservations } from "./receipts.mjs";

export function readStylesheet(consumer, installed, specifier) {
  const resolved = installed.resolve(specifier);
  const path = realpathSync(resolved);
  assert.equal(path, resolved, "linked example stylesheet: " + specifier);
  const file = relative(consumer, path).split(sep).join("/");
  assertStylesheet(specifier, file);
  const content = readFileSync(path, "utf8");
  assert.ok(content.trim(), "empty example stylesheet: " + specifier);
  const sha256 = createHash("sha256").update(content).digest("hex");
  return {content, input: {specifier, file, sha256}};
}

export function source(framework) {
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];
 assert.notEqual(suffix,undefined,"supported framework");
 const names=[...scenarios,...contentCases].map(x=>x.component);
 const imports=names.map(n=>n+suffix+" as "+n).join(",");
 const shared='import {'+imports+'} from "@fsds/'+framework+'";const components={'+names.join(",")+'};window.__formatCalls=[];const entries='+JSON.stringify([...entries,...contentCases])+';for(const e of entries)if(e.component==="Progress")e.props.formatValue=(value,max)=>{window.__formatCalls.push([value,max]);return "قيمة "+value};window.__contentActions=[];for(const e of entries)if(e.component==="Button")e.props.onClick=()=>window.__contentActions.push("run");const host=document.querySelector("main");';
 return shared+{
 react:'import React from "react";import {createRoot} from "react-dom/client";createRoot(host).render(entries.map(e=>React.createElement("section",{key:e.id,id:e.id},React.createElement(components[e.component],e.props,e.text))));',
 vue:'import {createApp,h} from "vue";createApp({render:()=>entries.map(e=>h("section",{id:e.id},[h(components[e.component],e.props,e.text?{default:()=>e.text}:undefined)]))}).mount(host);',
 svelte:'import {mount,createRawSnippet} from "svelte";for(const e of entries){const section=document.createElement("section");section.id=e.id;host.append(section);mount(components[e.component],{target:section,props:e.text?{...e.props,children:createRawSnippet(()=>({render:()=>"<span>"+e.text+"</span>"}))}:e.props})}',
 angular:'import {createApplication} from "@angular/platform-browser";import {createComponent,provideZonelessChangeDetection} from "@angular/core";(async()=>{const app=await createApplication({providers:[provideZonelessChangeDetection()]});for(const e of entries){const section=document.createElement("section");section.id=e.id;host.append(section);const ref=createComponent(components[e.component],{environmentInjector:app.injector,projectableNodes:e.text?[[document.createTextNode(e.text)]]:[]});for(const [k,v]of Object.entries(e.props))ref.setInput(k,v);section.append(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges()}})();',
 lit:'for(const e of entries){const tag="fsds-"+e.component.replace(/[A-Z]/g,(c,i)=>(i?"-":"")+c.toLowerCase());if(!customElements.get(tag))customElements.define(tag,components[e.component]);const section=document.createElement("section");section.id=e.id;host.append(section);const el=new components[e.component]();Object.assign(el,e.props);if(e.text)el.textContent=e.text;section.append(el)}',
 }[framework];
}
export async function runExamples({repo,consumer,evidence,framework,browser}) {
 expectedExamples(framework);
 const tools=createRequire(join(repo,"package.json")),installed=createRequire(join(consumer,"package.json"));
 const {build}=createRequire(tools.resolve("vite"))("esbuild"),plugins=[];
 if(framework==="svelte"){const compiler=installed("svelte/compiler");plugins.push({name:"svelte-examples",setup(b){
  b.onLoad({filter:/\.svelte$/},({path})=>({contents:compiler.compile(readFileSync(path,"utf8"),{filename:path,generate:"client"}).js.code,loader:"js"}));
  b.onLoad({filter:/\.svelte\.js$/},({path})=>({contents:compiler.compileModule(readFileSync(path,"utf8"),{filename:path,generate:"client"}).js.code,loader:"js"}));
 }});}
 if(framework==="angular"){const ar=createRequire(join(repo,"packages/ds-angular/package.json")),babel=createRequire(ar.resolve("@angular/compiler-cli/package.json"))("@babel/core"),{default:linker}=await import(pathToFileURL(ar.resolve("@angular/compiler-cli/linker/babel")).href);
 plugins.push({name:"angular-examples",setup(b){b.onLoad({filter:/\.[cm]?js$/},({path})=>{const code=readFileSync(path,"utf8");if(code.includes("ngDeclare"))return{contents:babel.transformSync(code,{filename:path,configFile:false,babelrc:false,plugins:[linker]}).code,loader:"js"}})}});}
 mkdirSync(evidence,{recursive:true});
 const runnerModules=exampleModules();
 let owned,page;const errors=[],report={schemaVersion:2,framework,consumer:realpathSync(consumer),node:process.versions.node,
   runId:randomUUID(),runnerModules,runnerSha256:runnerModules["verify.mjs"],errors,cells:[]};
 try{
 const bundle=await build({absWorkingDir:resolve(consumer),tsconfigRaw:{compilerOptions:{}},stdin:{contents:source(framework)+interactionSource(framework)+await disclosureSource(framework,{repo,consumer})+overlaySource(framework)+await controlSource(framework,{repo,consumer},samples)+multipleSource(framework),resolveDir:consumer},bundle:true,write:false,metafile:true,plugins,conditions:["browser","svelte"],define:{"process.env.NODE_ENV":'"production"'}});
 const root=realpathSync(consumer),packageRoot=join(root,"node_modules/@fsds",framework);assert.equal(realpathSync(packageRoot),packageRoot,"installed package cannot be workspace link");
 const lock=JSON.parse(readFileSync(join(root,"package-lock.json"),"utf8"));
 const locked=lock.packages["node_modules/@fsds/"+framework];
 report.integrity=locked.integrity;
 report.inputs=Object.keys(bundle.metafile.inputs);
 report.implementation=installedInputs(report,realpathSync);
 report.package=JSON.parse(readFileSync(join(packageRoot,"package.json"),"utf8")).version;
 assert.equal(report.package,locked.version,"installed package version differs from lock");
 browser??=owned=await tools("@playwright/test").chromium.launch();report.browser={engine:browser.browserType().name(),version:browser.version()};page=await browser.newPage({locale:"ar-EG"});page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
 const sheets=stylesheetInputs(framework).map(specifier=>readStylesheet(root,installed,specifier));
 report.styles=sheets.map(sheet=>sheet.input);
 const runIdentity=exampleRunIdentity(report);
 const capture=async(component,phase)=>{writeFileSync(join(evidence,component+"-"+phase+"-DOM.html"),await page.content());const cdp=await page.context().newCDPSession(page);writeFileSync(join(evidence,component+"-"+phase+"-AX.json"),JSON.stringify(await cdp.send("Accessibility.getFullAXTree"),null,2));await cdp.detach();await page.screenshot({path:join(evidence,component+"-"+phase+".png"),fullPage:true})};
 await page.setContent('<html lang="ar" dir="rtl"><main style="width:240px"></main><input id="label-target"><div id="example-destination"></div></html>');
 for (const {content} of sheets) await page.addStyleTag({content});
 if(framework==="lit"){await prepareLiteralTree(page);await capture("NavTree","before-upgrade")}
 await page.addStyleTag({content:"#semantic {height:100px}"});
 await page.evaluate(()=>{
   const observer=new MutationObserver(()=>{
     if(!document.getElementById("spinner"))return;
     window.__spinnerAttached=performance.now();
     observer.disconnect();
   });
   observer.observe(document.querySelector("main"),{childList:true,subtree:true});
 });
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 await page.locator("#spinner").waitFor({state:"attached"});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const spinner=()=>page.locator("#spinner .spinner__visual").evaluateAll(elements=>({
   elapsed:performance.now()-window.__spinnerAttached,
   visible:elements.some(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})
     &&el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0),
 }));
 const early=await spinner();
 const progress={errors,items:[],calls:await page.evaluate(()=>window.__formatCalls)};
 for(const e of entries.filter(e=>e.component==="Progress")){
 const root=page.locator("#"+e.id),track=await root.locator(".progress__track").boundingBox(),role=root.getByRole("progressbar");
 progress.items.push({id:e.id,track:track??{width:0,height:0},text:(await root.locator(".progress__value").textContent())?.trim(),role:{name:await role.getAttribute("aria-label"),value:await role.getAttribute("aria-valuenow")}});
 }
 const image=await page.locator("#image img").evaluate(async(img,expected)=>{
   // Decode can reject for the primary image before the error handler switches sources.
   const deadline=performance.now()+2000;
   while(img.src!==expected&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,20));
   const source=img.src;
   const decoded=await img.decode().then(()=>true,()=>false);
   return {source:img.src,decoded:decoded&&source===img.src,complete:img.complete,naturalWidth:img.naturalWidth,alt:img.alt};
 },fallback);
 image.errors=errors;
 const divider={errors};
 for(const id of ["decorative","semantic"]){
   const section=page.locator("#"+id);
   divider[id]=await section.locator("hr, .divider").first().evaluate((el,vertical)=>({
     hidden:el.getAttribute("aria-hidden")==="true"||["none","presentation"].includes(el.getAttribute("role")),
     title:el.title,thickness:vertical?el.getBoundingClientRect().width:el.getBoundingClientRect().height,
     role:el.getAttribute("role")??(el.tagName==="HR"?"separator":null),
     orientation:el.getAttribute("aria-orientation")??"horizontal",
   }),id==="semantic");
   const exposed=await section.getByRole("separator").count();
   if(id==="semantic")divider.semantic.separators=exposed;
   else divider.decorativeCount=exposed;
 }
 await page.waitForTimeout(Math.max(0,3100-(await page.evaluate(()=>performance.now()-window.__spinnerAttached))));
 const spinnerFacts={errors,early,late:await spinner(),namedStatuses:await page.locator("#spinner").getByRole("status",{name:"جار التحميل",exact:true}).count()};
 function record(observations) {
   for (const [component, facts] of Object.entries(observations)) {
     const cell = {...observeExample(framework, component, structuredClone(facts)),runIdentity};
     cell.observationSha256 = observationDigest(runIdentity, cell);
     report.cells.push(cell);
     writeFileSync(join(evidence, component + ".json"), JSON.stringify({
       ...cell, framework, node: report.node, runnerSha256: report.runnerSha256,
       browser: report.browser, package: report.package, implementation: report.implementation,
     }, null, 2));
   }
 }
 record({Progress: progress, Image: image, Divider: divider, Spinner: spinnerFacts});
 record(await measureContent(page, errors, capture));
 const axePath=createRequire(tools.resolve("vitest-axe")).resolve("axe-core");
 await page.addScriptTag({content:readFileSync(axePath,"utf8")});
 record(await measureDisclosures(page, errors));
 record(await measureOverlays(page, errors, capture));
 record({Select: await measureMultiple(page, errors, capture)});
 record(await measureControls(page, errors, capture));
 for (const recipe of samples) {
   const facts = { errors };
   try {
     const root = page.locator("#" + recipe.id);
     await root.waitFor({state:"attached"});
     facts.outcome = await measureSample(page, root, recipe);
   } catch (error) {
     facts.probeError = error.stack ?? String(error);
     await capture(recipe.component, "failed");
   }
   record({[recipe.component]: facts});
 }
 record(await measureInteractions(page, errors, capture));
 writeFileSync(join(evidence,"DOM.html"),await page.content());
 const cdp=await page.context().newCDPSession(page);writeFileSync(join(evidence,"AX.json"),JSON.stringify(await cdp.send("Accessibility.getFullAXTree"),null,2));await cdp.detach();
 await page.screenshot({path:join(evidence,"examples.png"),fullPage:true});
 assertExampleObservations(framework, report);
 report.passed = true;
 return report;
 }catch(error){report.passed=false;report.error=error.stack??String(error);throw error}
 finally{writeFileSync(join(evidence,"examples.json"),JSON.stringify(report,null,2));await page?.close();await owned?.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const[,,consumer,evidence,framework]=process.argv;try{await runExamples({repo:process.cwd(),consumer:resolve(consumer),evidence:resolve(evidence),framework})}catch(e){console.error(e.message);process.exitCode=1}
}
