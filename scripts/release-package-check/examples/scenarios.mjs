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
];
export function assertExample(component, facts) {
  assert.ok(scenarios.some(s=>s.component===component),"registered example");
  assert.deepEqual(facts.errors, [], component+": runtime errors");
  if(component==="Progress") {
    assert.equal(facts.items.length,6,"six geometry cases");
    assert.ok(facts.calls.length>=6,"custom formatter must run");
    for(const item of facts.items) {
      assert.equal(item.text,"قيمة 50","visible formatter output");
      assert.equal(item.role.value,"50","accessible current value");
      assert.equal(item.role.name,"التقدم","accessible name");
      assert.ok(item.track.width>0&&item.track.height>0,"track has layout");
      if(item.id.startsWith("circular")) assert.ok(Math.abs(item.track.width-item.track.height)<=2,"circular geometry is square");
    }
    const sizes=facts.items.filter(x=>x.id.startsWith("linear")).map(x=>x.track.height);
    assert.ok(sizes[0]<sizes[1]&&sizes[1]<sizes[2],"linear size increases measured thickness");
  }
  if(component==="Image") {
    assert.equal(facts.source,fallback,"failed source switches to supplied fallback");
    assert.equal(facts.complete,true,"fallback decode completes");
    assert.ok(facts.naturalWidth>0,"fallback decodes usable image");
    assert.equal(facts.alt,"صورة تجريبية");
  }
  if(component==="Divider") {
    assert.equal(facts.decorative.hidden,true,"decorative separator hidden");
    assert.equal(facts.decorative.title,"فاصل","title reaches real separator");
    assert.ok(Math.abs(facts.decorative.thickness-8)<=1,"requested separator thickness");
    assert.equal(facts.semantic.role,"separator","semantic separator role");
    assert.equal(facts.semantic.orientation,"vertical","vertical separator orientation");
  }
  if(component==="Spinner") {
    assert.ok(facts.early.elapsed<3000,"early observation occurs before delay");
    assert.equal(facts.early.visible,false,"spinner hidden before delay");
    assert.ok(facts.late.elapsed>=3000,"late observation occurs after delay");
    assert.equal(facts.late.visible,true,"spinner visible after delay");
    assert.equal(facts.namedStatuses,1,"caller label names one loading status");
  }
}
