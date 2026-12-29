import assert from "node:assert/strict";

export const scenarios = [
  { component: "Progress", id: "geometry-value", keys: ["variant","size","value","formatValue","showValue"] },
  { component: "Image", id: "fallback", keys: ["src","fallbackSrc","alt"] },
  { component: "Divider", id: "decorative-thickness", keys: ["orientation","decorative","thickness","title"] },
  { component: "Spinner", id: "delayed-visibility", keys: ["showAfterMs","label"] },
];
export const fallback = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="green"/></svg>');
export const entries = [
  ...["linear","circular"].flatMap(variant=>["sm","md","lg"].map(size=>({id:variant+"-"+size,component:"Progress",props:{variant,size,value:50,showValue:true,label:"التقدم"}}))),
  { id:"image",component:"Image",props:{src:"data:image/png;base64,YQ==",fallbackSrc:fallback,alt:"صورة تجريبية",width:12,height:12} },
  { id:"decorative",component:"Divider",props:{decorative:true,thickness:"8px",title:"فاصل"} },
  { id:"semantic",component:"Divider",props:{orientation:"vertical",thickness:"8px",title:"فاصل عمودي"} },
  { id:"spinner",component:"Spinner",props:{showAfterMs:3000,label:"جار التحميل"} },
  { id:"badge-muted",component:"Badge",props:{variant:"status",intent:"danger",showStatusIcon:false},text:"خطأ" },
];
export function assertExample(component, facts) {
  assert.ok(scenarios.some(s=>s.component===component),"registered example");
  assert.deepEqual(facts.errors, [], component+": runtime errors");
  if(component==="Progress") {
    const expected=entries.filter(e=>e.component==="Progress").map(e=>e.id);
    assert.deepEqual(facts.items.map(item=>item.id),expected,"one measurement for each variant and size");
    assert.ok(facts.calls.length>=6,"custom formatter must run");
    for(const args of facts.calls)assert.deepEqual(args,[50,100],"formatter receives current value and maximum");
    for(const item of facts.items) {
      assert.equal(item.text,"قيمة 50","visible formatter output");
      assert.equal(item.role.value,"50","accessible current value");
      assert.equal(item.role.name,"التقدم","accessible name");
      assert.ok(item.track.width>0&&item.track.height>0,"track has layout");
      if(item.id.startsWith("circular")) assert.ok(Math.abs(item.track.width-item.track.height)<=2,"circular geometry is square");
    }
    const sizes=facts.items.filter(x=>x.id.startsWith("linear")).map(x=>x.track.height);
    assert.ok(sizes[0]<sizes[1]&&sizes[1]<sizes[2],"linear size increases measured thickness");
    const diameters=facts.items.filter(x=>x.id.startsWith("circular")).map(x=>x.track.width);
    assert.ok(diameters[0]<diameters[1]&&diameters[1]<diameters[2],"circular size increases diameter");
  }
  if(component==="Image") {
    assert.equal(facts.source,fallback,"failed source switches to supplied fallback");
    assert.equal(facts.complete,true,"fallback loading completes");
    assert.equal(facts.decoded,true,"the selected image decodes successfully");
    assert.ok(facts.naturalWidth>0,"fallback decodes usable image");
    assert.equal(facts.alt,"صورة تجريبية");
  }
  if(component==="Divider") {
    assert.equal(facts.decorative.hidden,true,"decorative separator hidden");
    assert.equal(facts.decorative.title,"فاصل","title reaches real separator");
    assert.ok(Math.abs(facts.decorative.thickness-8)<=1,"requested separator thickness");
    assert.equal(facts.semantic.role,"separator","semantic separator role");
    assert.equal(facts.semantic.orientation,"vertical","vertical separator orientation");
    assert.equal(facts.decorativeCount,0,"no exposed decorative separator");
    assert.equal(facts.semantic.separators,1,"one exposed semantic separator");
    assert.equal(facts.semantic.title,"فاصل عمودي","vertical title forwarded");
    assert.ok(Math.abs(facts.semantic.thickness-8)<=1,"vertical thickness measured across its width");
  }
  if(component==="Spinner") {
    assert.ok(Number.isFinite(facts.early.elapsed)&&facts.early.elapsed>=0&&facts.early.elapsed<3000,"early observation occurs before delay");
    assert.equal(facts.early.visible,false,"spinner hidden before delay");
    assert.ok(Number.isFinite(facts.late.elapsed)&&facts.late.elapsed>=3000,"late observation occurs after delay");
    assert.equal(facts.late.visible,true,"spinner visible after delay");
    assert.equal(facts.namedStatuses,1,"caller label names one loading status");
  }
}
