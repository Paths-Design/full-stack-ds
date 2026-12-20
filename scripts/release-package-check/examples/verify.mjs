import {prepare as prepareLiteralTree} from "./literal-tree.mjs";
import {source as multipleSource,measure as measureMultiple,assertMultiple} from "./multiple.mjs";
import {source as controlSource,measure as measureControls,assertControl,recipes as controlRecipes,obligations as controlObligations} from "./controls.mjs";
import {source as overlaySource,measure as measureOverlays,assertOverlay,recipes as overlayRecipes} from "./overlays.mjs";
import assert from "node:assert/strict";
import {source as disclosureSource,measure as measureDisclosures,assertDisclosure,recipes as disclosureRecipes} from "./disclosures.mjs";
import {contentCases,assertContent,measureContent} from "./content.mjs";
import {interactionSource,measureInteractions,assertInteraction} from "./interactions.mjs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { scenarios, entries, assertExample, fallback } from "./scenarios.mjs";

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
 const tools=createRequire(join(repo,"package.json")),installed=createRequire(join(consumer,"package.json"));
 const {build}=createRequire(tools.resolve("vite"))("esbuild"),plugins=[];
 if(framework==="svelte"){const compiler=installed("svelte/compiler");plugins.push({name:"svelte-examples",setup(b){
  b.onLoad({filter:/\.svelte$/},({path})=>({contents:compiler.compile(readFileSync(path,"utf8"),{filename:path,generate:"client"}).js.code,loader:"js"}));
  b.onLoad({filter:/\.svelte\.js$/},({path})=>({contents:compiler.compileModule(readFileSync(path,"utf8"),{filename:path,generate:"client"}).js.code,loader:"js"}));
 }});}
 if(framework==="angular"){const ar=createRequire(join(repo,"packages/ds-angular/package.json")),babel=createRequire(ar.resolve("@angular/compiler-cli/package.json"))("@babel/core"),{default:linker}=await import(pathToFileURL(ar.resolve("@angular/compiler-cli/linker/babel")).href);
 plugins.push({name:"angular-examples",setup(b){b.onLoad({filter:/\.[cm]?js$/},({path})=>{const code=readFileSync(path,"utf8");if(code.includes("ngDeclare"))return{contents:babel.transformSync(code,{filename:path,configFile:false,babelrc:false,plugins:[linker]}).code,loader:"js"}})}});}
 mkdirSync(evidence,{recursive:true});
 let owned,page;const errors=[],report={schemaVersion:1,framework,consumer,node:process.versions.node,runnerSha256:createHash("sha256").update(readFileSync(new URL(import.meta.url))).digest("hex"),errors,cells:[]};
 try{
 const bundle=await build({absWorkingDir:resolve(consumer),tsconfigRaw:{compilerOptions:{}},stdin:{contents:source(framework)+interactionSource(framework)+await disclosureSource(framework,{repo,consumer})+overlaySource(framework)+await controlSource(framework,{repo,consumer})+multipleSource(framework),resolveDir:consumer},bundle:true,write:false,metafile:true,plugins,conditions:["browser","svelte"],define:{"process.env.NODE_ENV":'"production"'}});
 const root=realpathSync(consumer),packageRoot=join(root,"node_modules/@fsds",framework),dist=join(packageRoot,"dist");assert.equal(realpathSync(packageRoot),packageRoot,"installed package cannot be workspace link");
 report.runnerModules=Object.fromEntries(["verify.mjs","scenarios.mjs","content.mjs","interactions.mjs","disclosures.mjs","overlays.mjs","controls.mjs","multiple.mjs","literal-tree.mjs","atomic-input.mjs"].map(file=>[file,createHash("sha256").update(readFileSync(new URL(file,import.meta.url))).digest("hex")]));
 report.inputs=Object.keys(bundle.metafile.inputs);report.implementation=[];
 for(const file of report.inputs){if(file.startsWith("<"))continue;const path=realpathSync(resolve(consumer,file));assert.ok(!/[/\\]packages[/\\]ds-[^/\\]+[/\\]src[/\\]/.test(path),"workspace source in installed bundle");if(path.includes("/@fsds/"+framework+"/")){const r=relative(dist,path);assert.ok(r&&!r.startsWith("..")&&!isAbsolute(r),"escaped installed dist");report.implementation.push(path)}}
 assert.ok(report.implementation.length,"installed implementation required");
 report.package=JSON.parse(readFileSync(join(packageRoot,"package.json"),"utf8")).version;
 browser??=owned=await tools("@playwright/test").chromium.launch();report.browser={engine:browser.browserType().name(),version:browser.version()};page=await browser.newPage({locale:"ar-EG"});page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
 const capture=async(component,phase)=>{writeFileSync(join(evidence,component+"-"+phase+"-DOM.html"),await page.content());const cdp=await page.context().newCDPSession(page);writeFileSync(join(evidence,component+"-"+phase+"-AX.json"),JSON.stringify(await cdp.send("Accessibility.getFullAXTree"),null,2));await cdp.detach();await page.screenshot({path:join(evidence,component+"-"+phase+".png"),fullPage:true})};
 await page.setContent('<html lang="ar" dir="rtl"><main style="width:240px"></main><input id="label-target"><div id="example-destination"></div></html>');
 await page.addStyleTag({path:installed.resolve("@fsds/tokens/tokens.css")});
 if(framework!=="lit")await page.addStyleTag({path:installed.resolve("@fsds/"+framework+"/styles.css")});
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
 for(const [component,facts]of [["Progress",progress],["Image",image],["Divider",divider],["Spinner",spinnerFacts]]){
 const scenario=scenarios.find(s=>s.component===component),cell={component,id:scenario.id,obligationIds:scenario.keys.map(key=>framework+":"+component+":prop:"+encodeURIComponent(key)),facts,passed:false};
 try{assertExample(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,runnerSha256:report.runnerSha256,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 const contentFacts=await measureContent(page,errors,capture);
 for(const [component,facts]of Object.entries(contentFacts)){
 const definition=contentCases.find(c=>c.component===component),cell={component,id:definition.id,facts,passed:false,obligationIds:definition.keys.map(k=>framework+":"+component+":prop:"+k)};
 try{assertContent(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 const axePath=createRequire(tools.resolve("vitest-axe")).resolve("axe-core");
 await page.addScriptTag({content:readFileSync(axePath,"utf8")});
 const disclosureFacts=await measureDisclosures(page,errors);
 for(const [component,facts]of Object.entries(disclosureFacts)){
 const cell={component,id:disclosureRecipes.find(r=>r.component===component).id,obligationIds:Object.keys(disclosureRecipes.find(r=>r.component===component).tree.props??{}).map(key=>framework+":"+component+":prop:"+encodeURIComponent(key)),facts,passed:false};
 try{assertDisclosure(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 const overlayFacts=await measureOverlays(page,errors,capture);
 for(const [component,facts]of Object.entries(overlayFacts)){
 const cell={component,id:overlayRecipes.find(r=>r.component===component).id,obligationIds:[...Object.keys(overlayRecipes.find(r=>r.component===component).props).map(key=>framework+":"+component+":prop:"+encodeURIComponent(key)),...(component==="Walkthrough"?["onStepChange","onNext","onPrevious","onSkip"]:["onOpenChange"]).map(key=>framework+":"+component+":callback:"+key)],facts,passed:false};
 try{assertOverlay(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 const multipleFacts=await measureMultiple(page,errors,capture);
 const multipleCell={component:"Select",id:"controlled-multiple-selection",obligationIds:["prop:multiple","prop:value","callback:onChange"].map(key=>framework+":Select:"+key),facts:multipleFacts,passed:false};try{assertMultiple(multipleFacts);multipleCell.passed=true}catch(error){multipleCell.error=error.stack??String(error)}report.cells.push(multipleCell);writeFileSync(join(evidence,"Select.json"),JSON.stringify({...multipleCell,framework,node:report.node,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 const controlFacts=await measureControls(page,errors,capture);
 for(const [component,facts]of Object.entries(controlFacts)){
 const definition=controlRecipes.find(r=>r.component===component),cell={component,id:definition.id,...controlObligations(framework,component),facts,passed:false};
 try{assertControl(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 const interactionFacts=await measureInteractions(page,errors,capture);
 for(const [component,facts]of Object.entries(interactionFacts)){
 const obligations={NavTree:["prop:label"],Command:["prop:shouldFilter","prop:filter"],OTP:["prop:length","callback:onChange","callback:onComplete"]};
 const cell={component,obligationIds:obligations[component].map(key=>framework+":"+component+":"+key),id:component==="NavTree"?"valid-list-composition":component==="Command"?"filtered-activation":"completion",facts,passed:false};
 try{assertInteraction(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,runnerSha256:report.runnerSha256,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 writeFileSync(join(evidence,"DOM.html"),await page.content());
 const cdp=await page.context().newCDPSession(page);writeFileSync(join(evidence,"AX.json"),JSON.stringify(await cdp.send("Accessibility.getFullAXTree"),null,2));await cdp.detach();
 await page.screenshot({path:join(evidence,"examples.png"),fullPage:true});
 assert.deepEqual(errors,[],"all example phases complete without page errors");
 assert.ok(report.cells.every(c=>c.passed),"public example failed: "+report.cells.filter(c=>!c.passed).map(c=>c.component).join(","));
 return report;
 }catch(error){report.error=error.stack??String(error);throw error}
 finally{writeFileSync(join(evidence,"examples.json"),JSON.stringify(report,null,2));await page?.close();await owned?.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const[,,consumer,evidence,framework]=process.argv;try{await runExamples({repo:process.cwd(),consumer:resolve(consumer),evidence:resolve(evidence),framework})}catch(e){console.error(e.message);process.exitCode=1}
}
