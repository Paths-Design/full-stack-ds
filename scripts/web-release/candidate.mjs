import { verifyQualification } from "./qualification.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";

export const packages = Object.freeze(["iconography", "tokens", "react", "vue", "svelte", "angular", "lit"]);
const frameworks = new Set(packages.slice(2));
const numeric = "(?:0|[1-9][0-9]*)";
const identifier = `(?:${numeric}|[0-9]*[A-Za-z-][0-9A-Za-z-]*)`;
const versionPattern = new RegExp(`^${numeric}\\.${numeric}\\.${numeric}(?:-${identifier}(?:\\.${identifier})*)?$`);
export const requireThat = (value, code, message) => assert.ok(value, `${code}: ${message}`);
export const integrity = bytes => `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
export function supportsReleaseNpm(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return false;
  const [major, minor] = version.split(".").map(Number);
  return major > 12 || (major === 12 && minor >= 2) || (major === 11 && minor >= 21);
}
export function publicationEnvironment(env) {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !/^(NPM_TOKEN|NODE_AUTH_TOKEN)$/i.test(key) && !/^npm_config_/i.test(key)));
}
export const safePath = path => typeof path === "string" && /^[A-Za-z0-9_./-]+$/.test(path) && !path.startsWith("/") && path.split("/").every(part => part && part !== "." && part !== "..");
export function authorizePublication(selected, digest, env) {
  requireThat(selected && env.GITHUB_ACTIONS === "true" && env.GITHUB_REF_TYPE === "tag" && env.GITHUB_REF_PROTECTED === "true" && env.GITHUB_REF_NAME === selected.tag && env.GITHUB_SHA === selected.commit && env.GITHUB_REPOSITORY === "Paths-Design/full-stack-ds", "RELEASE_AUTHORIZATION", "publication requires the exact repository and protected GitHub tag event");
  requireThat(env.FSDS_WEB_RELEASE_ENABLED === "true" && /^[a-f0-9]{64}$/.test(digest) && env.FSDS_WEB_CANDIDATE_SHA256 === digest, "RELEASE_AUTHORIZATION", "protected environment must explicitly enable the approved candidate digest");
}
export function parseTag(tag) {
  const match = /^fsds-([a-z]+)-v(.+)$/.exec(tag ?? "");
  requireThat(match && packages.includes(match[1]) && versionPattern.test(match[2]), "RELEASE_TAG", "expected an allowlisted fsds-package-vSemVer tag without build metadata");
  return { id: match[1], name: `@fsds/${match[1]}`, version: match[2], channel: match[2].includes("-") ? "next" : "latest" };
}
export function checkedFile(root, path) {
  requireThat(safePath(path), "CANDIDATE_PATH", `unsafe candidate path ${path}`);
  const base = realpathSync(root);
  let current = base;
  for (const part of path.split("/")) {
    current = join(current, part);
    requireThat(!lstatSync(current).isSymbolicLink(), "CANDIDATE_LINK", `candidate symlink ${path}`);
  }
  requireThat(lstatSync(current).isFile() && !relative(base, realpathSync(current)).startsWith(".."), "CANDIDATE_FILE", `candidate file escaped root ${path}`);
  return current;
}
function tar(args) {
  const result = spawnSync("tar", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  requireThat(result.status === 0, "CANDIDATE_ARCHIVE", result.stderr || "tar failed");
  return result.stdout;
}
export function archiveManifest(path) {
  const names = tar(["-tzf", path]).trimEnd().split("\n");
  const details = tar(["-tvzf", path]).trimEnd().split("\n");
  requireThat(names.length === details.length && new Set(names).size === names.length, "CANDIDATE_ARCHIVE", "duplicate or uninspectable archive entries");
  for (let i = 0; i < names.length; i++) {
    const name = names[i].replace(/\/$/, "");
    requireThat(name.startsWith("package/") && safePath(name) && /^[d-]/.test(details[i]), "CANDIDATE_ARCHIVE", `unsafe archive entry ${names[i]}`);
  }
  requireThat(names.includes("package/package.json"), "CANDIDATE_ARCHIVE", "archive lacks package.json");
  return JSON.parse(tar(["-xOzf", path, "package/package.json"]));
}
export function validateCandidate(candidate, root) {
  requireThat(candidate?.schemaVersion === 1 && /^[a-f0-9]{40}$/.test(candidate.commit), "CANDIDATE_SCHEMA", "schema or commit invalid");
  const node = candidate.toolchain?.node?.split(".").map(Number);
  requireThat(/^\d+\.\d+\.\d+$/.test(candidate.toolchain?.node) && (node[0] > 22 || (node[0] === 22 && node[1] >= 19)) && candidate.toolchain.pnpm === "10.14.0", "CANDIDATE_TOOLCHAIN", "expected Node >=22.19.0 and pnpm 10.14.0");
  requireThat(Array.isArray(candidate.packages) && candidate.packages.length === packages.length, "CANDIDATE_PACKAGES", "expected all seven web packages");
  assert.deepEqual(candidate.packages.map(row => row.name).sort(), packages.map(id => `@fsds/${id}`).sort(), "CANDIDATE_PACKAGES: unexpected or duplicate packages");
  const rows = new Map(candidate.packages.map(row => [row.name, row]));
  const archives = new Set();
  for (const row of candidate.packages) {
    const id = row.name.slice(6);
    requireThat(versionPattern.test(row.version) && safePath(row.archive) && row.archive.endsWith(".tgz") && !archives.has(row.archive), "CANDIDATE_PACKAGE", `invalid identity or archive for ${row.name}`);
    archives.add(row.archive);
    const path = checkedFile(root, row.archive);
    requireThat(integrity(readFileSync(path)) === row.integrity, "CANDIDATE_INTEGRITY", `archive digest differs for ${row.name}`);
    const manifest = archiveManifest(path);
    requireThat(manifest.name === row.name && manifest.version === row.version && !manifest.private, "CANDIDATE_IDENTITY", `archive identity differs for ${row.name}`);
    const expected = frameworks.has(id) ? { "@fsds/iconography": rows.get("@fsds/iconography").version } : {};
    assert.deepEqual(row.dependencies, expected, `CANDIDATE_DEPENDENCIES: unexpected release graph for ${row.name}`);
    assert.deepEqual(manifest.dependencies ?? {}, expected, `CANDIDATE_DEPENDENCIES: archive dependency mismatch for ${row.name}`);
    requireThat(Object.keys(manifest.optionalDependencies ?? {}).length === 0, "CANDIDATE_DEPENDENCIES", "optional runtime dependencies require a revised release contract");
    for (const field of ["dependencies", "optionalDependencies", "peerDependencies", "devDependencies"]) {
      for (const [name, version] of Object.entries(manifest[field] ?? {})) {
        requireThat(typeof version === "string" && !/^(?:workspace|link|file):/.test(version.trim()) && (!name.startsWith("@fsds/") || Object.hasOwn(expected, name)), "CANDIDATE_DEPENDENCIES", `unauthorized ${field}.${name}`);
      }
    }
    const proof = row.qualification;
    requireThat(proof?.passed === true && proof.commit === candidate.commit && proof.integrity === row.integrity && proof.evidence?.length > 0, "CANDIDATE_QUALIFICATION", `qualification not bound to ${row.name} archive`);
    assert.deepEqual(proof.evidence, candidate.packages[0].qualification.evidence,
      "CANDIDATE_EVIDENCE: all packages must reference the same cohort results");
  }
  const records = new Map();
  for (const { path, integrity: expected } of candidate.packages[0].qualification.evidence) {
    requireThat(!records.has(path), "CANDIDATE_EVIDENCE", "duplicate record " + path);
    const bytes = readFileSync(checkedFile(root, path));
    requireThat(integrity(bytes) === expected, "CANDIDATE_EVIDENCE", "changed record " + path);
    records.set(path, bytes);
  }
  verifyQualification(candidate, records);
  return candidate;
}
export function readCandidate(path) {
  return validateCandidate(JSON.parse(readFileSync(path, "utf8")), dirname(resolve(path)));
}
export function selectRelease(candidate, tag, context) {
  const selected = parseTag(tag);
  requireThat(context.refType === "tag" && context.commit === candidate.commit && context.tagCommit === candidate.commit && context.onMain === true, "RELEASE_CONTEXT", "tag must identify the qualified main commit");
  const row = candidate.packages.find(item => item.name === selected.name);
  requireThat(row?.version === selected.version && context.sourceManifest.name === row.name && context.sourceManifest.version === row.version, "RELEASE_VERSION", "tag, source manifest and candidate must match");
  requireThat(typeof context.notes === "string" && context.notes.trim().length > 0, "RELEASE_CHANGELOG", "versioned release notes missing");
  const dependencyIntegrities = Object.fromEntries(Object.keys(row.dependencies).map(name => [name, candidate.packages.find(item => item.name === name).integrity]));
  return { ...row, ...selected, tag, commit: candidate.commit, notes: context.notes, dependencyIntegrities };
}
