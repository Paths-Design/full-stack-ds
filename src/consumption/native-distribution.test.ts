import { lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// These are the subtrees a consumer can take without the repository root.
// Keep the Compose resource names scoped to avoid collisions on the classpath.
const roots = [
  "ds-godot/addons/full_stack_ds",
  "ds-gpui",
  "ds-swiftui",
  "ds-unity",
  "ds-jetpack-compose/library/src/main/resources/META-INF/full-stack-ds",
];

describe.each(roots)("standalone attribution in %s", (directory) => {
  it.each(["LICENSE", "THIRD_PARTY_NOTICES"])("carries the repository %s as a regular file", (name) => {
    const target = resolve("packages", directory, name);
    const canonical = readFileSync(resolve(name));
    expect(canonical.length).toBeGreaterThan(0);
    expect(lstatSync(target).isFile()).toBe(true);
    expect(readFileSync(target).equals(canonical), target).toBe(true);
  });
});
