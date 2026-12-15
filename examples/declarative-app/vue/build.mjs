import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { validate } from "../validate.mjs";

const source = readFileSync(new URL("../app.json", import.meta.url));
const app = JSON.parse(source);
validate(app);
const digest = createHash("sha256").update(source).digest("hex");
const [bundle] = await build({
  configFile: false,
  define: { __APP_DOCUMENT__: JSON.stringify(app), "process.env.NODE_ENV": '"production"' },
  build: {
    write: false,
    lib: { entry: "main.js", formats: ["iife"], name: "Application" },
  },
});
const script = bundle.output.find(item => item.type === "chunk");
const css = bundle.output.find(item => item.fileName.endsWith(".css"));
if (bundle.output.length !== 2 || !script || !css) throw Error("Expected one script and stylesheet");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="source-sha256" content="${digest}">
<style>${css.source}</style></head>
<body><main id="app" tabindex="-1"></main>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
mkdirSync("../dist", { recursive: true });
writeFileSync("../dist/Trailbook.html", html);
console.log("Trailbook.html", digest);
