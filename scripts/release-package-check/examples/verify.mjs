import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { scenarios, entries, assertExample } from "./scenarios.mjs";

export function source(framework) {
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];
 assert.notEqual(suffix,undefined,"supported framework");
 const imports=scenarios.map(x=>x.component+suffix+" as "+x.component).join(",");
 const shared='import {'+imports+'} from "@fsds/'+framework+'";const components={Progress,Image,Divider,Spinner};window.__formatCalls=[];window.__exampleStarted=performance.now();const entries='+JSON.stringify(entries)+';for(const e of entries)if(e.component==="Progress")e.props.formatValue=(value,max)=>{window.__formatCalls.push([value,max]);return "قيمة "+value};const host=document.querySelector("main");';
 return shared+{
 react:'import React from "react";import {createRoot} from "react-dom/client";createRoot(host).render(entries.map(e=>React.createElement("section",{key:e.id,id:e.id},React.createElement(components[e.component],e.props))));',
 vue:'import {createApp,h} from "vue";createApp({render:()=>entries.map(e=>h("section",{id:e.id},[h(components[e.component],e.props)]))}).mount(host);',
 svelte:'import {mount} from "svelte";for(const e of entries){const section=document.createElement("section");section.id=e.id;host.append(section);mount(components[e.component],{target:section,props:e.props})}',
 angular:'import {createApplication} from "@angular/platform-browser";import {createComponent,provideZonelessChangeDetection} from "@angular/core";(async()=>{const app=await createApplication({providers:[provideZonelessChangeDetection()]});for(const e of entries){const section=document.createElement("section");section.id=e.id;host.append(section);const ref=createComponent(components[e.component],{environmentInjector:app.injector});for(const [k,v]of Object.entries(e.props))ref.setInput(k,v);section.append(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges()}})();',
 lit:'for(const e of entries){const tag="fsds-"+e.component.toLowerCase();if(!customElements.get(tag))customElements.define(tag,components[e.component]);const section=document.createElement("section");section.id=e.id;host.append(section);const el=new components[e.component]();Object.assign(el,e.props);section.append(el)}',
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
 const bundle=await build({absWorkingDir:resolve(consumer),tsconfigRaw:{compilerOptions:{}},stdin:{contents:source(framework),resolveDir:consumer},bundle:true,write:false,metafile:true,plugins,conditions:["browser","svelte"],define:{"process.env.NODE_ENV":'"production"'}});
 const root=realpathSync(consumer),packageRoot=join(root,"node_modules/@fsds",framework),dist=join(packageRoot,"dist");assert.equal(realpathSync(packageRoot),packageRoot,"installed package cannot be workspace link");
 report.inputs=Object.keys(bundle.metafile.inputs);report.implementation=[];
 for(const file of report.inputs){if(file.startsWith("<"))continue;const path=realpathSync(resolve(consumer,file));assert.ok(!/[/\\]packages[/\\]ds-[^/\\]+[/\\]src[/\\]/.test(path),"workspace source in installed bundle");if(path.includes("/@fsds/"+framework+"/")){const r=relative(dist,path);assert.ok(r&&!r.startsWith("..")&&!isAbsolute(r),"escaped installed dist");report.implementation.push(path)}}
 assert.ok(report.implementation.length,"installed implementation required");
 report.package=JSON.parse(readFileSync(join(packageRoot,"package.json"),"utf8")).version;
 browser??=owned=await tools("@playwright/test").chromium.launch();report.browser={engine:browser.browserType().name(),version:browser.version()};page=await browser.newPage({locale:"ar-EG"});page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html lang="ar" dir="rtl"><main style="width:240px"></main></html>');
 await page.addStyleTag({path:installed.resolve("@fsds/tokens/tokens.css")});
 if(framework!=="lit")await page.addStyleTag({path:installed.resolve("@fsds/"+framework+"/styles.css")});
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 await page.locator("#spinner").waitFor({state:"attached"});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const spinner=async()=>({elapsed:await page.evaluate(()=>performance.now()-window.__exampleStarted),visible:await page.locator("#spinner .spinner__visual").isVisible()});
 const early=await spinner();
 const progress={errors,items:[],calls:await page.evaluate(()=>window.__formatCalls)};
 for(const e of entries.filter(e=>e.component==="Progress")){
 const root=page.locator("#"+e.id),track=await root.locator(".progress__track").boundingBox(),role=root.getByRole("progressbar");
 progress.items.push({id:e.id,track:track??{width:0,height:0},text:(await root.locator(".progress__value").textContent())?.trim(),role:{name:await role.getAttribute("aria-label"),value:await role.getAttribute("aria-valuenow")}});
 }
 const image=await page.locator("#image img").evaluate(async img=>{await img.decode().catch(()=>{});return{errors:[],source:img.src,complete:img.complete,naturalWidth:img.naturalWidth,alt:img.alt}});
 image.errors=errors;
 const divider={errors};
 for(const id of ["decorative","semantic"])divider[id]=await page.locator("#"+id).locator("hr, .divider").first().evaluate(el=>({hidden:el.getAttribute("aria-hidden")==="true"||["none","presentation"].includes(el.getAttribute("role")),title:el.title,thickness:el.getBoundingClientRect().height,role:el.getAttribute("role")??(el.tagName==="HR"?"separator":null),orientation:el.getAttribute("aria-orientation")??"horizontal"}));
 await page.waitForTimeout(Math.max(0,3100-(await page.evaluate(()=>performance.now()-window.__exampleStarted))));
 const spinnerFacts={errors,early,late:await spinner()};
 for(const [component,facts]of [["Progress",progress],["Image",image],["Divider",divider],["Spinner",spinnerFacts]]){
 const scenario=scenarios.find(s=>s.component===component),cell={component,id:scenario.id,obligationIds:scenario.keys.map(key=>framework+":"+component+":prop:"+encodeURIComponent(key)),facts,passed:false};
 try{assertExample(component,facts);cell.passed=true}catch(error){cell.error=error.stack??String(error)}
 report.cells.push(cell);writeFileSync(join(evidence,component+".json"),JSON.stringify({...cell,framework,node:report.node,runnerSha256:report.runnerSha256,browser:report.browser,package:report.package,implementation:report.implementation},null,2));
 }
 await page.screenshot({path:join(evidence,"examples.png"),fullPage:true});
 assert.ok(report.cells.every(c=>c.passed),"public example failed: "+report.cells.filter(c=>!c.passed).map(c=>c.component).join(","));
 return report;
 }catch(error){report.error=error.stack??String(error);throw error}
 finally{writeFileSync(join(evidence,"examples.json"),JSON.stringify(report,null,2));await page?.close();await owned?.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const[,,consumer,evidence,framework]=process.argv;try{await runExamples({repo:process.cwd(),consumer:resolve(consumer),evidence:resolve(evidence),framework})}catch(e){console.error(e.message);process.exitCode=1}
}
