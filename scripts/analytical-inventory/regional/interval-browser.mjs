import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import ts from "typescript";
import { runIntervals } from "./interval-replay.mjs";

const dir=resolve(process.argv[2] ?? "tmp/projection/browser");
mkdirSync(dir,{recursive:true});
const {report,oracle}=await runIntervals(process.argv[3]);
const source=readFileSync(new URL("./interval-render.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><title>Interval observations</title>
<style>
body{background:#f3f5f5;color:#152c35;font:16px system-ui;padding:24px;margin:auto;max-width:840px}
main{background:white;padding:24px;border-radius:12px}
figure{margin:0 0 28px}figcaption,caption{font-weight:600;text-align:left;margin-bottom:16px}
.plot{outline:1px solid #bcc9d1;margin:26px 0 34px 32px;background:#f7faf9}
.tick,.level{position:absolute;font-size:13px;font-variant-numeric:tabular-nums}
.tick{top:calc(100% + 4px);transform:translateX(-50%)}.level{right:calc(100% + 8px);transform:translateY(50%)}
.tick:before{content:"";position:absolute;top:-4px;left:50%;height:4px;border-left:1px solid}
.plot div{background:#09685e}.plot div:nth-child(even){background:#387bb3}
ul{list-style:none;padding:0;line-height:1.6;font-variant-numeric:tabular-nums}
td{white-space:pre-wrap}
table{border-collapse:collapse;width:100%}td,th{padding:12px;border-bottom:1px solid #ddd;text-align:left}
tr:focus{outline:3px solid #387bb3}
</style><h1>Distribution</h1><main></main><script type="module">
import {renderIntervals} from "/renderer.js";
window.show=async name=>{
 const response=await fetch("/outputs/"+encodeURIComponent(name));
 if(!response.ok)throw Error("No output");
 renderIntervals(document.querySelector("main"),await response.json());
};
</script></html>`;
const payloads = new Map();
for(const [name,items] of Object.entries(report.scenarios)){
  for(const {quantity,output} of items.filter(i=>i.output.kind==="metric")){
    const key=name==="equalWidths"?name+(quantity==="count"?"Count":"Density"):name;
    payloads.set(key,[output,...items.filter(i=>i.output.kind==="readback").map(i=>i.output)]);
  }
}
for(const name of ["metric","readback","noExtent"])payloads.set(name,report.cases[name].outputs.map(o=>o.output));
payloads.set("missingLowerer",[report.controls.missingLowerer]);
for(const name of ["earlier","exchanged"])payloads.set(name,Object.values(report.collisions[name].outputs));
const clamped=structuredClone(payloads.get("original"));
clamped[0].bars[0].width=100_000_000;
payloads.set("clamped",clamped);
const server=createServer((req,res)=>{
  const key=req.url.slice("/outputs/".length);
  if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end(html);}
  else if(req.url==="/renderer.js"){res.setHeader("Content-Type","application/javascript");res.end(js);}
  else if(req.url.startsWith("/outputs/")&&payloads.has(key)){res.setHeader("Content-Type","application/json");res.end(JSON.stringify(payloads.get(key)));}
  else {res.statusCode=404;res.end();}
});
await new Promise((ok,fail)=>server.once("error",fail).listen(0,"127.0.0.1",ok));
let browser;
const raw={origin:report.origin,renderer:createHash("sha256").update(source).digest("hex"),captures:{},controls:{},failures:[...report.failures]};
const demand=(condition,reason)=>{if(!condition)raw.failures.push(reason);};
try {
  browser=await chromium.launch({headless:true});
  raw.version=browser.version();
  const page=await browser.newPage({viewport:{width:1024,height:780}});
  page.setDefaultTimeout(60000);
  page.on("pageerror",e=>raw.failures.push(e.message));
  await page.goto("http://127.0.0.1:"+server.address().port);
  const show=name=>page.evaluate(n=>window.show(n),name);
  // Inspect the Chromium screenshot independently of layout. This experiment
  // uses saturated mark fills against a near-neutral plotting background.
  // A transparent fill still has a layout box and passes pointer hit testing.
  async function paint(name) {
    const png=await page.locator(".plot").screenshot({scale:"css",path:join(dir,name+"-plot.png")});
    return page.evaluate(async data=>{
      const image=new Image();
      image.src="data:image/png;base64,"+data;
      await image.decode();
      const canvas=document.createElement("canvas");
      canvas.width=image.width;
      canvas.height=image.height;
      const context=canvas.getContext("2d");
      context.drawImage(image,0,0);
      const {width,height}=canvas;
      const bytes=context.getImageData(0,0,width,height).data;
      const columns=[];
      let painted=0;
      for(let x=0;x<width;x++) {
        let count=0;
        for(let y=0;y<height;y++) {
          const offset=4*(y*width+x);
          const r=bytes[offset],g=bytes[offset+1],b=bytes[offset+2];
          if(Math.max(r,g,b)-Math.min(r,g,b)>40)count++;
        }
        painted+=count;
        columns.push(count);
      }
      return {width,height,painted,columns};
    },png.toString("base64"));
  }
  const capture=async()=>({
    tree:await page.locator("main").ariaSnapshot(),
    ...await page.evaluate(()=>{
    const plot=document.querySelector(".plot");
    const bounds=plot?.getBoundingClientRect();
    return {
      tables:document.querySelectorAll("table").length,
      rowHeights:[...document.querySelectorAll("tbody tr")].map(row=>row.getBoundingClientRect().height),
      caption:document.querySelector("caption")?.innerText,
      headers:[...document.querySelectorAll("th")].map(el=>el.innerText),
      tableVisible:[...document.querySelectorAll("table,caption,tr,th,td")].every(el=>{
        const r=el.getBoundingClientRect();
        return r.width>0&&r.height>0&&el.checkVisibility({opacityProperty:true,visibilityProperty:true});
      }),
      geometry:[...document.querySelectorAll(".plot [role=img]")].map(el=>{
        const r=el.getBoundingClientRect();
        return {left:r.left-bounds.left,bottom:r.bottom-bounds.bottom,width:r.width,height:r.height,label:el.getAttribute("aria-label"),
          visible:el.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
            (r.height===0 || document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el)};
      }),
      ticks:[...document.querySelectorAll(".tick")].map(el=>[el.innerText,el.getBoundingClientRect().left+el.getBoundingClientRect().width/2-bounds.left]),
      levels:[...document.querySelectorAll(".level")].map(el=>[el.innerText,bounds.bottom-el.getBoundingClientRect().top-el.getBoundingClientRect().height/2]),
      labels:[...document.querySelectorAll("figure li")].map(el=>el.innerText),
      rows:[...document.querySelectorAll("tbody tr")].map(row=>[...row.cells].map(cell=>cell.innerText)),
      text:document.querySelector("main").innerText
    };
    })
  });
  for(const name of ["original","padded","reversedClosure","emptyInterior","equalWidthsCount","equalWidthsDensity","readback","metric","noExtent","missingLowerer"]){
    await show(name);
    const obs=raw.captures[name]=await capture();
    obs.area=obs.geometry.reduce((n,b)=>n+b.width*b.height,0);
    const domain=name.startsWith("equalWidths")?"equalWidths":["readback","metric"].includes(name)?"original":name;
    const metric=!["readback","noExtent","missingLowerer"].includes(name);
    const readback=!["metric","noExtent","missingLowerer"].includes(name);
    demand(metric?oracle.geometry(name==="metric"?"original":name,obs.geometry):!obs.geometry.length,name+" geometry");
    if(metric)demand(oracle.association(domain,name==="equalWidthsCount",obs),name+" association");
    if(metric){
      obs.paint=await paint(name);
      demand(oracle.paint(name==="metric"?"original":name,obs.paint),name+" painted columns");
    }
    demand(readback?oracle.table(domain,obs):!obs.tables&&!obs.rows.length,name+" readback");
    if(name==="missingLowerer")demand(obs.text==="metric unavailable","lost refusal");
    if(metric && readback)await page.screenshot({path:join(dir,name+".png"),fullPage:true});
    if(name==="original"||name==="readback"){
      obs.navigation=[];
      for(let i=0;i<obs.rows.length;i++){
        await page.keyboard.press("Tab");
        obs.navigation.push(await page.evaluate(()=>document.activeElement.querySelector("td")?.innerText));
      }
      demand(obs.navigation.length===3 && obs.rows.every((row,i)=>row[0]===obs.navigation[i]),name+" navigation");
    }
  }
  for(const name of ["earlier","exchanged","residue"]){
    await show(name==="residue"?"original":name);
    if(name==="residue")await page.locator("td").evaluateAll((cells,px)=>{
      for(const cell of cells)cell.style.padding=px+"px";
    },oracle.peers.residue.cellPaddingPx);
    const obs=raw.captures[name]=await capture();
    obs.paint=await paint(name);
    obs.area=obs.geometry.reduce((n,b)=>n+b.width*b.height,0);
    demand(oracle.geometry("original",obs.geometry)&&oracle.association("original",false,obs)&&
      oracle.paint("original",obs.paint),name+" lost metric");
    demand(oracle.table(name==="residue"?"original":name,obs),name+" wrong table");
    obs.navigation=[];
    for(let i=0;i<obs.rows.length;i++){
      await page.keyboard.press("Tab");
      obs.navigation.push(await page.evaluate(()=>document.activeElement.querySelector("td")?.innerText));
    }
    demand(JSON.stringify(obs.navigation)===JSON.stringify(raw.captures.original.navigation),name+" navigation");
    if(name==="residue")demand(obs.rowHeights.length===3&&obs.rowHeights.every((h,i)=>h>raw.captures.original.rowHeights[i]),"padding not realized");
    await page.screenshot({path:join(dir,name+".png"),fullPage:true});
  }
  for(const [field,value] of [["width","44px"],["bottom","8px"],["height","120px"]]){
    await show("original");
    await page.locator(".plot div").first().evaluate((el,[k,v])=>{el.style[k]=v;},[field,value]);
    const damaged=raw.controls[field]=await capture();
    if(field==="bottom"){
      damaged.paint=await paint("bottom");
      demand(oracle.paint("original",damaged.paint),"offset changed painted totals");
    }
    demand(!oracle.geometry("original",damaged.geometry)&&oracle.readback("original",damaged.rows),"undetected "+field);
  }
  await show("original");
  await page.evaluate(()=>{
    const [a,b]=document.querySelectorAll("tbody tr td:last-child");
    [a.textContent,b.textContent]=[b.textContent,a.textContent];
  });
  const swapped=raw.controls.membership=await capture();
  demand(!oracle.readback("original",swapped.rows)&&oracle.geometry("original",swapped.geometry),"undetected membership swap");
  await show("original");
  await page.evaluate(()=>{
    const [a,b]=document.querySelectorAll(".plot [role=img]");
    const old=a.getAttribute("aria-label");
    a.setAttribute("aria-label",b.getAttribute("aria-label"));
    b.setAttribute("aria-label",old);
  });
  const mislabeled=raw.controls.labels=await capture();
  demand(oracle.geometry("original",mislabeled.geometry)&&oracle.readback("original",mislabeled.rows)&&
    !oracle.association("original",false,mislabeled),"undetected label swap");
  await show("original");
  await page.locator(".level").last().evaluate(el=>{el.textContent="2";});
  const wrongScale=raw.controls.scale=await capture();
  demand(oracle.geometry("original",wrongScale.geometry)&&oracle.readback("original",wrongScale.rows)&&
    !oracle.association("original",false,wrongScale),"undetected scale mutation");
  await show("clamped");
  const failedMetric=raw.controls.clamped=await capture();
  demand(!failedMetric.geometry.length&&failedMetric.text.includes("Metric extent unavailable")&&
    oracle.table("original",failedMetric),"clamped metric failed to isolate table");
  for(const name of ["readback","clamped"]){
    await show(name);
    await page.locator("table").evaluate(el=>{el.style.display="none";});
    const hidden=raw.controls[name+"Hidden"]=await capture();
    demand(oracle.readback("original",hidden.rows)&&!oracle.table("original",hidden),"undetected hidden "+name);
  }
  await show("readback");
  await page.evaluate(()=>{
    const [,a,b]=document.querySelectorAll("th");
    [a.textContent,b.textContent]=[b.textContent,a.textContent];
  });
  const headers=raw.controls.headers=await capture();
  demand(oracle.readback("original",headers.rows)&&!oracle.table("original",headers),"undetected swapped headers");
  await show("original");
  await page.locator(".plot div").first().evaluate(el=>{el.style.backgroundColor="transparent";});
  const invisible=raw.controls.transparent=await capture();
  invisible.paint=await paint("transparent");
  demand(oracle.geometry("original",invisible.geometry)&&oracle.readback("original",invisible.rows)&&
    !oracle.paint("original",invisible.paint),"undetected transparent bar");
} catch(error) {
  raw.failures.push(String(error.stack));
} finally {
  await browser?.close();
  server.close();
  writeFileSync(join(dir,"observations.json"),JSON.stringify(raw,null,2));
}
console.log(JSON.stringify({version:raw.version,observed:Object.fromEntries(Object.entries(raw.captures).map(([k,v])=>[k,[v.area,v.rows.length]])),failures:raw.failures}));
if(raw.failures.length)process.exitCode=1;
