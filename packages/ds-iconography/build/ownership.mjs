import { createHash } from "node:crypto";

/** Fingerprints the complete authored geometry while excluding names and provenance. */
export function geometryFingerprint(data) {
  const geometry = Object.fromEntries(Object.entries(data.variants ?? {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([size, variant]) => [size, { viewBox: variant.viewBox, paths: variant.paths }]));
  return "sha256:" + createHash("sha256").update(JSON.stringify(geometry)).digest("hex");
}

/** Admission binds repository declarations to specific geometry. It does not infer authorship. */
export function validateOwnership(contracts, inventory) {
  const issues = [];
  const fail = (file, message) => issues.push({ file, message: "ICON_OWNERSHIP: " + message });
  if (inventory?.schemaVersion !== 1 || !Array.isArray(inventory.icons)) {
    fail("ownership.json", "unsupported or missing inventory");
    return issues;
  }
  const admitted = new Map();
  for (const row of inventory.icons) {
    if (!row || typeof row.name !== "string" || admitted.has(row.name) ||
        row.license !== "repo-owned" || !["repo-authored", "src/assets/placeholder.svg"].includes(row.source) ||
        typeof row.contract !== "string" || !/^icons\/[A-Za-z]+\/[A-Za-z]+\.icon\.json$/.test(row.contract) ||
        !/^sha256:[a-f0-9]{64}$/.test(row.geometry) || !Array.isArray(row.aliases)) {
      fail("ownership.json", "invalid or duplicate admission row");
      continue;
    }
    admitted.set(row.name, row);
  }
  const seen = new Set();
  const keys = new Map();
  for (const { data, relPath } of contracts) {
    const row = admitted.get(data.name);
    seen.add(data.name);
    if (!row) fail(relPath, "icon has no admission record");
    else {
      if (relPath.replaceAll("\\", "/") !== row.contract) fail(relPath, "contract path differs from admission");
      if (!data.provenance || data.provenance.source !== row.source || data.provenance.license !== row.license) {
        fail(relPath, "source and license must match the repository ownership declaration");
      }
      if (geometryFingerprint(data) !== row.geometry) fail(relPath, "geometry changed and needs a new admission decision");
      if (JSON.stringify(data.aliases ?? []) !== JSON.stringify(row.aliases)) fail(relPath, "aliases differ from admission");
    }
    for (const key of [data.name, ...(Array.isArray(data.aliases) ? data.aliases : [])]) {
      if (typeof key !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key)) fail(relPath, "invalid canonical name or alias");
      if (keys.has(key)) fail(relPath, `name or alias ${key} collides with ${keys.get(key)}`);
      else keys.set(key, relPath);
    }
  }
  for (const name of admitted.keys()) if (!seen.has(name)) fail("ownership.json", `admitted icon ${name} is missing`);
  return issues;
}
