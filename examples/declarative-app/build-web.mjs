import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { buildDocument } from "./check.mjs";

export async function buildWeb(filename, plugins = [], starters) {
  const { bytes, digest } = buildDocument(starters);
  const [bundle] = await build({
    configFile: false, plugins,
    define: { __APP_DOCUMENT__: JSON.stringify(bytes.toString("base64")), "process.env.NODE_ENV": '"production"' },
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
  <script>${script.code.replace(/<\/script/gi, match => "<\\/" + match.slice(2))}</script></body></html>`;
  mkdirSync("../dist", { recursive: true });
  writeFileSync("../dist/" + filename, html);
  console.log(filename, digest);
}
