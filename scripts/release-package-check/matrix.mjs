import { consumerFiles, peerCases } from "../web-release/qualification.mjs";
import { installFromRegistry, integrity } from "./registry.mjs";
import { fileURLToPath } from "node:url";
import { join, basename } from "node:path";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

export async function registryChecks({ repo, evidence, tarballs }) {
  const archives = tarballs.map(path => ({ path, bytes: readFileSync(path),
    manifest: JSON.parse(execFileSync("tar", ["-xOf", path, "package/package.json"], { encoding: "utf8" })) }));
  for (const framework of ["vue", "svelte"]) {
    const current = JSON.parse(readFileSync(join(repo, "packages/ds-" + framework + "/node_modules/" + framework + "/package.json"))).version;
    assert.ok(peerCases.some(row => row.peers[framework] === current), "Add the current " + framework + " " + current + " to the release peer matrix");
  }
  const outputs = [];
  const failures = [];
  await installFromRegistry({ archives, consumer: join(evidence, "missing-iconography"), framework: "react", peers: peerCases[0].peers, missing: true });
  for (const { framework, peers, id } of peerCases) {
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
    for (const file of consumerFiles(framework)) {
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

