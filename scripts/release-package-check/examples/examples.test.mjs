import assert from "node:assert/strict";
import test from "node:test";
import { assertExample, fallback } from "./scenarios.mjs";
import { source } from "./verify.mjs";
const progress=()=>({errors:[],calls:[[50,100],[50,100],[50,100],[50,100],[50,100],[50,100]],items:["linear","circular"].flatMap(variant=>["sm","md","lg"].map((size,i)=>({id:variant+"-"+size,text:"قيمة 50",role:{name:"التقدم",value:"50"},track:{width:variant==="circular"?16*(i+1):240,height:variant==="circular"?16*(i+1):2**(i+1)}})))});
const valid={
 Progress:progress,
 Image:()=>({errors:[],source:fallback,complete:true,naturalWidth:12,alt:"صورة تجريبية"}),
 Divider:()=>({errors:[],decorative:{hidden:true,title:"فاصل",thickness:8},semantic:{role:"separator",orientation:"vertical"}}),
 Spinner:()=>({errors:[],early:{elapsed:40,visible:false},late:{elapsed:3100,visible:true},namedStatuses:1}),
};
for(const component of Object.keys(valid))test(component+" accepts expected observable behavior",()=>assertExample(component,valid[component]()));
for(const [component,label,mutate]of[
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
const interactionFacts={
 NavTree:()=>({errors:[],items:[{parent:"list"}],directChildren:["LI"],axe:{violations:[],incomplete:[]},labelVisible:true}),
 Command:()=>({errors:[],trace:{filters:[["Alpha","لا توجد"]],actions:[]},visibleOptions:0}),
 OTP:()=>({errors:[],values:["1","2"],trace:{changes:["1","12"],complete:["12"]}}),
};
for(const component of Object.keys(interactionFacts))test(component+" accepts meaningful interaction facts",()=>assertInteraction(component,interactionFacts[component]()));
for(const [component,label,mutate]of[
 ["NavTree","duplicate accessible listitems",f=>f.items.push({parent:"listitem"})],
 ["NavTree","axe list violation",f=>f.axe.violations=[{id:"list"}]],
 ["NavTree","custom host invalid under native list",f=>f.directChildren=["FSDS-NAV-TREE"]],
 ["NavTree","missing list parent",f=>f.items[0].parent="main"],
 ["Command","ignored caller filter",f=>f.trace.filters=[]],
 ["Command","rejected action executes",f=>f.trace.actions.push("Alpha")],
 ["Command","rejected result remains visible",f=>f.visibleOptions=1],
 ["OTP","completion callback absent",f=>f.trace.complete=[]],
 ["OTP","duplicate completion",f=>f.trace.complete.push("12")],
])test(component+" rejects "+label,()=>{const f=interactionFacts[component]();mutate(f);assert.throws(()=>assertInteraction(component,f))});
for(const framework of ["react","vue","svelte","angular","lit"])test(framework+" mounts exported interaction components",()=>{const code=interactionSource(framework);assert.ok(code.includes('from "@fsds/'+framework+'"'));assert.ok(code.includes("CommandItem"));assert.ok(code.includes("__mountCommand"))});
import {contentCases,assertContent} from "./content.mjs";
function contentFacts(component) {
 const c=contentCases.find(c=>c.component===component);
 return {errors:[],tag:c.tag,text:component==="Avatar"?"ل":c.text??c.props.text,injectedChildren:0,associated:true,cite:c.props.cite,href:c.props.href,target:c.props.target,disabled:true,title:c.props.title,actions:[],icons:["check"],rows:3,busy:"true",role:component==="Avatar"?"img":component==="Card"?"group":component==="Skeleton"?"status":null,name:component==="Avatar"?"ليلى":component==="Skeleton"?"جار التحميل":null,summary:"خيارات",states:[true,false,true],expanded:["false","true","false"],lines:1,labels:component==="ShowMore"?["المزيد","أقل","المزيد"]:["توسيع","طي","توسيع"]};
}
for(const c of contentCases)test(c.component+" accepts declared public content",()=>assertContent(c.component,contentFacts(c.component)));
for(const [component,label,mutate]of[
 ["ShowMore","expanded state ignored",f=>f.expanded=["false","false","false"]],
 ["Truncate","line limit ignored",f=>f.lines=3],
 ["Avatar","initials ignored",f=>f.text=""],
 ["Skeleton","text line count ignored",f=>f.rows=1],
 ["Status","intent icon ignored",f=>f.icons=["info"]],
 ["Badge","status icon absent",f=>f.icons=[]],
 ["Card","grouping role absent",f=>f.role=null],
 ["Details","disclosure does not toggle",f=>f.states=[true,true,true]],
 ["Text","wrong semantic element",f=>f.tag="SPAN"],
 ["CodeSnippet","source parsed as markup",f=>f.injectedChildren=1],
 ["Label","association absent",f=>f.associated=false],
 ["Blockquote","citation ignored",f=>f.cite=null],
 ["Links","destination ignored",f=>f.href=null],
 ["Button","disabled activation runs",f=>f.actions.push("run")],
])test(component+" rejects "+label,()=>{const f=contentFacts(component);mutate(f);assert.throws(()=>assertContent(component,f))});

import {assertDisclosure} from "./disclosures.mjs";
const disclosureFacts={List:()=>({errors:[],lists:1,items:1,text:"عنصر القائمة",axe:{violations:[],incomplete:[]}}),Accordion:()=>({errors:[],visible:[false,true,false],expanded:["false","true","false"]}),Popover:()=>({errors:[],visible:[false,true,false],focusRestored:true}),Tooltip:()=>({errors:[],visible:[false,true,false],description:"tooltip-id"})};
for(const [component,make]of Object.entries(disclosureFacts))test(component+" accepts nested disclosure facts",()=>assertDisclosure(component,make()));
for(const [component,mutate]of [["List",f=>f.items=0],["List",f=>f.axe.incomplete=[{id:"list"}]],["Accordion",f=>f.expanded=["false","false","false"]],["Popover",f=>f.focusRestored=false],["Tooltip",f=>f.description=null]])test(component+" rejects incorrect disclosure outcomes "+String(mutate),()=>{const f=disclosureFacts[component]();mutate(f);assert.throws(()=>assertDisclosure(component,f))});

import {assertOverlay,source as overlaySource} from "./overlays.mjs";
const overlayFacts={Sheet:()=>({errors:[],visible:[true,false],content:true,trace:{changes:[false]}}),Toast:()=>({errors:[],visible:[true,false],content:true,trace:{changes:[false]}}),Walkthrough:()=>({errors:[],visible:true,trace:{steps:[1],next:["next"],previous:["previous"],skip:["skip"]}})};
for(const [component,make]of Object.entries(overlayFacts))test(component+" accepts pointer and public callback outcomes",()=>assertOverlay(component,make()));
for(const [component,mutate]of [["Sheet",f=>f.visible=[true,true]],["Sheet",f=>f.trace.changes=[]],["Toast",f=>f.content=false],["Toast",f=>f.visible=[true,true]],["Walkthrough",f=>f.trace.steps=[]],["Walkthrough",f=>f.trace.next=[]],["Walkthrough",f=>f.trace.skip=[]]])test(component+" rejects failed overlay outcome "+String(mutate),()=>{const f=overlayFacts[component]();mutate(f);assert.throws(()=>assertOverlay(component,f))});
for(const framework of ["react","vue","svelte","angular","lit"])test(framework+" isolates overlay lifetime",()=>{const s=overlaySource(framework);assert.ok(s.includes("__unmountOverlay"));assert.ok(s.includes('from "@fsds/'+framework+'"'))});

import {assertControl,code as controlCode} from "./controls.mjs";
const controlFacts={CodeBlock:()=>({code:controlCode,injected:0,lines:["1","2"]}),Field:()=>({labelled:1,required:true,controlId:"account-identity",errorLinked:true,name:"account",initial:"قبل",errorVisible:true,trace:{values:["بعد"]}}),ProfileFlag:()=>({name:true,bio:true,dataNameVisible:false}),Carousel:()=>({trace:{indices:[1,0]}}),Pagination:()=>({trace:{indices:[2,0]},current:["true","true"]}),PageNavigator:()=>({trace:{indices:[1,2]}}),Shuttle:()=>({trace:{values:[["الكتاب"],[]]},selected:[0,1,0]}),ToggleSwitch:()=>({trace:{checked:[true,false]},checked:["false","true","false"]})};
for(const [component,make]of Object.entries(controlFacts))test(component+" accepts public control outcomes",()=>assertControl(component,{errors:[],...make()}));
for(const [component,mutate]of [["CodeBlock",f=>f.code=""],["CodeBlock",f=>f.injected=1],["Field",f=>f.labelled=0],["Field",f=>f.trace.values=[]],["Field",f=>f.errorLinked=false],["Field",f=>f.controlId="wrong-id"],["ProfileFlag",f=>f.name=false],["ProfileFlag",f=>f.dataNameVisible=true],["Carousel",f=>f.trace.indices=[]],["Pagination",f=>f.current=["false","true"]],["PageNavigator",f=>f.trace.indices=[1]],["Shuttle",f=>f.selected=[0,0,0]],["ToggleSwitch",f=>f.trace.checked=[]]])test(component+" rejects lost public behavior "+String(mutate),()=>{const f={errors:[],...controlFacts[component]()};mutate(f);assert.throws(()=>assertControl(component,f))});
