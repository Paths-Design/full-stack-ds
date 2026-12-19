import assert from "node:assert/strict";
import test from "node:test";
import { assertExample, fallback } from "./scenarios.mjs";
import { source } from "./verify.mjs";
const progress=()=>({errors:[],calls:[[50,100],[50,100],[50,100],[50,100],[50,100],[50,100]],items:["linear","circular"].flatMap(variant=>["sm","md","lg"].map((size,i)=>({id:variant+"-"+size,text:"قيمة 50",role:{name:"التقدم",value:"50"},track:{width:variant==="circular"?16*(i+1):240,height:variant==="circular"?16*(i+1):2**(i+1)}})))});
const valid={
 Progress:progress,
 Image:()=>({errors:[],source:fallback,complete:true,naturalWidth:12,alt:"صورة تجريبية"}),
 Divider:()=>({errors:[],decorative:{hidden:true,title:"فاصل",thickness:8},semantic:{role:"separator",orientation:"vertical"}}),
 Spinner:()=>({errors:[],early:{elapsed:40,visible:false},late:{elapsed:3100,visible:true}}),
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
