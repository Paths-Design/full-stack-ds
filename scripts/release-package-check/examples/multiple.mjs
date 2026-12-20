import assert from "node:assert/strict";
export const props={options:[{value:"a",label:"خيار ألف"},{value:"b",label:"خيار باء"}],multiple:true,value:["a"],defaultOpen:false,searchable:false,triggerLabel:"اختيار متعدد",searchLabel:"بحث العناصر"};
export function source(framework){
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];assert.notEqual(suffix,undefined,"supported multiple-selection framework");
 const shared='import {Select'+suffix+' as MultipleSelect} from "@fsds/'+framework+'";const multipleCopy=value=>Array.isArray(value)?[...value]:value;const multipleBox=document.createElement("section");multipleBox.id="select-multiple";document.body.append(multipleBox);window.__selectRequests=[];window.__selectAccepted=false;window.__selectAppliedVersion=0;window.__unmountMultiple=()=>{};let multipleApply=()=>{};const multipleChanged=value=>{const next=multipleCopy(value);window.__selectRequests.push(next);if(window.__selectAccepted)multipleApply(next,window.__selectRequests.length)};const multipleProps={...'+JSON.stringify(props)+',onChange:multipleChanged};';
 const adapters={
 react:'import {createElement as multipleH,useState as multipleState,useLayoutEffect as multipleLayout} from "react";import {createRoot as multipleRoot} from "react-dom/client";let multiplePending=0,multipleSet;function FsdsMultipleOwner(){const [value,setValue]=multipleState(["a"]);multipleSet=setValue;window.__getSelectValue=()=>multipleCopy(value);multipleLayout(()=>{window.__selectAppliedVersion=multiplePending},[value]);return multipleH(MultipleSelect,{...multipleProps,value})}multipleApply=(value,version)=>{multiplePending=version;multipleSet(value)};const multipleApp=multipleRoot(multipleBox);multipleApp.render(multipleH(FsdsMultipleOwner));window.__unmountMultiple=()=>{multipleApp.unmount();multipleBox.remove()};',
 vue:'import {h as multipleH,createApp as multipleCreateApp,ref as multipleRef,nextTick as multipleTick} from "vue";const multipleValue=multipleRef(["a"]);window.__getSelectValue=()=>multipleCopy(multipleValue.value);multipleApply=async(value,version)=>{multipleValue.value=value;await multipleTick();window.__selectAppliedVersion=version};const multipleApp=multipleCreateApp({render:()=>multipleH(MultipleSelect,{...multipleProps,value:multipleValue.value})});multipleApp.mount(multipleBox);window.__unmountMultiple=()=>{multipleApp.unmount();multipleBox.remove()};',
 svelte:'import {mount as multipleMount,unmount as multipleUnmount,tick as multipleTick} from "svelte";import {SvelteMap as MultipleMap} from "svelte/reactivity";const multipleValue=new MultipleMap([["value",["a"]]]);Object.defineProperty(multipleProps,"value",{get:()=>multipleValue.get("value"),enumerable:true});window.__getSelectValue=()=>multipleCopy(multipleValue.get("value"));multipleApply=async(value,version)=>{multipleValue.set("value",value);await multipleTick();window.__selectAppliedVersion=version};const multipleApp=multipleMount(MultipleSelect,{target:multipleBox,props:multipleProps});window.__unmountMultiple=async()=>{await multipleUnmount(multipleApp);multipleBox.remove()};',
 angular:'import {createApplication as multipleApplication} from "@angular/platform-browser";import {createComponent as multipleComponent,provideZonelessChangeDetection as multipleZoneless} from "@angular/core";(async()=>{const app=await multipleApplication({providers:[multipleZoneless()]});const ref=multipleComponent(MultipleSelect,{environmentInjector:app.injector});let value=["a"];window.__getSelectValue=()=>multipleCopy(value);multipleApply=(next,version)=>{value=next;ref.setInput("value",value);ref.changeDetectorRef.detectChanges();window.__selectAppliedVersion=version};for(const [key,value]of Object.entries(multipleProps))ref.setInput(key,value);multipleBox.append(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges();window.__unmountMultiple=()=>{app.detachView(ref.hostView);ref.destroy();app.destroy();multipleBox.remove()}})();',
 lit:'if(!customElements.get("fsds-select"))customElements.define("fsds-select",MultipleSelect);const multipleEl=Object.assign(new MultipleSelect(),multipleProps);let multipleValue=["a"];window.__getSelectValue=()=>multipleCopy(multipleValue);multipleApply=async(value,version)=>{multipleValue=value;multipleEl.value=value;await multipleEl.updateComplete;window.__selectAppliedVersion=version};multipleBox.append(multipleEl);window.__unmountMultiple=()=>multipleBox.remove();',
 };
 return shared+adapters[framework];
}
function values(value){assert.ok(Array.isArray(value),"multiple selection carries an array");return [...value].sort()}
export function assertMultiple(facts){
 assert.equal(facts.probeError,undefined,"multiple-selection consumer completes");assert.equal(facts.evidenceError,undefined,"multiple-selection evidence capture completes");assert.equal(facts.cleanupError,undefined,"multiple-selection owner unmount completes");assert.deepEqual(facts.errors,[],"multiple-selection runtime errors");
 for(const [stage,expected,selected]of [["initial",["a"],["true","false"]],["refused",["a"],["true","false"]],["accepted",["a","b"],["true","true"]],["deselected",["b"],["false","true"]]]){
  assert.deepEqual(values(facts[stage].value),expected,stage+": controlled owner value");assert.deepEqual(facts[stage].selected,selected,stage+": rendered option selection");
 }
 assert.deepEqual(facts.requests.map(values),[["a","b"],["a","b"],["b"]],"selection, controlled refusal/retry and deselection payloads");
}
export async function measure(page,errors,capture){
 const facts={errors};const {expect}=await import("@playwright/test");
 try{
  await page.waitForFunction(()=>typeof window.__getSelectValue==="function");
  const trigger=page.locator("#select-multiple .select__trigger").first();
  let ownedOptions;const option=name=>ownedOptions.getByRole("option",{name,exact:true});
  const open=async()=>{if(await trigger.getAttribute("aria-expanded")!=="true")await trigger.click();await expect(trigger).toHaveAttribute("aria-expanded","true",{timeout:10000});const id=await trigger.getAttribute("aria-controls");assert.ok(id,"Select trigger identifies its owned option container");facts.ownerControls=id;ownedOptions=page.locator("[id="+JSON.stringify(id)+"]");await option("خيار ألف").waitFor({state:"visible"})};
  const state=async()=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));return{value:await page.evaluate(()=>window.__getSelectValue()),selected:[await option("خيار ألف").getAttribute("aria-selected"),await option("خيار باء").getAttribute("aria-selected")]}};
  await open();facts.initial=await state();await capture?.("Select","multiple-initial");
  await option("خيار باء").click();await open();facts.refused=await state();await capture?.("Select","multiple-refused");
  await page.evaluate(()=>{window.__selectAccepted=true});await option("خيار باء").click();await page.waitForFunction(()=>window.__selectAppliedVersion>=2);await open();facts.accepted=await state();await capture?.("Select","multiple-accepted");
  await option("خيار ألف").click();await page.waitForFunction(()=>window.__selectAppliedVersion>=3);await open();facts.deselected=await state();await capture?.("Select","multiple-deselected");
 }catch(error){facts.probeError=error.stack??String(error)}finally{
  facts.requests=await page.evaluate(()=>window.__selectRequests?.map(value=>Array.isArray(value)?[...value]:value)??[]);
  if(facts.probeError)try{await capture?.("Select","multiple-interrupted")}catch(error){facts.evidenceError=String(error)}
  try{await page.evaluate(()=>window.__unmountMultiple?.())}catch(error){facts.cleanupError=error.stack??String(error)}
 }
 return facts;
}
