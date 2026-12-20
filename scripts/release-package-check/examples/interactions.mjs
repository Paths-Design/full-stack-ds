import {clientPrefix as literalTreePrefix} from "./literal-tree.mjs";
import {install as installAtomic,remove as removeAtomic,assertAttempts} from "./atomic-input.mjs";
import assert from "node:assert/strict";

export function interactionSource(framework) {
 const suffix={react:"",vue:"",svelte:"",angular:"Component",lit:"Element"}[framework];
 const imports=[...(framework==="lit"?["NavTreeItem"]:[]),"NavTree","Command","CommandItem","OTP"].map(n=>n+suffix+" as "+n).join(",");
 const setup='import {'+imports+'} from "@fsds/'+framework+'";window.__interaction={filters:[],actions:[],changes:[],complete:[]};const trace=window.__interaction;const cmdProps={open:true,label:"الأوامر",placeholder:"ابحث",searchLabel:"البحث",emptyMessage:"لا نتائج",shouldFilter:true,filter:(value,search)=>{trace.filters.push([value,search]);return search==="اعرض"?1:0}};const otpProps={length:2,label:"رمز",fieldLabel:"الرقم {index}",onChange:v=>trace.changes.push(v),onComplete:v=>trace.complete.push(v)};const extra=document.createElement("section");extra.id="interactions";document.body.append(extra);const commandRoot=document.createElement("div");document.body.append(commandRoot);';
 const sources={
 react:'const extraRoot=createRoot(extra);extraRoot.render(React.createElement(React.Fragment,null,React.createElement("ul",{id:"tree-example"},React.createElement(NavTree,{label:"Foundations"})),React.createElement(OTP,otpProps)));window.__mountCommand=()=>createRoot(commandRoot).render(React.createElement(Command,{...cmdProps,slots:{items:React.createElement(CommandItem,{onClick:()=>trace.actions.push("alpha")},"Alpha")}}));',
 vue:'createApp({render:()=>[h("ul",{id:"tree-example"},[h(NavTree,{label:"Foundations"})]),h(OTP,otpProps)]}).mount(extra);window.__mountCommand=()=>createApp({render:()=>h(Command,cmdProps,{items:()=>h(CommandItem,{onClick:()=>trace.actions.push("alpha")},{default:()=>"Alpha"})})}).mount(commandRoot);',
 svelte:'const treeList=document.createElement("ul");treeList.id="tree-example";extra.append(treeList);mount(NavTree,{target:treeList,props:{label:"Foundations"}});mount(OTP,{target:extra,props:otpProps});const itemContent=createRawSnippet(()=>({render:()=>"<span>Alpha</span>"}));const itemSlot=createRawSnippet(()=>({render:()=>"<div></div>",setup:el=>{mount(CommandItem,{target:el,props:{children:itemContent,onclick:()=>trace.actions.push("alpha")}})}}));window.__mountCommand=()=>mount(Command,{target:commandRoot,props:{...cmdProps,items:itemSlot}});',
 angular:'(async()=>{const app=await createApplication({providers:[provideZonelessChangeDetection()]});const make=(C,props,children=[])=>{const hostElement=C===NavTree?document.createElement("li"):undefined;if(hostElement)hostElement.setAttribute("fsdsNavTree","");const ref=createComponent(C,{environmentInjector:app.injector,projectableNodes:[children],...(hostElement?{hostElement}:{})});for(const [k,v]of Object.entries(props))ref.setInput(k,v);app.attachView(ref.hostView);ref.changeDetectorRef.detectChanges();return ref.location.nativeElement};const list=document.createElement("ul");list.id="tree-example";extra.append(list);list.append(make(NavTree,{label:"Foundations"}));extra.append(make(OTP,otpProps));const item=make(CommandItem,{},[document.createTextNode("Alpha")]);item.setAttribute("slot","items");item.addEventListener("click",()=>trace.actions.push("alpha"));window.__mountCommand=()=>commandRoot.append(make(Command,cmdProps,[item]))})();',
 lit:literalTreePrefix()+"for(const [name,C]of [[\"nav-tree\",NavTree],[\"nav-tree-item\",NavTreeItem],[\"command\",Command],[\"command-item\",CommandItem],[\"otp\",OTP]])if(!customElements.get(\"fsds-\"+name))customElements.define(\"fsds-\"+name,C);customElements.upgrade(list);window.__navTreeAfterUpgraded=()=>({branch:list.querySelector(\"#tree-root\") instanceof NavTree,item:list.querySelector(\"#tree-item\") instanceof NavTreeItem});list.querySelector(\"#tree-root\").label=\"Foundations\";extra.append(Object.assign(new OTP(),otpProps));const item=new CommandItem();item.slot=\"items\";item.textContent=\"Alpha\";item.addEventListener(\"click\",()=>trace.actions.push(\"alpha\"));const command=Object.assign(new Command(),cmdProps);command.append(item);window.__mountCommand=()=>commandRoot.append(command);",
 };
 return setup+'window.__navTreeFixtureKind='+JSON.stringify(framework==="lit"?"literal-nested":"native-flat")+';'+sources[framework];
}

export function assertInteraction(component,facts) {
 assert.ok(["NavTree","Command","OTP"].includes(component),"registered interaction");
 assert.equal(facts.probeError,undefined,component+": public scenario completed");
 assert.deepEqual(facts.errors,[],component+": runtime errors");
 if(component==="NavTree") {
  const nested=facts.fixtureKind==="literal-nested";assert.ok(["native-flat","literal-nested"].includes(facts.fixtureKind),"known tree fixture");
  assert.equal(facts.items.length,nested?2:1,"native wrappers own exactly the authored list items");if(nested)assert.equal(facts.listCount,2,"native lists own the authored hierarchy");
  assert.ok(facts.items.every(item=>item.parent==="list"),"every tree item has enclosing list");
  if(nested){assert.deepEqual(facts.literal.beforeRegistered,{branch:false,item:false},"literal parsing precedes definitions");assert.deepEqual(facts.literal.afterUpgraded,{branch:true,item:true},"authored nodes upgraded to public classes");const nesting={outerItems:["LI"],branchParent:"LI",innerParent:"FSDS-NAV-TREE",innerTag:"UL",innerItems:["LI"],itemParent:"LI",linkParent:"FSDS-NAV-TREE-ITEM"};assert.deepEqual(facts.literal.before,nesting,"literal parsing retains native nested list boundaries");assert.deepEqual(facts.literal.after,nesting,"upgrade preserves authored native nesting");assert.equal(typeof facts.literal.sourceHTML,"string","retain literal input");assert.equal(facts.childVisible,true,"nested leaf link is visible");assert.deepEqual(facts.navigation,["#tree-buttons","#tree-buttons"],"nested link pointer and Enter navigate")}
  assert.ok(facts.labelVisible,"tree label is visible");
  assert.deepEqual(facts.directChildren,["LI"],"native list has valid direct list-item children");
  assert.deepEqual(facts.axe.violations,[],"tree satisfies list semantics");
  assert.deepEqual(facts.axe.incomplete,[],"list semantics have no unresolved axe results");
 }
 if(component==="Command") {
  assert.deepEqual(facts.initialOption, {count:1, owned:true, visible:true}, "the caller option is exposed in this Command");
  assertAttempts(facts.sameTask);
  assert.ok(facts.trace.filters.length>0,"caller filter runs");
  assert.ok(facts.trace.filters.some(call=>call[1]==="لا توجد"),"filter receives current search text");
  assert.equal(facts.visibleOptions,0,"rejected results are hidden");
  assert.deepEqual(facts.trace.actions,[],"rejected command cannot activate");
  assert.deepEqual(facts.restoredOption, {count:1, owned:true, visible:true}, "positive filter restores the caller option");
  assert.ok(facts.restoredTrace.filters.some(call=>call[1]==="اعرض"), "positive query reaches the filter");
  assert.deepEqual(facts.restoredTrace.actions,["alpha"], "the restored option activates exactly once");
 }
 if(component==="OTP") {
  assert.deepEqual(facts.values,["1","2"],"OTP accepts both digits");
  assert.deepEqual(facts.trace.changes,["1","12"],"OTP emits complete value transitions");
  assert.deepEqual(facts.trace.complete,["12"],"completion emits once");
 }
}

export async function measureInteractions(page,errors,capture) {
 const facts={NavTree:{errors},Command:{errors},OTP:{errors}};
 try { await page.locator("#tree-example").waitFor({state:"attached"});facts.NavTree.fixtureKind=await page.evaluate(()=>window.__navTreeFixtureKind);
 const cdp=await page.context().newCDPSession(page),{nodes}=await cdp.send("Accessibility.getFullAXTree"),byId=new Map(nodes.map(n=>[n.nodeId,n]));

 const {root:domRoot}=await cdp.send("DOM.getDocument");const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:domRoot.nodeId,selector:"#tree-example"});const {node:domNode}=await cdp.send("DOM.describeNode",{nodeId});const axRoot=nodes.find(n=>n.backendDOMNodeId===domNode.backendNodeId);if(!axRoot)throw Error("tree accessibility root absent");const scoped=new Set();const walk=id=>{if(scoped.has(id))return;scoped.add(id);for(const child of byId.get(id)?.childIds??[])walk(child)};walk(axRoot.nodeId);
 facts.NavTree.listCount=nodes.filter(n=>scoped.has(n.nodeId)&&!n.ignored&&n.role?.value==="list").length;
 facts.NavTree.items=nodes.filter(n=>scoped.has(n.nodeId)&&!n.ignored&&n.role?.value==="listitem").map(n=>({role:n.role.value,parent:byId.get(n.parentId)?.role?.value}));
 facts.NavTree.axe=await page.evaluate(async()=>{const result=await window.axe.run(document.querySelector("#tree-example"),{runOnly:{type:"rule",values:["list","listitem"]}});return {version:window.axe.version,violations:result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({html:n.html,target:n.target,failureSummary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>({html:n.html,target:n.target}))}))}});
 facts.NavTree.directChildren=await page.locator("#tree-example").evaluate(el=>[...el.children].map(c=>c.tagName));
 facts.NavTree.labelVisible=await page.locator("#tree-example").getByText("Foundations",{exact:true}).first().isVisible();
 if(facts.NavTree.fixtureKind==="literal-nested"){facts.NavTree.literal=await page.evaluate(()=>({sourceHTML:window.__navTreeLiteralHTML,beforeRegistered:window.__navTreeBeforeRegistered,before:window.__navTreeBefore,after:window.__readNavTreeNesting(),afterUpgraded:window.__navTreeAfterUpgraded()}));const leaf=page.locator("#tree-example").getByRole("link",{name:"Buttons",exact:true});facts.NavTree.childVisible=await leaf.isVisible();facts.NavTree.navigation=[];await page.evaluate(()=>{location.hash=""});await leaf.click();await page.waitForFunction(()=>location.hash==="#tree-buttons");facts.NavTree.navigation.push(await page.evaluate(()=>location.hash));await page.evaluate(()=>{location.hash=""});await leaf.focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>location.hash==="#tree-buttons");facts.NavTree.navigation.push(await page.evaluate(()=>location.hash));await page.evaluate(()=>{location.hash=""})}
 if(capture)await capture("NavTree","after-upgrade");
 } catch(error){facts.NavTree.probeError=error.stack??String(error)}
 try { const fields=page.locator("#interactions .otp__field");
 await fields.nth(1).waitFor({state:"attached"});
 await fields.first().fill("1");await fields.nth(1).fill("2");
 facts.OTP.values=await fields.evaluateAll(es=>es.map(e=>e.value));
 facts.OTP.trace=await page.evaluate(()=>structuredClone(window.__interaction));
 } catch(error){facts.OTP.probeError=error.stack??String(error)}
 try { await page.evaluate(()=>window.__mountCommand());
 const dialog=page.getByRole("dialog",{name:"الأوامر",exact:true});const search=dialog.getByRole("combobox",{name:"البحث",exact:true});
 // A slotted option can live outside the dialog's physical DOM subtree.
 const option=page.getByRole("option",{name:"Alpha",exact:true});
 const observeOption=async()=>{
   await option.waitFor({state:"visible"});
   const handle=await dialog.elementHandle();
   try{
     const owned=await option.evaluate((element,dialog)=>{
       for(let node=element;node;node=node.assignedSlot??node.parentNode??node.host) {
         if(node===dialog)return true;
       }
       return false;
     },handle);
     return {count:await option.count(),owned,visible:await option.isVisible()};
   }finally{await handle.dispose()}
 };
 facts.Command.initialOption=await observeOption();
 await installAtomic(page,search,"لا توجد");try{await search.fill("لا توجد")}finally{facts.Command.sameTask=await removeAtomic(page)}await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
 facts.Command.visibleOptions=await option.count();
 facts.Command.trace=await page.evaluate(()=>structuredClone(window.__interaction));
 await search.fill("اعرض");
 facts.Command.restoredOption=await observeOption();
 await search.press("ArrowDown");
 await search.press("Enter");
 facts.Command.restoredTrace=await page.evaluate(()=>structuredClone(window.__interaction));
 } catch(error){facts.Command.probeError=error.stack??String(error)}
 return facts;
}
