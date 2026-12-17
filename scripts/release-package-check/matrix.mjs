import { installFromRegistry, integrity } from "./registry.mjs";
import { fileURLToPath } from "node:url";
import { join, basename } from "node:path";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

export async function registryChecks({ repo, evidence, tarballs }) {
  const archives = tarballs.map(path => ({ path, bytes: readFileSync(path),
    manifest: JSON.parse(execFileSync("tar", ["-xOf", path, "package/package.json"], { encoding: "utf8" })) }));
  const cases = [
    ["react", { react: "19.2.6", "react-dom": "19.2.6", "@types/react": "19.2.14", "@types/react-dom": "19.2.3" }],
    ["react", { react: "18.3.1", "react-dom": "18.3.1", "@types/react": "18.3.28", "@types/react-dom": "18.3.7" }],
    ["react", { react: "18.0.0", "react-dom": "18.0.0", "@types/react": "18.3.28", "@types/react-dom": "18.3.7" }],
    ["react", { react: "19.0.0", "react-dom": "19.0.0", "@types/react": "19.0.0", "@types/react-dom": "19.0.0" }],
    ["vue", { vue: "3.5.0" }],
    ["svelte", { svelte: "5.20.0", "@sveltejs/vite-plugin-svelte": "5.0.3", vite: "6.4.1" }],
    ["angular", { "@angular/core": "21.2.13", "@angular/common": "21.2.13", "@angular/platform-browser": "21.2.13", rxjs: "7.8.2" }],
    ["lit", { lit: "3.0.0" }],
  ];
  const currentVue = JSON.parse(readFileSync(join(repo, "packages/ds-vue/node_modules/vue/package.json"))).version;
  if (currentVue !== "3.5.0") cases.push(["vue", { vue: currentVue }]);
  const currentSvelte = JSON.parse(readFileSync(join(repo, "packages/ds-svelte/node_modules/svelte/package.json"))).version;
  if (currentSvelte !== "5.20.0") cases.push(["svelte", { svelte: currentSvelte, "@sveltejs/vite-plugin-svelte": "7.1.2", vite: "8.0.13" }]);
  const outputs = [];
  const failures = [];
  await installFromRegistry({ archives, consumer: join(evidence, "missing-iconography"), framework: "react", peers: cases[0][1], missing: true });
  for (const [framework, peers] of cases) {
    const id = framework + "-" + Object.values(peers)[0];
    const consumer = join(evidence, id);
    try {
      await installFromRegistry({ archives, consumer, framework, peers });
      // Different Vite/compiler versions must not share native plugin state.
      execFileSync(process.execPath, [fileURLToPath(new URL("./consumer.mjs", import.meta.url)), consumer, framework], { cwd: repo, stdio: "inherit" });
      outputs.push({ id, consumer, framework });
      console.log("Registry consumer passed", id);
    } catch (error) {
      failures.push(error);
      console.error(id, error);
    }
  }
  if (failures.length) throw new AggregateError(failures, "Registry consumers failed");
  return { outputs, archives };
}

export function writeCandidate({ initialCommit, repo, target, outputs, archives, evidence }) {
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
  assert.equal(git("status", "--porcelain"), "", "candidate requires a clean tree");
  const commit = git("rev-parse", "HEAD");
  assert.equal(commit, initialCommit, "candidate commit changed during qualification");
  const toolchain = { node: process.versions.node, pnpm: execFileSync("pnpm", ["--version"], { encoding: "utf8" }).trim() };
  assert.equal(toolchain.pnpm, "10.14.0");
  mkdirSync(target);
  function capture(source, path) {
    const dest = join(target, path);
    copyFileSync(source, dest);
    return { path, integrity: integrity(readFileSync(dest)) };
  }
  const records = ["payloads.json", "api.json"].map(file => capture(join(evidence, file), file));
  records.push(capture(join(evidence, "missing-iconography/install.log"), "missing-iconography.log"));
  for (const { id, consumer, framework } of outputs) {
    for (const file of [...(framework === "react" ? ["ssr.html"] : []), "install.log", "peer-types.json", "package-lock.json", "browser-" + framework + ".json", "browser-" + framework + ".png"]) {
      records.push(capture(join(consumer, file), id + "-" + file));
    }
  }
  const packages = archives.map(({ manifest, path, bytes }) => {
    const archive = basename(path);
    const hash = integrity(bytes);
    assert.equal(capture(path, archive).integrity, hash);
    return { name: manifest.name, version: manifest.version, archive, dependencies: manifest.dependencies ?? {},
      integrity: hash, qualification: { passed: true, commit, integrity: hash, evidence: records } };
  });
  writeFileSync(join(target, "candidate.json"), JSON.stringify({ schemaVersion: 1, commit, toolchain, packages }, null, 2));
}

