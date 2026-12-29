import assert from "node:assert/strict";
export const recipes=[
 {component:"Dialog",id:"dialog-dismissal",props:{defaultOpen:true,ariaLabel:"تأكيد الإرسال",closeLabel:"إغلاق التأكيد",modal:true},text:"محتوى التأكيد"},
 {component:"Sheet",id:"sheet-dismissal",props:{defaultOpen:true,ariaLabel:"تفاصيل الجانب",closeLabel:"إغلاق الجانب",modal:true},text:"محتوى الجانب"},
 {component:"Toast",id:"toast-dismissal",props:{title:"اكتمل الحفظ",regionLabel:"الإشعارات",dismissLabel:"إخفاء الإشعار",open:true,duration:null},text:"حفظ التغييرات"},
 {component:"Walkthrough",id:"walkthrough-steps",props:{steps:[{anchor:"#walkthrough-anchor",title:"الخطوة الأولى"},{anchor:"#walkthrough-anchor",title:"الخطوة الثانية"}],defaultIndex:0,label:"جولة الواجهة",nextLabel:"التالي",skipText:"تخطي",skipLabel:"تخطي الجولة",previousText:"السابق",previousStepLabel:"الخطوة السابقة",progressLabel:"1 / 2"}},
];
export function source(framework){
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];assert.notEqual(suffix,undefined);
 const imports='import {'+recipes.map(r=>r.component+suffix+' as Overlay'+r.component).join(',')+'} from "@fsds/'+framework+'";';
 const shared=imports+'const overlayRecipes='+JSON.stringify(recipes)+';const overlayComponents={Dialog:OverlayDialog,Sheet:OverlaySheet,Toast:OverlayToast,Walkthrough:OverlayWalkthrough};window.__unmountOverlay=()=>{};const overlaySetup=name=>{window.__unmountOverlay();const recipe=overlayRecipes.find(r=>r.component===name);const box=document.createElement("section");box.id=recipe.id;document.body.append(box);const anchor=document.createElement("button");anchor.id="walkthrough-anchor";anchor.textContent="هدف الجولة";anchor.style.cssText="position:fixed;left:100px;top:100px";document.body.append(anchor);window.__overlayTrace={changes:[],steps:[],next:[],previous:[],skip:[]};const trace=window.__overlayTrace;window.__updateOverlayOpen=()=>{};const props={...recipe.props,...(name==="Walkthrough"?{onStepChange:v=>trace.steps.push(v),onNext:()=>trace.next.push("next"),onPrevious:()=>trace.previous.push("previous"),onSkip:()=>trace.skip.push("skip")}:{onOpenChange:v=>{trace.changes.push(v);if(name==="Toast")window.__updateOverlayOpen(v)}})};return {recipe,box,anchor,props}};';
 const adapters={
 react:'import {createRoot as overlayRoot} from "react-dom/client";import {createElement as overlayElement} from "react";window.__mountOverlay=name=>{const {recipe,box,anchor,props}=overlaySetup(name);const root=overlayRoot(box);const render=()=>root.render(overlayElement(overlayComponents[name],props,recipe.text));window.__updateOverlayOpen=v=>{props.open=v;render()};render();window.__unmountOverlay=()=>{root.unmount();box.remove();anchor.remove()}};',
 vue:'import {createApp as overlayApp,h as overlayH,reactive as overlayReactive} from "vue";window.__mountOverlay=name=>{const {recipe,box,anchor,props}=overlaySetup(name);const state=overlayReactive(props);window.__updateOverlayOpen=v=>{state.open=v};const app=overlayApp({render:()=>overlayH(overlayComponents[name],state,{default:()=>recipe.text})});app.mount(box);window.__unmountOverlay=()=>{app.unmount();box.remove();anchor.remove()}};',
 svelte:'import {SvelteMap as OverlaySvelteMap} from "svelte/reactivity";import {mount as overlayMount,unmount as overlayUnmount,createRawSnippet as overlaySnippet} from "svelte";window.__mountOverlay=name=>{const {recipe,box,anchor,props}=overlaySetup(name);if(name==="Toast"){const state=new OverlaySvelteMap([["open",true]]);Object.defineProperty(props,"open",{get:()=>state.get("open"),enumerable:true});window.__updateOverlayOpen=v=>state.set("open",v)}if(recipe.text)props.children=overlaySnippet(()=>({render:()=>"<span>"+recipe.text+"</span>"}));const ref=overlayMount(overlayComponents[name],{target:box,props});window.__unmountOverlay=async()=>{await overlayUnmount(ref);box.remove();anchor.remove()}};',
 angular:'import {createApplication as overlayApplication} from "@angular/platform-browser";import {createComponent as overlayComponent,provideZonelessChangeDetection as overlayZoneless} from "@angular/core";(async()=>{const app=await overlayApplication({providers:[overlayZoneless()]});window.__mountOverlay=name=>{const {recipe,box,anchor,props}=overlaySetup(name);const ref=overlayComponent(overlayComponents[name],{environmentInjector:app.injector,projectableNodes:recipe.text?[[document.createTextNode(recipe.text)]]:[]});for(const [k,v]of Object.entries(props))ref.setInput(k,v);window.__updateOverlayOpen=v=>{ref.setInput("open",v);ref.changeDetectorRef.detectChanges()};box.append(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges();window.__unmountOverlay=()=>{app.detachView(ref.hostView);ref.destroy();box.remove();anchor.remove()}}})();',
 lit:'for(const [name,C]of Object.entries(overlayComponents)){const tag="fsds-"+name.toLowerCase();if(!customElements.get(tag))customElements.define(tag,C)}window.__mountOverlay=name=>{const {recipe,box,anchor,props}=overlaySetup(name);const el=Object.assign(new overlayComponents[name](),props);window.__updateOverlayOpen=v=>{el.open=v};if(recipe.text)el.textContent=recipe.text;box.append(el);window.__unmountOverlay=()=>{box.remove();anchor.remove()}};',
 };
 return shared+adapters[framework];
}
export function assertOverlay(component,facts){
 assert.ok(recipes.some(r=>r.component===component),"registered overlay");assert.equal(facts.probeError,undefined,"overlay public scenario completes");assert.deepEqual(facts.errors,[],"overlay runtime errors");
 if(component==="Dialog"||component==="Sheet"||component==="Toast"){assert.deepEqual(facts.visible,[true,false],"pointer dismissal hides real content");assert.deepEqual(facts.trace.changes,[false],"dismissal reports closed state");assert.equal(facts.content,true,"authored overlay content visible");assert.equal(facts.body,recipes.find(r=>r.component===component).text,"visible overlay text matches the current surface")}
 if(component==="Walkthrough"){assert.equal(facts.visible,true,"tour is positioned visibly at supplied anchor");assert.deepEqual(facts.trace.steps,[1],"second step dot changes public index");assert.deepEqual(facts.trace.next,["next"]);assert.deepEqual(facts.trace.previous,["previous"]);assert.deepEqual(facts.trace.skip,["skip"])}
}
async function readProjectedText(locator, text, exact) {
  return locator.evaluate((root, { wanted, exact }) => {
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.textContent.trim();
        if (exact ? value !== wanted : !value.includes(wanted)) return null;
        // Text ranges retain geometry even when a composed ancestor is transparent.
        let element = node.assignedSlot ?? node.parentElement ?? node.getRootNode().host;
        if (!element || getComputedStyle(element).visibility !== "visible") return null;
        while (element) {
          const style = getComputedStyle(element);
          if (Number(style.opacity) === 0 || style.contentVisibility === "hidden") return null;
          element = element.assignedSlot ?? element.parentElement ?? element.getRootNode().host;
        }
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()].some(r => r.width > 0 && r.height > 0) ? value : null;
      }
      if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return null;
      const children = node.tagName === "SLOT" ? node.assignedNodes({flatten: true}) : (node.shadowRoot ?? node).childNodes;
      for (const child of children) {
        const value = visit(child);
        if (value !== null) return value;
      }
      return null;
    }
    return visit(root);
  }, {wanted: text, exact});
}

export async function visibleProjectedText(locator, text, exact = false) {
  return (await readProjectedText(locator, text, exact)) !== null;
}
export async function measure(page,errors,capture){
 const results={};await page.waitForFunction(()=>typeof window.__mountOverlay==="function");
 for(const recipe of recipes){const facts=results[recipe.component]={errors};try{await page.evaluate(name=>window.__mountOverlay(name),recipe.component);const root=page.locator('#'+recipe.id);await root.waitFor({state:"attached"});
 if(recipe.component==="Sheet"||recipe.component==="Dialog"){const dialog=page.getByRole("dialog",{name:recipe.props.ariaLabel,exact:true});await dialog.waitFor({state:"visible"});facts.visible=[await dialog.isVisible()];facts.body=await readProjectedText(dialog,recipe.text,true);facts.content=facts.body!==null;await capture?.(recipe.component,"open");await dialog.getByRole("button",{name:recipe.props.closeLabel,exact:true}).click();await dialog.waitFor({state:"hidden"});facts.visible.push(await dialog.isVisible())}
 if(recipe.component==="Toast"){const region=page.getByRole("region",{name:recipe.props.regionLabel,exact:true}),status=region.getByRole("status");await status.waitFor({state:"visible"});facts.visible=[await status.isVisible()];facts.body=await readProjectedText(status,recipe.text,true);facts.content=facts.body!==null;await capture?.(recipe.component,"open");await region.getByRole("button",{name:recipe.props.dismissLabel,exact:true}).click();await status.waitFor({state:"hidden"});facts.visible.push(await status.isVisible())}
 if(recipe.component==="Walkthrough"){const tour=page.getByRole("status",{name:recipe.props.label,exact:true});await tour.waitFor({state:"visible"});facts.visible=await tour.isVisible();await capture?.(recipe.component,"open");await tour.getByRole("button",{name:"الخطوة الثانية",exact:true}).click();await tour.getByRole("button",{name:recipe.props.nextLabel,exact:true}).click();await tour.getByRole("button",{name:recipe.props.previousStepLabel,exact:true}).click();await tour.getByRole("button",{name:recipe.props.skipLabel,exact:true}).click()}
 await capture?.(recipe.component,"acted");facts.trace=await page.evaluate(()=>structuredClone(window.__overlayTrace));
 }catch(error){facts.probeError=error.stack??String(error)}finally{await page.evaluate(()=>window.__unmountOverlay())}}
 return results;
}
