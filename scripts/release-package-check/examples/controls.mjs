import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join} from "node:path";
export const code='const text = "<b>نص حرفي</b>";\nreturn text;';
const native=(tag,text,props={})=>({native:tag,props,children:[text]});
export const recipes=[
 {component:"Tabs",id:"tabs-manual-vertical",width:240,props:{orientation:"vertical",activationMode:"manual",defaultValue:"two"},children:[{name:"TabsList",children:[{name:"TabsTab",props:{value:"one"},children:["البداية"]},{name:"TabsTab",props:{value:"two"},children:["الثانية"]}]},{name:"TabsPanel",props:{value:"one"},children:["محتوى البداية"]},{name:"TabsPanel",props:{value:"two"},children:["محتوى الثانية"]}]},
 {component:"Carousel",id:"carousel-sequence",props:{slides:["المنظر الأول","المنظر الثاني"],autoPlay:false,label:"معرض الصور",roleDescription:"عرض شرائح",rotationStartLabel:"تشغيل",rotationStopLabel:"إيقاف",slideRoleDescription:"شريحة",slidePositionLabel:"{index} من {total}",previousSlideLabel:"الشريحة السابقة",nextSlideLabel:"الشريحة التالية",chooseSlideLabel:"اختيار الشريحة"},children:[native("div","المنظر الأول"),native("div","المنظر الثاني")]},
 {component:"CodeBlock",id:"codeblock-literal",props:{code,language:"javascript",showLineNumbers:true,highlight:false}},
 {component:"Field",id:"field-association",props:{name:"account",id:"account-identity",required:true,defaultValue:"قبل",status:"invalid"},slots:{label:"الحساب",control:{name:"Input",props:{placeholder:"اكتب الحساب",required:true,invalid:true}},help:"مساعدة الحساب",error:"الحساب مطلوب"}},
 {component:"PageNavigator",id:"page-navigator",props:{pageCount:3,label:"التنقل",pageLabel:"رقم الصفحة",previousLabel:"الصفحة السابقة",nextLabel:"الصفحة التالية",commitLabel:"انتقال",pageCountLabel:"من ثلاث صفحات"}},
 {component:"Pagination",id:"pagination",props:{pages:["الأولى","الثانية","الثالثة"],label:"اختيار الصفحة",presentation:"pages"}},
 {component:"ProfileFlag",id:"profile-identity",props:{profile:{id:"layla",username:"layla",full_name:"ليلى سالم",first_name:"ليلى",last_name:"سالم",avatar_url:null,bio:"مصممة واجهات",occupation:"مصممة",account_status:"active",created_at:"2026-01-01T00:00:00Z",updated_at:null}},children:[{name:"Avatar",props:{name:"هوية مرئية",initials:"س"}},{name:"Text",props:{as:"span"},children:["الاسم المعروض"]},{name:"Text",props:{as:"span"},children:["السيرة المعروضة"]}]},
 {component:"Shuttle",id:"shuttle-transfer",props:{options:["الكتاب","القلم"],ariaLabel:"اختيار الأدوات",availableLabel:"المتاح",selectedLabel:"المختار",addLabel:"إضافة",removeLabel:"إزالة"}},
 {component:"ToggleSwitch",id:"toggle-switch",props:{ariaLabel:"الإشعارات"}},
];

const escape=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const kebab=s=>s.replace(/[A-Z]/g,(c,i)=>(i?"-":"")+c.toLowerCase());
function nodeTemplate(node,framework){if(typeof node==="string")return escape(node);const tag=node.native??(framework==="angular"?"fsds-"+kebab(node.name):"Control"+node.name);return '<'+tag+Object.entries(node.props??{}).map(([k,v])=>framework==="angular"?' ['+k+']="'+escape(JSON.stringify(v))+'"':' '+k+'={'+JSON.stringify(v)+'}').join('')+'>'+(node.children??[]).map(n=>nodeTemplate(n,framework)).join('')+'</'+tag+'>'}
export async function source(framework,{repo,consumer},extra=[]){
 const all = [...recipes, ...extra];
 const names = [...new Set([...all.map(r=>r.component),"Input","Avatar","Text","TabsList","TabsTab","TabsPanel"])];
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];assert.notEqual(suffix,undefined);
 const targetNames=framework==="lit"?[...new Set([...names,"CodeBlockLine","CodeBlockToken"])]:names;
 const imports='import {'+targetNames.map(n=>n+suffix+' as Control'+n).join(',')+'} from "@fsds/'+framework+'";';
 const shared='const controlRecipes='+JSON.stringify(all)+';const controlComponents={'+names.map(n=>n+':Control'+n).join(',')+'};window.__controlTraces={};const controlProps=r=>{const trace=window.__controlTraces[r.component]={indices:[],values:[],checked:[]};const props={...r.props};if(r.component==="Calendar")props.defaultMonth=new Date(...props.defaultMonth);for(const key of r.callbacks??[])props[key]=v=>trace.values.push(key==="onDismiss"?"dismiss":key==="onMonthChange"?[v.getFullYear(),v.getMonth()]:v);return {...props,...(["Carousel","PageNavigator","Pagination"].includes(r.component)?{onIndexChange:v=>trace.indices.push(v)}:["Shuttle","Tabs"].includes(r.component)?{onValueChange:v=>trace.values.push(v)}:r.component==="ToggleSwitch"?{onChange:v=>trace.checked.push(v)}:r.component==="Field"?{onChange:v=>trace.values.push(v)}:{})}};';
 if(framework==="react")return imports+'import {createElement as controlH} from "react";import {createRoot as controlRoot} from "react-dom/client";'+shared+'const controlNode=n=>typeof n==="string"?n:controlH(n.native??controlComponents[n.name],n.props,...(n.children??[]).map(controlNode));for(const r of controlRecipes){const box=document.createElement("section");box.id=r.id;if(r.width)box.style.width=r.width+"px";document.body.append(box);const props=controlProps(r);if(r.slots)props.slots=Object.fromEntries(Object.entries(r.slots).map(([k,n])=>[k,controlNode(n)]));controlRoot(box).render(controlH(controlComponents[r.component],props,...(r.children??[]).map(controlNode)))}';
 if(framework==="vue")return imports+'import {h as controlH,createApp as controlApp} from "vue";'+shared+'const controlNode=n=>typeof n==="string"?n:controlH(n.native??controlComponents[n.name],n.props,n.native?(n.children??[]).map(controlNode):{default:()=>(n.children??[]).map(controlNode)});for(const r of controlRecipes){const box=document.createElement("section");box.id=r.id;if(r.width)box.style.width=r.width+"px";document.body.append(box);const props=controlProps(r);const slots=Object.fromEntries(Object.entries(r.slots??{}).map(([k,n])=>[k,()=>controlNode(n)]));if(r.children)slots.default=()=>r.children.map(controlNode);const app=controlApp({render:()=>controlH(controlComponents[r.component],props,slots)});app.config.idPrefix="example-"+r.id;app.mount(box)}';
 if(framework==="lit")return imports+shared+(extra.length?'import {tableHead as sampleHead,tableBody as sampleBody,tableRow as sampleRow,tableHeaderCell as sampleHeader,tableCell as sampleCell} from "@fsds/lit";':'')+'const controlRegistrations={...controlComponents,Input:ControlInput,CodeBlockLine:ControlCodeBlockLine,CodeBlockToken:ControlCodeBlockToken};for(const [name,C]of Object.entries(controlRegistrations)){const tag="fsds-"+name.replace(/[A-Z]/g,(c,i)=>(i?"-":"")+c.toLowerCase());if(!customElements.get(tag))customElements.define(tag,C)}const controlNode=n=>{if(typeof n==="string")return document.createTextNode(n);const el=n.native?document.createElement(n.native):new controlComponents[n.name]();Object.assign(el,n.props??{});for(const child of n.children??[])el.append(controlNode(child));return el};for(const r of controlRecipes){const box=document.createElement("section");box.id=r.id;if(r.width)box.style.width=r.width+"px";document.body.append(box);const el=Object.assign(new controlComponents[r.component](),controlProps(r));for(const [key,node]of Object.entries(r.slots??{})){const child=controlNode(node);if(key==="control"&&child instanceof Element){child.slot=key;el.append(child)}else{const wrap=document.createElement("span");wrap.slot=key;wrap.append(child);el.append(wrap)}}if(r.component==="Table"){el.renderContent=()=>[sampleHead(sampleRow(sampleHeader("الفريق",{scope:"col"}))),sampleBody(sampleRow(sampleCell("الشمال")))]}else for(const child of r.children??[])el.append(controlNode(child));box.append(el)}';
 const html=all.map(r=>{const tag=framework==="angular"?'fsds-'+kebab(r.component):'Control'+r.component;const props=[...Object.keys(r.props),...(r.callbacks??[]),...(["Carousel","PageNavigator","Pagination"].includes(r.component)?["onIndexChange"]:["Shuttle","Tabs"].includes(r.component)?["onValueChange"]:r.component==="Field"||r.component==="ToggleSwitch"?["onChange"]:[])].map(k=>framework==="angular"?' ['+k+']="values.'+r.component+'.'+k+'"':' '+k+'={values.'+r.component+'.'+k+'}').join('');const slots=Object.entries(r.slots??{}).map(([key,node])=>framework==="angular"?'<span slot="'+key+'">'+nodeTemplate(node,framework)+'</span>':'{#snippet '+key+'()}'+nodeTemplate(node,framework)+'{/snippet}').join('');return '<section id="'+r.id+'"'+(r.width?' style="width:'+r.width+'px"':'')+'><'+tag+props+'>'+slots+(r.children??[]).map(n=>nodeTemplate(n,framework)).join('')+'</'+tag+'></section>'}).join('');
 if(framework==="svelte"){
  const compiler=createRequire(join(consumer,"package.json"))("svelte/compiler");let code=compiler.compile('<script>'+imports+'let {values}=$props();</script>'+html,{filename:"FsdsControlsHarness.svelte",generate:"client"}).js.code;const match=/export default function ([A-Za-z_$][\w$]*)/.exec(code);assert.ok(match);code=code.replace("export default function","function").replace(/(?<![A-Za-z0-9_$])\$(?![A-Za-z0-9_$])/g,"control$");return code+shared+'import {mount as controlMount} from "svelte";controlMount('+match[1]+',{target:document.body,props:{values:Object.fromEntries(controlRecipes.map(r=>[r.component,controlProps(r)]))}});';
 }
 const compilerPath=createRequire(join(repo,"packages/ds-angular/package.json")).resolve("@angular/compiler");
 return 'import '+JSON.stringify(compilerPath)+';'+imports+shared+'import {Component as ControlsComponent,createComponent as controlComponent,provideZonelessChangeDetection as controlZoneless} from "@angular/core";import {createApplication as controlApplication} from "@angular/platform-browser";class FsdsControlsHarness{values=Object.fromEntries(controlRecipes.map(r=>[r.component,controlProps(r)]))};ControlsComponent({selector:"fsds-controls-harness",standalone:true,imports:['+names.map(n=>'Control'+n).join(',')+'],template:'+JSON.stringify(html)+'})(FsdsControlsHarness);(async()=>{const app=await controlApplication({providers:[controlZoneless()]});const ref=controlComponent(FsdsControlsHarness,{environmentInjector:app.injector});document.body.append(ref.location.nativeElement);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges()})();';
}
export function assertControl(component,facts){
 assert.ok(recipes.some(r=>r.component===component));assert.equal(facts.probeError,undefined,"control public scenario completes");assert.deepEqual(facts.errors,[],"control runtime errors");
 if(component==="CodeBlock"){assert.equal(facts.code,code,"literal code bytes preserved");assert.equal(facts.injected,0,"code cannot create markup");assert.deepEqual(facts.lines,["1","2"],"line numbers track source lines")}
 if(component==="Field"){
  assert.deepEqual(facts.accessible,{role:"textbox",name:"الحساب",description:"الحساب مطلوب"},"accessible control name and current error");
  assert.equal(facts.labelled,1,"Field label names its nested control");
  assert.equal(facts.focusBeforeLabel,false,"the label must move focus from outside the Field");
  assert.equal(facts.labelActivated,true,"clicking the label focuses the nested control");
  assert.equal(facts.required,true);
  assert.equal(facts.controlId,"account-identity","explicit Field id reaches Input");
  assert.equal(facts.errorLinked,true,"invalid control describes the error region");
  assert.equal(facts.name,"account");
  assert.equal(facts.initial,"قبل");
  assert.deepEqual(facts.trace.values,["بعد"]);
  assert.equal(facts.errorVisible,true);
 }
 if(component==="ProfileFlag"){assert.equal(facts.name,true,"authored identity slot renders");assert.equal(facts.bio,true,"authored identity detail renders");assert.equal(facts.dataNameVisible,false,"data does not replace or duplicate authored identity content")}
 if(component==="Tabs"){assert.equal(facts.orientation,"vertical");assert.deepEqual(facts.selection,[["false","true"],["false","true"],["true","false"],["true","false"],["false","true"]],"manual focus movement does not activate; Enter/Space activate");assert.deepEqual(facts.panels,[[false,true],[false,true],[true,false],[true,false],[false,true]]);assert.deepEqual(facts.callsAtFocus,[0,1]);assert.deepEqual(facts.trace.values,["one","two"]);assert.ok(Math.abs(facts.width-240)<=1);assert.ok(facts.boxes.every(b=>b&&b.width>0&&b.height>0));assert.ok(facts.boxes[1].y>=facts.boxes[0].y+facts.boxes[0].height-1,"vertical tabs occupy successive rows")}
 if(component==="Carousel")assert.deepEqual(facts.trace.indices,[1,0],"next and previous change public slide index");
 if(component==="Pagination"){assert.deepEqual(facts.trace.indices,[2,0]);assert.deepEqual(facts.current,["true","true"],"chosen page carries current state")}
 if(component==="PageNavigator"){assert.deepEqual(facts.trace.indices,[1,2],"next and typed commit change page index");assert.equal(facts.atEnd,true,"pageCount bounds the final page")}
 if(component==="Shuttle"){assert.deepEqual(facts.trace.values,[["الكتاب"],[]]);assert.deepEqual(facts.selected,[0,1,0],"transfer moves the selected option between real lists")}
 if(component==="ToggleSwitch"){assert.deepEqual(facts.checked,["false","true","false"]);assert.deepEqual(facts.trace.checked,[true,false])}
}
export async function measureField(page,root,facts){
 const input=root.locator("input");
 await input.waitFor({state:"attached"});
 assert.equal(await input.count(),1,"one native control in the field example");
 facts.required=await input.evaluate(el=>el.required);
 facts.controlId=await input.getAttribute("id");
 facts.name=await input.getAttribute("name");
 facts.initial=await input.inputValue();
 facts.errorVisible=await root.getByText("الحساب مطلوب",{exact:true}).isVisible();
 // Element references across shadow boundaries reflect as empty ID strings.
 // Read the actual textbox node, and check the description's target separately.
 const session=await page.context().newCDPSession(page);
 try{
  const {result}=await session.send("Runtime.evaluate",{expression:'(()=>{const root=document.querySelector("#field-association");return root.querySelector("fsds-input")?.shadowRoot?.querySelector("input")??root.querySelector("input")})()',objectGroup:"field-control"});
  assert.ok(result.objectId,"native field input");
  const {nodes}=await session.send("Accessibility.getPartialAXTree",{objectId:result.objectId,fetchRelatives:false});
  const node=nodes[0];
  facts.accessible={role:node?.role?.value,name:node?.name?.value,description:node?.description?.value};
  facts.labelled=nodes.filter(n=>!n.ignored&&n.role?.value==="textbox"&&n.name?.value==="الحساب").length;
 }finally{
  await session.send("Runtime.releaseObjectGroup",{objectGroup:"field-control"});
  await session.detach();
 }
 facts.errorLinked=await input.evaluate(el=>{
  const field=document.querySelector("#field-association");
  const error=field.querySelector(".field__error")??field.querySelector('fsds-field > [slot="error"]');
  const refs=el.ariaDescribedByElements;
  return Boolean(error&&refs?.length===1&&refs[0]===error);
 });
 const outside=page.locator("#label-target");
 await outside.focus();
 assert.equal(await outside.evaluate(el=>el.ownerDocument.activeElement===el),true,"outside control has focus");
 facts.focusBeforeLabel=await input.evaluate(el=>el.getRootNode().activeElement===el);
 await root.getByText("الحساب",{exact:true}).click();
 facts.labelActivated=await input.evaluate(el=>el.getRootNode().activeElement===el);
 await input.fill("بعد");
}

export async function measure(page,errors,capture){
 const results={};const {expect}=await import("@playwright/test");
 for(const recipe of recipes){const facts=results[recipe.component]={errors};try{const root=page.locator('#'+recipe.id);await root.waitFor({state:"attached"});
 if(recipe.component==="Tabs"){const first=root.getByRole("tab",{name:"البداية",exact:true}),second=root.getByRole("tab",{name:"الثانية",exact:true}),one=root.getByText("محتوى البداية",{exact:true}),two=root.getByText("محتوى الثانية",{exact:true});const selection=async()=>[await first.getAttribute("aria-selected"),await second.getAttribute("aria-selected")],panels=async()=>[await one.isVisible(),await two.isVisible()],frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));facts.orientation=await root.getByRole("tablist").getAttribute("aria-orientation");await second.waitFor({state:"visible"});await frame();facts.selection=[await selection()];facts.panels=[await panels()];await second.focus();await page.keyboard.press("ArrowUp");await expect(first).toBeFocused({timeout:10000});await frame();facts.selection.push(await selection());facts.panels.push(await panels());facts.callsAtFocus=[await page.evaluate(()=>window.__controlTraces.Tabs.values.length)];await capture?.("Tabs","manual-focus-first");await page.keyboard.press("Enter");await one.waitFor({state:"visible"});await frame();facts.selection.push(await selection());facts.panels.push(await panels());await page.keyboard.press("ArrowDown");await expect(second).toBeFocused({timeout:10000});await frame();facts.selection.push(await selection());facts.panels.push(await panels());facts.callsAtFocus.push(await page.evaluate(()=>window.__controlTraces.Tabs.values.length));await capture?.("Tabs","manual-focus-second");await page.keyboard.press("Space");await two.waitFor({state:"visible"});await frame();facts.selection.push(await selection());facts.panels.push(await panels());facts.width=(await root.boundingBox())?.width;facts.boxes=[await first.boundingBox(),await second.boundingBox()]}
 if(recipe.component==="CodeBlock"){facts.code=await root.locator("code").evaluate(el=>el.textContent);facts.injected=await root.locator("b").count();facts.lines=await root.locator(".code-block__gutter").evaluateAll(es=>es.map(e=>e.getAttribute("data-line")))}
 if(recipe.component==="ProfileFlag"){facts.name=await root.getByText("الاسم المعروض",{exact:true}).isVisible();facts.bio=await root.getByText("السيرة المعروضة",{exact:true}).isVisible();facts.dataNameVisible=await root.getByText(recipe.props.profile.full_name,{exact:true}).isVisible()}
 if(recipe.component==="Field")await measureField(page,root,facts);
 if(recipe.component==="Carousel"){await root.getByRole("button",{name:recipe.props.nextSlideLabel,exact:true}).click();await expect(root.getByRole("button",{name:recipe.props.slides[1],exact:true})).toHaveAttribute("aria-current","true",{timeout:10000});await root.getByRole("button",{name:recipe.props.previousSlideLabel,exact:true}).click();await expect(root.getByRole("button",{name:recipe.props.slides[0],exact:true})).toHaveAttribute("aria-current","true",{timeout:10000})}
 if(recipe.component==="Pagination"){const third=root.getByRole("button",{name:"الثالثة",exact:true}),first=root.getByRole("button",{name:"الأولى",exact:true});await third.click();await expect(third).toHaveAttribute("aria-current","true",{timeout:10000});facts.current=[await third.getAttribute("aria-current")];await first.click();await expect(first).toHaveAttribute("aria-current","true",{timeout:10000});facts.current.push(await first.getAttribute("aria-current"))}
 if(recipe.component==="PageNavigator"){await root.getByRole("button",{name:recipe.props.nextLabel,exact:true}).click();const input=root.getByRole("spinbutton",{name:recipe.props.pageLabel,exact:true});await expect(input).toHaveValue("2",{timeout:10000});await input.fill("3");await root.getByRole("button",{name:recipe.props.commitLabel,exact:true}).click();await page.waitForFunction(()=>JSON.stringify(window.__controlTraces.PageNavigator.indices)==="[1,2]");await expect(root.getByRole("button",{name:recipe.props.nextLabel,exact:true})).toBeDisabled({timeout:10000});facts.atEnd=await root.getByRole("button",{name:recipe.props.nextLabel,exact:true}).isDisabled()}
 if(recipe.component==="Shuttle"){const selected=root.getByRole("listbox",{name:recipe.props.selectedLabel,exact:true}),available=root.getByRole("listbox",{name:recipe.props.availableLabel,exact:true});facts.selected=[await selected.getByRole("option").count()];await available.getByRole("option",{name:"الكتاب",exact:true}).click();await root.getByRole("button",{name:recipe.props.addLabel,exact:true}).click();await selected.getByRole("option",{name:"الكتاب",exact:true}).waitFor({state:"visible"});facts.selected.push(await selected.getByRole("option").count());await selected.getByRole("option",{name:"الكتاب",exact:true}).click();await root.getByRole("button",{name:recipe.props.removeLabel,exact:true}).click();await selected.getByRole("option",{name:"الكتاب",exact:true}).waitFor({state:"detached"});facts.selected.push(await selected.getByRole("option").count())}
 if(recipe.component==="ToggleSwitch"){const toggle=root.getByRole("switch",{name:recipe.props.ariaLabel,exact:true});facts.checked=[await toggle.getAttribute("aria-checked")];await toggle.click();await expect(toggle).toHaveAttribute("aria-checked","true",{timeout:10000});facts.checked.push(await toggle.getAttribute("aria-checked"));await toggle.focus();await page.keyboard.press("Space");await expect(toggle).toHaveAttribute("aria-checked","false",{timeout:10000});facts.checked.push(await toggle.getAttribute("aria-checked"))}
 facts.trace=await page.evaluate(component=>structuredClone(window.__controlTraces[component]),recipe.component);await capture?.(recipe.component,"acted");
 }catch(error){facts.probeError=error.stack??String(error)}}return results;
}

export function obligations(framework,component){
 const definition=recipes.find(r=>r.component===component);assert.ok(definition,"known control obligations");
 const verified={Carousel:["slides","previousSlideLabel","nextSlideLabel"],CodeBlock:["code","showLineNumbers"],Field:["name","id","defaultValue","status"],PageNavigator:["pageCount","nextLabel","pageLabel","commitLabel"],Pagination:["pages"],ProfileFlag:[],Shuttle:["options","availableLabel","selectedLabel","addLabel","removeLabel"],ToggleSwitch:["ariaLabel"],Tabs:["orientation","activationMode","defaultValue"]}[component];
 const callbacks={Carousel:["onIndexChange"],Field:["onChange"],PageNavigator:["onIndexChange"],Pagination:["onIndexChange"],Shuttle:["onValueChange"],ToggleSwitch:["onChange"],Tabs:["onValueChange"]}[component]??[];
 return {obligationIds:[...verified.map(key=>framework+":"+component+":prop:"+encodeURIComponent(key)),...callbacks.map(key=>framework+":"+component+":callback:"+encodeURIComponent(key))],unverifiedObligationIds:Object.keys(definition.props).filter(key=>!verified.includes(key)).map(key=>framework+":"+component+":prop:"+encodeURIComponent(key))};
}
