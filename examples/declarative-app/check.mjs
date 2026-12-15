import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { compile } from "./validate.mjs";

export function buildDocument() {
  const source = JSON.parse(readFileSync(new URL("./app.json", import.meta.url)));
  if (process.env.TRAILBOOK_DATA) {
    source.items = JSON.parse(readFileSync(process.env.TRAILBOOK_DATA));
  }
  const app = compile(source);
  const bytes = Buffer.from(JSON.stringify(source));
  return { app, bytes, digest: createHash("sha256").update(bytes).digest("hex") };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const { bytes, digest } = buildDocument();
  if (process.argv.includes("--binary")) process.stdout.write(deflateRawSync(bytes));
  else console.log(digest);
}
