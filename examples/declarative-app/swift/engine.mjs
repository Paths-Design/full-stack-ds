import { build } from "vite";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

// Bundle only the repository-owned evaluator, separately from the JSON input.
const [result] = await build({
  configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: "../runtime.mjs", formats: ["iife"], name: "TrailRuntime" } },
});
const script = result.output[0].code;
const digest = createHash("sha256").update(script).digest("hex");
const path = ".build/documents/" + digest + ".js";
writeFileSync(path, script);
console.log(path);
