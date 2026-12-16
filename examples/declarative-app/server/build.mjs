import { registry } from "../composition.mjs";
import { build } from "vite";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { svelte } from "../svelte/plugins.mjs";

const output = fileURLToPath(new URL("../dist/", import.meta.url));
for (const name of ["vue", "svelte"]) {
  const root = fileURLToPath(new URL("../" + name + "/", import.meta.url));
  const config = () => ({ root, configFile: false, logLevel: "warn", plugins: name === "svelte" ? [svelte()] : [] });
  await build({
    ...config(), ssr: { noExternal: true },
    build: { ssr: root + "server.mjs", outDir: output, emptyOutDir: false,
      rollupOptions: { output: { entryFileNames: name + "-server.mjs", inlineDynamicImports: true } } },
  });
  const [client] = await build({
    ...config(),
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, lib: { entry: root + "hydrate.js", formats: ["iife"], name: "ActivateFields" } },
  });
  if (client.output.length !== 2) throw Error("Expected one script and one stylesheet");
  for (const item of client.output) {
    if (item.type === "chunk") writeFileSync(output + name + "-client.js", item.code);
    else if (item.fileName.endsWith(".css")) writeFileSync(output + name + "-server.css", item.source);
    else throw Error("Unexpected client asset");
  }
}

writeFileSync(output + "composition.json",JSON.stringify(registry));
for (const name of ["vue","svelte"]) {
  const root = fileURLToPath(new URL("../"+name+"/",import.meta.url));
  const [client] = await build({
    root, configFile:false, logLevel:"error", plugins:name==="svelte" ? [svelte()] : [],
    define:{"process.env.NODE_ENV":"'production'"},
    build:{write:false,lib:{entry:root+"feedback.js",formats:["es"]}}
  });
  if (client.output.length !== 1 || client.output[0].type !== "chunk") throw Error("Unexpected feedback bundle");
  writeFileSync(output+name+"-feedback.js",client.output[0].code);
}
