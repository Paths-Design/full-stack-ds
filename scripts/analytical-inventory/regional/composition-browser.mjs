import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { isDeepStrictEqual as same } from "node:util";
import ts from "typescript";

const [source,dir]=process.argv.slice(2);
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const bytes=readFileSync(source), report=JSON.parse(bytes);
const plan=readFileSync(new URL("./composition.json",import.meta.url));
assert.equal(hash(plan),"f6bdb77f8b90bc02aabbbc84b1ec9389606ba7cdfba22cce9c9c7d4406d28f03");
assert.equal(report.digest,hash(plan));
assert.deepEqual(report.failures,[]);
const git=(...args)=>execFileSync("git",args,{encoding:"utf8"}).trim();
assert.equal(git("rev-parse","HEAD"),report.revision);
assert.equal(report.changes,"");
const spec=JSON.parse(plan);
const renderer=readFileSync(new URL("./interval-render.ts",import.meta.url),"utf8");
const js=ts.transpileModule(renderer,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const result={revision:report.revision,changes:git("status","--short"),report:hash(bytes),renderer:hash(renderer),captures:{},controls:{},failures:[]};
const check=(name,ok)=>{if(!ok)result.failures.push(name);};
mkdirSync(dir);
const browser=await chromium.launch({headless:true});
try {
  result.browser=browser.version();
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.on("pageerror",error=>result.failures.push(error.message));
  await page.setContent(`<!doctype html><html lang="en"><title>Snapshot comparison</title><style>
  body{font:15px system-ui;color:#132d36;background:#eff4f4;padding:28px;margin:0}
  main{display:grid;grid-template-columns:1fr 1fr;gap:20px}
  section{background:white;padding:22px;border-radius:12px}
  h1{font-size:26px;margin:0 0 20px}h2{margin:0 0 16px;color:#066156}
  figure{margin:0 0 24px}figcaption,caption{font-weight:600;text-align:left;margin-bottom:14px}
  .plot{margin:28px 0 34px 34px;outline:1px solid #bcc9d1;background:#f7faf9}
  .tick,.level{position:absolute;font-size:13px}
  .tick{top:calc(100% + 4px);transform:translateX(-50%)}.level{right:calc(100% + 8px);transform:translateY(50%)}
  .plot div{background:#09685e}.plot div:nth-child(even){background:#387bb3}
  ul{padding:0;list-style:none;line-height:1.6}
  table{border-collapse:collapse;font-size:13px;width:100%}td,th{border-bottom:1px solid #ddd;text-align:left;padding:10px 4px}
  tr:focus{outline:2px solid #387bb3}
  </style><h1>Inventory distributions</h1><p id="loss"></p><main></main></html>`);
  await page.addScriptTag({type:"module",content:js+"\nwindow.renderIntervals=renderIntervals;"});
  await page.waitForFunction(()=>typeof window.renderIntervals==="function");
  // Present the two selected peers together only when every partition agrees.
  async function show(outputs){
    await page.evaluate(peers=>{
      const main=document.querySelector("main");
      main.replaceChildren();
      const notice=document.getElementById("loss");
      notice.textContent=peers.some(p=>p.loss.includes("exact-total-change"))?
        "These intervals do not establish the exact change in total stock.":"";
      if(!peers.length)return;
      const [first]=peers;
      if(peers.some(p=>p.kind!=="facet"||p.partition!==first.partition||p.panels.length!==first.panels.length))
        throw Error("Incompatible partitions");
      first.panels.forEach(({at},i)=>{
        if(peers.some(p=>p.panels[i].at!==at))throw Error("Misaligned panel");
        const section=document.createElement("section");
        const title=document.createElement("h2");
        title.textContent=first.partition+" "+JSON.stringify(at);
        const host=document.createElement("div");
        section.append(title,host);
        main.append(section);
        window.renderIntervals(host,peers.map(p=>p.panels[i].output));
      });
    },outputs);
  }
  const capture=()=>page.evaluate(()=>[...document.querySelectorAll("main section")].map(s=>{
    const box=s.querySelector(".plot").getBoundingClientRect();
    return {
      heading:s.querySelector("h2").innerText,
      horizontal:s.querySelector("figure > div:not(.plot)").innerText,
      vertical:s.querySelector("figcaption").innerText,
      ticks:[...s.querySelectorAll(".tick")].map(t=>[t.innerText,t.getBoundingClientRect().x+t.getBoundingClientRect().width/2-box.x]),
      marks:[...s.querySelectorAll('[role="img"]')].map(mark=>{
        const r=mark.getBoundingClientRect();
        return [r.x-box.x,r.width,r.height,r.bottom-box.bottom,mark.getAttribute("aria-label")];
      }),
      visible:[...s.querySelectorAll("h2,table,tr,th,td,figure,figcaption,.plot,li,[role=img]")].every(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})),
      rows:[...s.querySelectorAll("tr")].map(tr=>[...tr.cells].map(cell=>cell.innerText)),
    };
  }));
  function matches(name,panels){
    const expected=spec[name]??spec.original;
    const ids=name==="reverseOrder"?[2,1]:name==="typedSnapshots"?[1,"1"]:[1,2];
    if(panels.length!==ids.length)return false;
    return panels.every((p,i)=>{
      const shape=expected.rectangles[i];
      const cuts=expected.cuts??[0,2,6,9];
      const rows=[["Interval","Count (locations)","Density","Members"]];
      const marks=shape.map(([x,w,h],j)=>{
        const members=expected.members[i][j];
        const range="["+cuts[j]+", "+cuts[j+1]+") items";
        const density=members.length/(cuts[j+1]-cuts[j])+" locations / items";
        rows.push([range,String(members.length),density,JSON.stringify(members)]);
        return [x,w,h,0,range+" · "+density];
      });
      return p.visible&&p.heading==="day "+JSON.stringify(ids[i])&&p.horizontal==="items · 24 px per unit"&&
        p.vertical==="locations / items · 120 px per unit"&&same(p.rows,rows)&&same(p.marks,marks)&&
        same(p.ticks,cuts.map(v=>[String(v),v*24]));
    });
  }
  for(const name of ["original","reverseOrder","typedSnapshots","unfamiliar"]){
    await show(report.cases[name].outputs);
    const panels=result.captures[name]=await capture();
    const notice=await page.locator("#loss").innerText();
    result.lossText??={};
    result.lossText[name]=notice;
    check(name+" visible loss",notice==="These intervals do not establish the exact change in total stock."&&await page.locator("#loss").isVisible());
    check(name,matches(name,panels));
    await page.screenshot({path:join(dir,name+".png"),fullPage:true});
  }
  for(const change of ["heading","scale","column"]){
    await show(report.cases.unfamiliar.outputs);
    await page.locator("section").last().evaluate((s,k)=>{
      if(k==="heading")s.querySelector("h2").textContent="day 1";
      if(k==="scale")s.querySelector(".plot div").style.height="60px";
      if(k==="column")s.querySelectorAll("th")[1].textContent="Average";
    },change);
    result.controls[change]=await capture();
    check("undetected "+change,!matches("unfamiliar",result.controls[change]));
  }
  await show([]);
  result.afterClear=await page.locator("main").innerHTML();
  check("stale panels",result.afterClear===""&&await page.locator("#loss").innerText()==="");
} finally {
  await browser.close();
  writeFileSync(join(dir,"observations.json"),JSON.stringify(result,null,2));
}
console.log(JSON.stringify({revision:result.revision,browser:result.browser,failures:result.failures,
  panels:result.captures.unfamiliar?.map(p=>[p.heading,p.marks.map(m=>m[2])])}));
if(result.failures.length)process.exitCode=1;
