import assert from "node:assert/strict";
export const contentCases=[
 {component:"Icon",id:"icon-decorative",props:{name:"check",size:"lg",decorative:true,ariaLabel:"أيقونة زخرفية مخفية"},tag:"SPAN",keys:["name","size","decorative"]},
 {component:"ShowMore",id:"show-more-toggle",props:{maxLines:1,showMoreLabel:"المزيد",showLessLabel:"أقل"},text:"محتوى إضافي طويل",tag:"DIV",keys:["maxLines","showMoreLabel","showLessLabel"]},
 {component:"Truncate",id:"truncate-toggle",props:{lines:1,expandable:true,expandText:"توسيع",collapseText:"طي"},text:"نص طويل قابل للتوسيع",tag:"DIV",keys:["lines","expandable","expandText","collapseText"]},
 {component:"Details",id:"details-disclosure",props:{summary:"خيارات",defaultOpen:true},text:"تفاصيل إضافية",tag:"DETAILS",keys:["summary","defaultOpen"]},
 {component:"Avatar",id:"avatar-initials",props:{name:"ليلى",initials:"ل"},tag:"DIV",keys:["name","initials"]},
 {component:"Badge",id:"badge-status",props:{variant:"status",intent:"success",showStatusIcon:true},text:"تم",tag:"SPAN",keys:["intent","showStatusIcon"]},
 {component:"Card",id:"card-group",props:{},text:"محتوى البطاقة",tag:"DIV",keys:[]},
 {component:"Skeleton",id:"skeleton-lines",props:{variant:"text",lines:3,decorative:false,ariaLabel:"جار التحميل"},tag:"DIV",keys:["lines","decorative","ariaLabel"]},
 {component:"Stat",id:"stat-value",props:{},text:"+12%",tag:"DIV",keys:[]},
 {component:"Status",id:"status-success",props:{status:"success"},text:"تم بنجاح",tag:"SPAN",keys:["status"]},
 {component:"Text",id:"text-heading",props:{as:"h2"},text:"عنوان عربي",tag:"H2",keys:["as"]},
 {component:"CodeSnippet",id:"code-text",props:{as:"kbd",text:"<b>نص حرفي</b>"},tag:"KBD",keys:["as","text"]},
 {component:"Label",id:"label-association",props:{htmlFor:"label-target"},text:"اسم المستخدم",tag:"LABEL",keys:["htmlFor"]},
 {component:"Blockquote",id:"quote-citation",props:{cite:"https://example.test/source"},text:"اقتباس واضح",tag:"BLOCKQUOTE",keys:["cite"]},
 {component:"Links",id:"link-destination",props:{href:"#example-destination",target:"_self"},text:"انتقال",tag:"A",keys:["href","target"]},
 {component:"Button",id:"disabled-action",props:{disabled:true,title:"إجراء"},text:"تنفيذ",tag:"BUTTON",keys:["disabled","title"]},
];
export function assertContent(component,facts) {
 const scenario=contentCases.find(c=>c.component===component);
 assert.ok(scenario,"registered content");
 assert.equal(facts.probeError,undefined,"public content scenario completed");
 assert.deepEqual(facts.errors,[],"content runtime errors");
 if(!["Avatar","Badge","Card","Skeleton","Stat","Status"].includes(component))assert.equal(facts.tag,scenario.tag,"requested native element rendered");
 if(scenario.text&&component!=="Details")assert.equal(facts.text,scenario.text,"authored text preserved");
 if(["ShowMore","Truncate"].includes(component)){assert.deepEqual(facts.expanded,["false","true","false"],"toggle expands and collapses");assert.equal(facts.lines,1,"requested line limit reaches content");assert.deepEqual(facts.labels,component==="ShowMore"?["المزيد","أقل","المزيد"]:["توسيع","طي","توسيع"],"caller toggle text follows state")}
 if(component==="Icon"){assert.equal(facts.svgVisible,true,"decorative glyph is visibly laid out");assert.ok(facts.visualOpacity>0,"decorative glyph is not made transparent");assert.equal(facts.images,0,"decorative icon is absent from image roles");assert.equal(facts.exposedLabelCount,0,"decorative caller label is absent from AX");assert.deepEqual(facts.icons,["check"],"decorative glyph remains rendered");assert.ok(Math.abs(facts.svgBox.width-24)<=1&&Math.abs(facts.svgBox.height-24)<=1,"decorative glyph keeps caller size")}
 if(component==="Details"){assert.equal(facts.summary,"خيارات");assert.deepEqual(facts.states,[true,false,true],"summary pointer and keyboard toggle native disclosure");assert.ok(facts.text.includes("تفاصيل إضافية"),"disclosure contains authored content")}
 if(component==="Avatar"){assert.equal(facts.role,"img");assert.equal(facts.name,"ليلى");assert.equal(facts.text,"ل","explicit initials render without image")}
 if(component==="Badge"){
  assert.deepEqual(facts.icons,["star"],"a status badge with no explicit icon uses its default star");
  assert.equal(facts.svgVisible,true,"the default icon is visible");
  assert.deepEqual(facts.svgBox,{width:16,height:16},"the small star renders at the declared size");
  assert.equal(facts.iconHidden,"true","the decoration is hidden from assistive technology");
  assert.equal(facts.images,0,"the decoration exposes no image");
  assert.equal(facts.accessibleText,scenario.text,"the label remains accessible");
  assert.equal(facts.mutedText,"خطأ","the comparison badge was mounted");
  assert.equal(facts.mutedVisible,true,"suppressing the icon keeps the comparison badge visible");
  assert.equal(facts.mutedAccessibleText,"خطأ","comparison label remains accessible");
  assert.deepEqual(facts.mutedIcons,[],"showStatusIcon=false suppresses the default");
  for(const intent of ["success","danger"]){
   const token=facts[intent+"Token"];
   assert.ok(typeof token==="string"&&token.length>0&&token!=="rgba(0, 0, 0, 0)","resolved background for "+intent);
   assert.equal(facts[intent+"Background"],token,"the badge uses the "+intent+" color");
  }
  assert.notEqual(facts.successBackground,facts.dangerBackground,"intents are visually distinct");
 }
 if(component==="Card")assert.equal(facts.role,"group","card exposes content grouping");
 if(component==="Skeleton"){assert.equal(facts.role,"status");assert.equal(facts.busy,"true");assert.equal(facts.rows,3,"declared text lines render");assert.equal(facts.name,"جار التحميل","status is named by caller")}
 if(component==="Status")assert.ok(facts.icons.includes("check"),"success intent selects its catalog icon");
 if(component==="CodeSnippet"){assert.equal(facts.text,scenario.props.text,"source is literal text");assert.equal(facts.injectedChildren,0,"source cannot inject elements")}
 if(component==="Label")assert.equal(facts.associated,true,"native label resolves caller input");
 if(component==="Blockquote")assert.equal(facts.cite,scenario.props.cite,"citation forwarded");
 if(component==="Links"){assert.equal(facts.href,scenario.props.href);assert.equal(facts.target,"_self")}
 if(component==="Button"){assert.equal(facts.disabled,true);assert.equal(facts.title,"إجراء");assert.deepEqual(facts.actions,[],"disabled action suppresses real click")}
}
function composedText(el) {
 const read=node=>{if(node.nodeType===3)return node.textContent;if(node.nodeType!==1&&node.nodeType!==11)return "";if(node.tagName==="SLOT")return node.assignedNodes({flatten:true}).map(read).join("");return [...(node.shadowRoot??node).childNodes].map(read).join("")};return read(el).trim();
}
export async function measureContent(page,errors,capture) {
 const results={};const {expect}=await import("@playwright/test");
 for(const c of contentCases){
  const facts=results[c.component]={errors};
  try{
   const root=page.locator("#"+c.id);
   const selector={Avatar:'[role="img"]',Card:'[role="group"]',Skeleton:'[role="status"]',Badge:'.badge',Stat:'.stat',Status:'.status'}[c.component]??c.tag.toLowerCase();
   Object.assign(facts,await root.locator(selector).first().evaluate(el=>({tag:el.tagName,text:el.textContent.trim(),injectedChildren:el.children.length,cite:el.getAttribute("cite"),href:el.getAttribute("href"),target:el.getAttribute("target"),disabled:el.disabled,title:el.title,associated:el.control?.id==="label-target",role:el.getAttribute("role"),name:el.getAttribute("aria-label"),busy:el.getAttribute("aria-busy")})));
   facts.text=await root.evaluate(composedText);facts.injectedChildren=await root.locator("b").count();
   facts.rows=await root.locator(".skeleton__row").count();facts.icons=await root.locator("svg[data-fsds-icon]").evaluateAll(es=>es.map(e=>e.getAttribute("data-fsds-icon")));
   if(c.component==="Badge"){
    const muted=page.locator("#badge-muted");
    const glyph=root.locator(".badge__icon svg[data-fsds-icon]");
    facts.svgVisible=await glyph.isVisible();
    const box=await glyph.boundingBox();
    facts.svgBox=box&&{width:box.width,height:box.height};
    facts.iconHidden=await root.locator(".badge__icon").getAttribute("aria-hidden");
    facts.images=await root.getByRole("img").count();
    facts.labelSnapshot=await root.ariaSnapshot();
    facts.accessibleText=facts.labelSnapshot.match(/^\s*- text: (.+)$/m)?.[1];
    facts.mutedText=await muted.evaluate(composedText);
    facts.mutedVisible=await muted.locator(".badge").evaluate(el=>{
      const box=el.getBoundingClientRect();
      return el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && box.width>0 && box.height>0;
    });
    facts.mutedSnapshot=await muted.ariaSnapshot();
    facts.mutedAccessibleText=facts.mutedSnapshot.match(/^\s*- text: (.+)$/m)?.[1];
    facts.mutedIcons=await muted.locator("svg").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("data-fsds-icon")));
    for(const [intent,example] of [["success",root],["danger",muted]]){
     const colors=await example.locator(".badge").evaluate((badge,intent)=>{
      const reference=document.createElement("span");
      reference.style.backgroundColor="var(--fsds-semantic-color-background-"+intent+"-subtle)";
      document.body.append(reference);
      try{return {background:getComputedStyle(badge).backgroundColor,token:getComputedStyle(reference).backgroundColor}}
      finally{reference.remove()}
     },intent);
     facts[intent+"Background"]=colors.background;
     facts[intent+"Token"]=colors.token;
    }
    await capture?.("Badge","status");
   }
   if(["ShowMore","Truncate"].includes(c.component)){const button=root.getByRole("button");facts.text=await root.locator(c.component==="ShowMore"?".show-more__content":".truncate__content").evaluate(composedText);facts.expanded=[await button.getAttribute("aria-expanded")];facts.labels=[(await button.innerText()).trim()];facts.lines=await root.locator(c.component==="ShowMore"?".show-more__content":".truncate__content").evaluate(el=>Number(getComputedStyle(el).getPropertyValue(el.classList.contains("show-more__content")?"--fsds-show-more-content-max-lines":"--fsds-truncate-content-lines")));await button.click();await expect(button).toHaveAttribute("aria-expanded","true",{timeout:10000});facts.expanded.push(await button.getAttribute("aria-expanded"));facts.labels.push((await button.innerText()).trim());await button.click();await expect(button).toHaveAttribute("aria-expanded","false",{timeout:10000});facts.expanded.push(await button.getAttribute("aria-expanded"));facts.labels.push((await button.innerText()).trim())}
   if(c.component==="Icon"){facts.svgVisible=await root.locator("svg").isVisible();facts.visualOpacity=await root.locator("svg").evaluate(el=>{let opacity=1;for(let node=el;node;node=node.parentElement??node.getRootNode()?.host)opacity*=Number(getComputedStyle(node).opacity);return opacity});facts.images=await root.getByRole("img").count();facts.svgBox=await root.locator("svg").boundingBox()??{width:0,height:0};const cdp=await page.context().newCDPSession(page);const {nodes}=await cdp.send("Accessibility.getFullAXTree");facts.exposedLabelCount=nodes.filter(n=>!n.ignored&&n.name?.value===c.props.ariaLabel).length;await cdp.detach();await capture?.("Icon","decorative")}
   if(c.component==="Details"){const el=root.locator("details"),summary=el.locator("summary");facts.summary=(await summary.innerText()).trim();facts.states=[await el.evaluate(e=>e.open)];await summary.click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));facts.states.push(await el.evaluate(e=>e.open));await summary.focus();await page.keyboard.press("Space");await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));facts.states.push(await el.evaluate(e=>e.open))}
   if(c.component==="Button"){await root.locator("button").click({force:true});facts.actions=await page.evaluate(()=>window.__contentActions)}
  }catch(error){facts.probeError=error.stack??String(error)}
 }
 return results;
}
