// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../packages/ds-unity/", import.meta.url));

// The Editor generates missing sidecars on import. Inspect the distribution
// inputs so a previously opened project cannot silently repair the fixture.
function identityErrors(files: Map<string, string>) {
  const assets = new Set<string>();
  const owners = new Map<string, string>();
  const errors: string[] = [];
  for (const name of files.keys()) {
    if (name.endsWith(".meta")) continue;
    const parts = name.split("/");
    // Samples~ is a package container. Its contents import into Assets.
    for (let i = parts[0] === "Samples~" ? 2 : 1; i <= parts.length; i++) {
      assets.add(parts.slice(0, i).join("/"));
    }
  }
  for (const asset of assets) {
    const meta = files.get(asset + ".meta");
    if (meta === undefined) {
      errors.push("missing " + asset + ".meta");
      continue;
    }
    const ids = [...meta.matchAll(/^guid: (.*)$/gm)].map(match => match[1]);
    const id = ids[0];
    if (ids.length !== 1 || !id || !/^[a-f0-9]{32}$/.test(id) || /^0+$/.test(id)) {
      errors.push("invalid GUID " + asset);
      continue;
    }
    const prior = owners.get(id);
    if (prior) errors.push("duplicate GUID " + prior + " and " + asset);
    owners.set(id, asset);
    if (/^folderAsset: yes$/m.test(meta) !== !files.has(asset)) errors.push("wrong folder flag " + asset);
  }
  return errors;
}

describe("Unity package identities", () => {
  it("ships unique GUIDs for imported assets and their directories", () => {
    const names = execFileSync("git", ["ls-files", "-z", "--", "."], { cwd: root, encoding: "utf8" })
      .split("\0").filter(name => name && !name.split("/").some(part =>
        (part.endsWith("~") && part !== "Samples~") || part.startsWith(".")));
    expect(names).toContain("Runtime/Components/Input/Input.cs");
    const files = new Map(names.map(name => [name, name.endsWith(".meta") ? readFileSync(root + name, "utf8") : ""]));
    expect(identityErrors(files)).toEqual([]);
  });

  it("rejects missing, malformed and shared identities including folders", () => {
    const a = "guid: " + "a".repeat(32);
    const b = "guid: " + "b".repeat(32);
    const files = new Map([["Runtime/Input.cs", ""]]);
    expect(identityErrors(files)).toEqual(["missing Runtime.meta", "missing Runtime/Input.cs.meta"]);
    files.set("Runtime.meta", a + "\nfolderAsset: yes");
    expect(identityErrors(files)).toEqual(["missing Runtime/Input.cs.meta"]);
    files.set("Runtime/Input.cs.meta", a);
    expect(identityErrors(files)).toEqual(["duplicate GUID Runtime and Runtime/Input.cs"]);
    for (const invalid of ["", "guid: " + "0".repeat(32), b + "\n" + a, "guid: short"]) {
      files.set("Runtime/Input.cs.meta", invalid);
      expect(identityErrors(files)).toEqual(["invalid GUID Runtime/Input.cs"]);
    }
    files.set("Runtime/Input.cs.meta", b + "\nfolderAsset: yes");
    expect(identityErrors(files)).toEqual(["wrong folder flag Runtime/Input.cs"]);
    files.set("Runtime/Input.cs.meta", b);
    expect(identityErrors(files)).toEqual([]);
  });
});
