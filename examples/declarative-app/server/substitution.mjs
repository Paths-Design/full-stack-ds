import { chromium, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { readFileSync, renameSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { workspace } from "./account.mjs";
import { serve } from "./http.mjs";
import { discover } from "../routes.mjs";

const require = createRequire(import.meta.url);
const axe = createRequire(require.resolve("vitest-axe")).resolve("axe-core/axe.min.js");
const out = process.env.TRAILBOOK_CAPTURE;
if (!out) throw Error("Set TRAILBOOK_CAPTURE");
const browser = await chromium.launch();
const failures = [];
const input = discover();
Object.assign(input.app.layout,{padding:13,gap:19,radius:25,controlRadius:5,headline:60,body:32,caption:28});
Object.assign(input.app.themes.day,{paper:"#EFE8FF",surface:"#FFFFFF",accent:"#492486",contrast:"#FFFFFF",ink:"#230B40",muted:"#503466"});
Object.assign(input.app.themes.night,{paper:"#160A21",surface:"#301848",accent:"#F3D4FF",contrast:"#180622",ink:"#FFEFFF",muted:"#DAC4FF"});
const name = "Fern Hollow · Upper Cascade Ridge and Observation Point";
input.app.items.find(x=>x.id==="fern").name=name;
const space = workspace();
const token = space.issue(input.records.account.name);
const native = async (page,url,label,width,expected) => {
  const {stdout}=await promisify(execFile)("dist/Trailbook.app/Contents/MacOS/Trailbook",["--server-smoke",url],
    {timeout:20000,env:{...process.env,TRAILBOOK_SESSION:token,TRAILBOOK_WIDTH:String(width)}});
  expect(JSON.stringify(JSON.parse(stdout.trim().split("\n").at(-1)))).toContain(expected);
  const path = out+"/native-"+label+".png";
  renameSync(out+"/native-server.png",path);
  const palette=input.app.themes[new URL(url).searchParams.get("theme")??"day"];
  const result=await page.evaluate(async ([base64,colors])=>{
    const img=new Image();
    img.src="data:image/png;base64,"+base64;
    await img.decode();
    const c=document.createElement("canvas");
    c.width=img.width;
    c.height=img.height;
    const ctx=c.getContext("2d");
    ctx.drawImage(img,0,0);
    const data=ctx.getImageData(0,0,c.width,c.height).data;
    const counts=colors.map(hex=>{
      let n=0;
      const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
      for(let i=0;i<data.length;i+=4) if(Math.abs(data[i]-r)+Math.abs(data[i+1]-g)+Math.abs(data[i+2]-b)<9)n++;
      return n;
    });
    return {counts,width:c.width,height:c.height};
  },[readFileSync(path).toString("base64"),[palette.paper,palette.surface,palette.accent]]);
  console.log(label,stdout.split("\n")[0],result);
  if (!result.counts.every(n=>n>100) || !stdout.includes("("+width+".0,")) failures.push([label,result]);
};
try {
  for (const target of ["vue","svelte"]) {
    const server=await serve({target,space,input});
    try {
      const page=await browser.newPage({extraHTTPHeaders:{authorization:"Bearer "+token},reducedMotion:"reduce"});
      for(const mode of ["day","night"]) for (const width of [320,640,1024]) {
        const label=mode+"-"+width;
        const url=server.url+"/hikes/fern/trips/new?theme="+mode;
        await page.setViewportSize({width,height:840});
        await page.goto(url);
        await expect(page.locator("h1")).toHaveText(name);
        await page.screenshot({path:out+"/"+target+"-"+label+".png",fullPage:true});
        await page.addScriptTag({path:axe});
        const values=await page.evaluate(async()=>{
          const style=selector=>getComputedStyle(document.querySelector(selector));
          const button=style("[data-save] button");
          const violations=(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
          return {overflow:document.documentElement.scrollWidth-innerWidth,headline:style("h1").fontSize,
            body:style("p.text--body.text--md").fontSize,gap:style("section").gap,radius:style(".trail-sheet").borderRadius,
            control:button.borderRadius,background:button.backgroundColor,padding:style(".trail-sheet").padding,violations};
        });
        console.log(target,label,JSON.stringify(values));
        const expected={overflow:0,headline:"60px",body:"32px",gap:"19px",radius:"25px",control:"5px",
          background:mode==="day"?"rgb(73, 36, 134)":"rgb(243, 212, 255)",padding:"13px",violations:[]};
        if(JSON.stringify(values)!==JSON.stringify(expected)) failures.push([target,label,values]);
        if(target==="vue" && width<=640) await native(page,url,label,width,name);
      }
      const create=async (url,values)=>{
        const version=(await page.request.get(url)).headers()["x-trail-version"];
        const response=await page.request.post(url,{data:{version,values}});
        expect(response.status()).toBe(200);
        return server.url+(await response.json()).location;
      };
      const list=await create(server.url+"/hikes/fern/trips/new",{date:"2027-05-01",meeting:"Bridge",packed:false})+"/items";
      await create(list+"/new",{item:"Water",ready:true});
      await create(list+"/new",{item:"Lunch",ready:false});
      await page.goto(list);
      console.log(target,await page.locator("body").ariaSnapshot());
      await expect(page.getByRole("progressbar",{name:"Items packed · 1 / 2"})).toHaveAttribute("aria-valuenow","50");
      await page.screenshot({path:out+"/"+target+"-progress.png",fullPage:true});
      if (target==="vue") await native(page,list,"progress",640,"Items packed · 1 / 2");
    } finally { await server.close(); }
  }
  expect(failures).toEqual([]);
} finally { await browser.close(); }
