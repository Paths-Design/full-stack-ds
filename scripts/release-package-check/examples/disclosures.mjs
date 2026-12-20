import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join} from "node:path";
const text=(name,words,props={})=>({name,props,children:[words]});
export const recipes=[
 {component:"List",id:"list-native-items",tree:{name:"List",props:{as:"ul"},children:[{native:"li",children:["عنصر القائمة"]}]}},
 {component:"Accordion",id:"accordion-disclosure",tree:{name:"Accordion",props:{type:"single",collapsible:true},children:[{name:"AccordionItem",children:[text("AccordionTrigger","فتح السؤال",{value:"one"}),text("AccordionContent","تفاصيل السؤال",{value:"one"})]}]}},
 {component:"Popover",id:"popover-dismissal",tree:{name:"Popover",children:[text("PopoverTrigger","لوحة المعلومات"),text("PopoverContent","تفاصيل اللوحة")]}},
 {component:"Tooltip",id:"tooltip-description",tree:{name:"Tooltip",children:[text("TooltipTrigger","مساعدة"),text("TooltipContent","تفاصيل المساعدة")]}},
];
const kebab=n=>n.replace(/[A-Z]/g,(c,i)=>(i?"-":"")+c.toLowerCase());
const escape=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
function names(){const found=new Set();const walk=n=>{if(typeof n==="string")return;if(n.name)found.add(n.name);(n.children??[]).forEach(walk)};recipes.forEach(r=>walk(r.tree));return [...found]}
function template(node,framework){
 if(typeof node==="string")return escape(node);
 const tag=node.native??(framework==="angular"?"fsds-"+kebab(node.name):"Disclosure"+node.name);
 const props=Object.entries(node.props??{}).map(([key,value])=>framework==="angular"?' ['+key+']="'+escape(JSON.stringify(value))+'"':' '+key+'={'+JSON.stringify(value)+'}').join("");
 return "<"+tag+props+">"+(node.children??[]).map(c=>template(c,framework)).join("")+"</"+tag+">";
}
export async function source(framework,{repo,consumer}){
 const list=names(),suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];
 assert.notEqual(suffix,undefined,"disclosure framework");
 const members=new Set(["PopoverTrigger","PopoverContent","TooltipTrigger","TooltipContent"]);
 const imported=framework==="react"?list.filter(n=>!members.has(n)):list;
 const imports='import {'+imported.map(n=>n+suffix+" as Disclosure"+n).join(",")+'} from "@fsds/'+framework+'";'+(framework==="react"?'const DisclosurePopoverTrigger=DisclosurePopover.Trigger,DisclosurePopoverContent=DisclosurePopover.Content,DisclosureTooltipTrigger=DisclosureTooltip.Trigger,DisclosureTooltipContent=DisclosureTooltip.Content;':'');
 if(framework==="svelte"){
  const require=createRequire(join(consumer,"package.json")),compiler=require("svelte/compiler");
  const shell="<script>"+imports+"</script>"+recipes.map(r=>'<section id="'+r.id+'">'+template(r.tree,"svelte")+"</section>").join("");
  let code=compiler.compile(shell,{filename:"FsdsDisclosureHarness.svelte",generate:"client"}).js.code;
  const match=/export default function ([A-Za-z_$][\w$]*)/.exec(code);
  assert.ok(match,"pinned Svelte compiler emits named component");
  code=code.replace("export default function","function").replace(/(?<![A-Za-z0-9_$])\$(?![A-Za-z0-9_$])/g,"disclosure$");
  return code+'\nimport {mount as mountDisclosureHarness} from "svelte";mountDisclosureHarness('+match[1]+',{target:document.body});';
 }
 if(framework==="angular"){
  const tools=createRequire(join(repo,"packages/ds-angular/package.json"));
  const compilerPath=tools.resolve("@angular/compiler");
  const html=recipes.map(r=>'<section id="'+r.id+'">'+template(r.tree,"angular")+"</section>").join("");
  return 'import '+JSON.stringify(compilerPath)+';'+imports+'import {Component as DisclosureComponent,createComponent as createDisclosureComponent,provideZonelessChangeDetection as disclosureZoneless} from "@angular/core";import {createApplication as createDisclosureApplication} from "@angular/platform-browser";class FsdsDisclosureHarness{};DisclosureComponent({selector:"fsds-disclosure-harness",standalone:true,imports:['+list.map(n=>"Disclosure"+n).join(",")+'],template:'+JSON.stringify(html)+'})(FsdsDisclosureHarness);(async()=>{const app=await createDisclosureApplication({providers:[disclosureZoneless()]});const ref=createDisclosureComponent(FsdsDisclosureHarness,{environmentInjector:app.injector});document.body.append(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges()})();';
 }
 const data='const disclosureRecipes='+JSON.stringify(recipes)+';const disclosureComponents={'+list.map(n=>n+":Disclosure"+n).join(",")+'};';
 if(framework==="react")return imports+'import * as DisclosureReact from "react";import {createRoot as disclosureRoot} from "react-dom/client";'+data+'const disclosureNode=n=>typeof n==="string"?n:DisclosureReact.createElement(n.native??disclosureComponents[n.name],n.props??{},...(n.children??[]).map(disclosureNode));for(const r of disclosureRecipes){const box=document.createElement("section");box.id=r.id;document.body.append(box);disclosureRoot(box).render(disclosureNode(r.tree))}';
 if(framework==="vue")return imports+'import {h as disclosureH,createApp as disclosureApp} from "vue";'+data+'const disclosureNode=n=>{if(typeof n==="string")return n;const children=(n.children??[]).map(disclosureNode);return disclosureH(n.native??disclosureComponents[n.name],n.props??{},n.native?children:{default:()=>children})};for(const r of disclosureRecipes){const box=document.createElement("section");box.id=r.id;document.body.append(box);disclosureApp({render:()=>disclosureNode(r.tree)}).mount(box)}';
 return imports+data+'const disclosureNode=n=>{if(typeof n==="string")return document.createTextNode(n);let el;if(n.native)el=document.createElement(n.native);else{const tag="fsds-"+n.name.replace(/[A-Z]/g,(c,i)=>(i?"-":"")+c.toLowerCase());if(!customElements.get(tag))customElements.define(tag,disclosureComponents[n.name]);el=new disclosureComponents[n.name]()}Object.assign(el,n.props??{});for(const c of n.children??[])el.append(disclosureNode(c));return el};for(const r of disclosureRecipes){const box=document.createElement("section");box.id=r.id;document.body.append(box);box.append(disclosureNode(r.tree))}';
}
export function assertDisclosure(component,facts){
 assert.ok(recipes.some(r=>r.component===component),"registered disclosure");
 assert.equal(facts.probeError,undefined,"disclosure public scenario completed");
 assert.deepEqual(facts.errors,[],"disclosure runtime errors");
 if(component==="List"){assert.equal(facts.lists,1);assert.equal(facts.items,1);assert.equal(facts.text,"عنصر القائمة");assert.deepEqual(facts.axe.violations,[]);assert.deepEqual(facts.axe.incomplete,[])}
 if(component==="Accordion"){assert.deepEqual(facts.visible,[false,true,false]);assert.deepEqual(facts.expanded,["false","true","false"])}
 if(component==="Popover"){assert.deepEqual(facts.visible,[false,true,false]);assert.equal(facts.focusRestored,true,"dismissal restores trigger focus")}
 if(component==="Tooltip"){assert.deepEqual(facts.visible,[false,true,false]);assert.ok(facts.description,"trigger references tooltip")}
}
export async function measure(page,errors){
 const facts={};
 for(const recipe of recipes){const f=facts[recipe.component]={errors};try{
  const root=page.locator("#"+recipe.id);await root.waitFor({state:"attached"});
  if(recipe.component==="List"){
   f.lists=await root.getByRole("list").count();f.items=await root.getByRole("listitem").count();f.text=(await root.innerText()).trim();f.axe=await root.evaluate(async el=>{const r=await window.axe.run(el,{runOnly:{type:"rule",values:["list","listitem"]}});return {violations:r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.html)})),incomplete:r.incomplete.map(v=>({id:v.id}))}});
  }
  if(recipe.component==="Accordion"){
   const trigger=root.getByRole("button",{name:"فتح السؤال",exact:true}),content=root.getByText("تفاصيل السؤال",{exact:true});f.visible=[await content.isVisible()];f.expanded=[await trigger.getAttribute("aria-expanded")];await trigger.click();await content.waitFor({state:"visible"});f.visible.push(await content.isVisible());f.expanded.push(await trigger.getAttribute("aria-expanded"));await trigger.click();await content.waitFor({state:"hidden"});f.visible.push(await content.isVisible());f.expanded.push(await trigger.getAttribute("aria-expanded"));
  }
  if(recipe.component==="Popover"){
   const trigger=root.locator("[data-popover-trigger]").first(),content=page.getByText("تفاصيل اللوحة",{exact:true});f.visible=[await content.isVisible()];await trigger.click();await content.waitFor({state:"visible"});f.visible.push(await content.isVisible());await page.keyboard.press("Escape");await content.waitFor({state:"hidden"});f.visible.push(await content.isVisible());f.focusRestored=await trigger.evaluate(el=>el===el.getRootNode().activeElement||el.contains(document.activeElement));
  }
  if(recipe.component==="Tooltip"){
   const trigger=root.locator("[data-tooltip-trigger]").first(),content=page.getByRole("tooltip");f.visible=[await content.isVisible()];await trigger.hover();await content.waitFor({state:"visible"});f.visible.push(await content.isVisible());f.description=await trigger.getAttribute("aria-describedby");await page.keyboard.press("Escape");await content.waitFor({state:"hidden"});f.visible.push(await content.isVisible());
  }
 }catch(error){f.probeError=error.stack??String(error)}}return facts;
}
