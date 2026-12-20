import assert from "node:assert/strict";

export function interactionSource(framework) {
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];
 const imports=["NavTree","Command","CommandItem","OTP"].map(n=>n+suffix+" as "+n).join(",");
 const setup='import {'+imports+'} from "@fsds/'+framework+'";window.__interaction={filters:[],actions:[],changes:[],complete:[]};const trace=window.__interaction;const cmdProps={open:true,label:"الأوامر",placeholder:"ابحث",searchLabel:"البحث",emptyMessage:"لا نتائج",shouldFilter:true,filter:(value,search)=>{trace.filters.push([value,search]);return 0}};const otpProps={length:2,label:"رمز",fieldLabel:"الرقم {index}",onChange:v=>trace.changes.push(v),onComplete:v=>trace.complete.push(v)};const extra=document.createElement("section");extra.id="interactions";document.body.append(extra);const commandRoot=document.createElement("div");document.body.append(commandRoot);';
 const sources={
 react:'const extraRoot=createRoot(extra);extraRoot.render(React.createElement(React.Fragment,null,React.createElement("ul",{id:"tree-example"},React.createElement(NavTree,{label:"Foundations"})),React.createElement(OTP,otpProps)));window.__mountCommand=()=>createRoot(commandRoot).render(React.createElement(Command,{...cmdProps,slots:{items:React.createElement(CommandItem,{onClick:()=>trace.actions.push("alpha")},"Alpha")}}));',
 vue:'createApp({render:()=>[h("ul",{id:"tree-example"},[h(NavTree,{label:"Foundations"})]),h(OTP,otpProps)]}).mount(extra);window.__mountCommand=()=>createApp({render:()=>h(Command,cmdProps,{items:()=>h(CommandItem,{onClick:()=>trace.actions.push("alpha")},{default:()=>"Alpha"})})}).mount(commandRoot);',
 svelte:'const treeList=document.createElement("ul");treeList.id="tree-example";extra.append(treeList);mount(NavTree,{target:treeList,props:{label:"Foundations"}});mount(OTP,{target:extra,props:otpProps});const itemContent=createRawSnippet(()=>({render:()=>"<span>Alpha</span>"}));const itemSlot=createRawSnippet(()=>({render:()=>"<div></div>",setup:el=>{mount(CommandItem,{target:el,props:{children:itemContent,onclick:()=>trace.actions.push("alpha")}})}}));window.__mountCommand=()=>mount(Command,{target:commandRoot,props:{...cmdProps,items:itemSlot}});',
 angular:'(async()=>{const app=await createApplication({providers:[provideZonelessChangeDetection()]});const make=(C,props,children=[])=>{const hostElement=C===NavTree?document.createElement("li"):undefined;if(hostElement)hostElement.setAttribute("fsdsNavTree","");const ref=createComponent(C,{environmentInjector:app.injector,projectableNodes:[children],...(hostElement?{hostElement}:{})});for(const [k,v]of Object.entries(props))ref.setInput(k,v);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges();return ref.location.nativeElement};const list=document.createElement("ul");list.id="tree-example";extra.append(list);list.append(make(NavTree,{label:"Foundations"}));extra.append(make(OTP,otpProps));const item=make(CommandItem,{},[document.createTextNode("Alpha")]);item.setAttribute("slot","items");item.addEventListener("click",()=>trace.actions.push("alpha"));window.__mountCommand=()=>commandRoot.append(make(Command,cmdProps,[item]))})();',
 lit:'for(const [name,C]of [["nav-tree",NavTree],["command",Command],["command-item",CommandItem],["otp",OTP]])if(!customElements.get("fsds-"+name))customElements.define("fsds-"+name,C);const list=document.createElement("ul");list.id="tree-example";extra.append(list);const treeItem=document.createElement("li");treeItem.append(Object.assign(new NavTree(),{label:"Foundations"}));list.append(treeItem);extra.append(Object.assign(new OTP(),otpProps));const item=new CommandItem();item.slot="items";item.textContent="Alpha";item.addEventListener("click",()=>trace.actions.push("alpha"));const command=Object.assign(new Command(),cmdProps);command.append(item);window.__mountCommand=()=>commandRoot.append(command);',
 };
 return setup+sources[framework];
}

export function assertInteraction(component,facts) {
 assert.ok(["NavTree","Command","OTP"].includes(component),"registered interaction");
 assert.equal(facts.probeError,undefined,component+": public scenario completed");
 assert.deepEqual(facts.errors,[],component+": runtime errors");
 if(component==="NavTree") {
  assert.equal(facts.items.length,1,"one authored tree exposes one list item");
  assert.equal(facts.items[0].parent,"list","tree item has enclosing list");
  assert.ok(facts.labelVisible,"tree label is visible");
  assert.deepEqual(facts.directChildren,["LI"],"native list has valid direct list-item children");
  assert.deepEqual(facts.axe.violations,[],"tree satisfies list semantics");
  assert.deepEqual(facts.axe.incomplete,[],"list semantics have no unresolved axe results");
 }
 if(component==="Command") {
  assert.ok(facts.trace.filters.length>0,"caller filter runs");
  assert.equal(facts.visibleOptions,0,"rejected results are hidden");
  assert.deepEqual(facts.trace.actions,[],"rejected command cannot activate");
 }
 if(component==="OTP") {
  assert.deepEqual(facts.values,["1","2"],"OTP accepts both digits");
  assert.deepEqual(facts.trace.changes,["1","12"],"OTP emits complete value transitions");
  assert.deepEqual(facts.trace.complete,["12"],"completion emits once");
 }
}

export async function measureInteractions(page,errors) {
 const facts={NavTree:{errors},Command:{errors},OTP:{errors}};
 try { await page.locator("#tree-example").waitFor({state:"attached"});
 const cdp=await page.context().newCDPSession(page),{nodes}=await cdp.send("Accessibility.getFullAXTree"),byId=new Map(nodes.map(n=>[n.nodeId,n]));

 const {root:domRoot}=await cdp.send("DOM.getDocument");const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:domRoot.nodeId,selector:"#tree-example"});const {node:domNode}=await cdp.send("DOM.describeNode",{nodeId});const axRoot=nodes.find(n=>n.backendDOMNodeId===domNode.backendNodeId);if(!axRoot)throw Error("tree accessibility root absent");const scoped=new Set();const walk=id=>{if(scoped.has(id))return;scoped.add(id);for(const child of byId.get(id)?.childIds??[])walk(child)};walk(axRoot.nodeId);
 facts.NavTree.items=nodes.filter(n=>scoped.has(n.nodeId)&&!n.ignored&&n.role?.value==="listitem").map(n=>({role:n.role.value,parent:byId.get(n.parentId)?.role?.value}));
 facts.NavTree.axe=await page.evaluate(async()=>{const result=await window.axe.run(document.querySelector("#tree-example"),{runOnly:{type:"rule",values:["list","listitem"]}});return {version:window.axe.version,violations:result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({html:n.html,target:n.target,failureSummary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>({html:n.html,target:n.target}))}))}});
 facts.NavTree.directChildren=await page.locator("#tree-example").evaluate(el=>[...el.children].map(c=>c.tagName));
 facts.NavTree.labelVisible=await page.locator("#tree-example").getByText("Foundations",{exact:true}).first().isVisible();
 } catch(error){facts.NavTree.probeError=error.stack??String(error)}
 try { const fields=page.locator("#interactions .otp__field");
 await fields.nth(1).waitFor({state:"attached"});
 await fields.first().fill("1");await fields.nth(1).fill("2");
 facts.OTP.values=await fields.evaluateAll(es=>es.map(e=>e.value));
 facts.OTP.trace=await page.evaluate(()=>structuredClone(window.__interaction));
 } catch(error){facts.OTP.probeError=error.stack??String(error)}
 try { await page.evaluate(()=>window.__mountCommand());
 const dialog=page.getByRole("dialog",{name:"الأوامر",exact:true});const search=dialog.getByRole("combobox",{name:"البحث",exact:true});
 await search.fill("لا توجد");await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
 facts.Command.visibleOptions=await dialog.getByRole("option").count();facts.Command.unrelatedOptions=(await page.getByRole("option").count())-facts.Command.visibleOptions;
 facts.Command.trace=await page.evaluate(()=>structuredClone(window.__interaction));
 } catch(error){facts.Command.probeError=error.stack??String(error)}
 return facts;
}
