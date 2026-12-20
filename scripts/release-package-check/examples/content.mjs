import assert from "node:assert/strict";
export const contentCases=[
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
 if(component==="Details"){assert.equal(facts.summary,"خيارات");assert.deepEqual(facts.states,[true,false,true],"summary pointer and keyboard toggle native disclosure");assert.ok(facts.text.includes("تفاصيل إضافية"),"disclosure contains authored content")}
 if(component==="Avatar"){assert.equal(facts.role,"img");assert.equal(facts.name,"ليلى");assert.equal(facts.text,"ل","explicit initials render without image")}
 if(component==="Badge")assert.ok(facts.icons.includes("check"),"requested success status icon renders");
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
export async function measureContent(page,errors) {
 const results={};
 for(const c of contentCases){
  const facts=results[c.component]={errors};
  try{
   const root=page.locator("#"+c.id);
   const selector={Avatar:'[role="img"]',Card:'[role="group"]',Skeleton:'[role="status"]',Badge:'.badge',Stat:'.stat',Status:'.status'}[c.component]??c.tag.toLowerCase();
   Object.assign(facts,await root.locator(selector).first().evaluate(el=>({tag:el.tagName,text:el.textContent.trim(),injectedChildren:el.children.length,cite:el.getAttribute("cite"),href:el.getAttribute("href"),target:el.getAttribute("target"),disabled:el.disabled,title:el.title,associated:el.control?.id==="label-target",role:el.getAttribute("role"),name:el.getAttribute("aria-label"),busy:el.getAttribute("aria-busy")})));
   facts.text=await root.evaluate(composedText);facts.injectedChildren=await root.locator("b").count();
   facts.rows=await root.locator(".skeleton__row").count();facts.icons=await root.locator("svg[data-fsds-icon]").evaluateAll(es=>es.map(e=>e.getAttribute("data-fsds-icon")));
   if(["ShowMore","Truncate"].includes(c.component)){const button=root.getByRole("button");facts.text=await root.locator(c.component==="ShowMore"?".show-more__content":".truncate__content").evaluate(composedText);facts.expanded=[await button.getAttribute("aria-expanded")];facts.labels=[(await button.innerText()).trim()];facts.lines=await root.locator(c.component==="ShowMore"?".show-more__content":".truncate__content").evaluate(el=>Number(getComputedStyle(el).getPropertyValue(el.classList.contains("show-more__content")?"--fsds-show-more-content-max-lines":"--fsds-truncate-content-lines")));await button.click();await page.waitForFunction(el=>el.getAttribute("aria-expanded")==="true",await button.elementHandle());facts.expanded.push(await button.getAttribute("aria-expanded"));facts.labels.push((await button.innerText()).trim());await button.click();await page.waitForFunction(el=>el.getAttribute("aria-expanded")==="false",await button.elementHandle());facts.expanded.push(await button.getAttribute("aria-expanded"));facts.labels.push((await button.innerText()).trim())}
   if(c.component==="Details"){const el=root.locator("details"),summary=el.locator("summary");facts.summary=(await summary.innerText()).trim();facts.states=[await el.evaluate(e=>e.open)];await summary.click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));facts.states.push(await el.evaluate(e=>e.open));await summary.focus();await page.keyboard.press("Space");await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));facts.states.push(await el.evaluate(e=>e.open))}
   if(c.component==="Button"){await root.locator("button").click({force:true});facts.actions=await page.evaluate(()=>window.__contentActions)}
  }catch(error){facts.probeError=error.stack??String(error)}
 }
 return results;
}
