import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";

// The package ships .svelte source, so each consumer compiles it with the esrap
// version their install resolves. Some supported pairs print a parameter's `?`
// after removing its type, which is not JavaScript.
const root = path.resolve(import.meta.dirname, "../..");
const components = readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".svelte") && !file.includes("__tests__"));

function optionalParameters(source: string): string[] {
  const found: string[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const { type, params } = node as { type?: string; params?: { optional?: boolean; name?: string }[] };
    if (type === "FunctionDeclaration" || type === "FunctionExpression" || type === "ArrowFunctionExpression") {
      for (const param of params ?? []) if (param.optional) found.push(param.name ?? "pattern");
    }
    Object.values(node).forEach(visit);
  };
  const { instance, module, fragment } = parse(source, { modern: true });
  visit([instance?.content, module?.content, fragment]);
  return found;
}

describe("shipped Svelte source", () => {
  it("detects optional parameters without confusing types or defaults", () => {
    expect(optionalParameters('<script lang="ts">function f(a: string, b?: string) { return [a, b]; }</script>')).toEqual(["b"]);
    expect(optionalParameters('<script lang="ts">const f = (a?: string) => a;</script>')).toEqual(["a"]);
    expect(optionalParameters(
      '<script lang="ts">let g: (a?: string) => void; interface P { h?: string } function f(b: string | undefined = undefined) { return b; }</script>',
    )).toEqual([]);
  });

  it("declares no optional parameter in any component", () => {
    expect(components.length).toBeGreaterThan(55);
    const offenders = components.flatMap((file) =>
      optionalParameters(readFileSync(path.join(root, file), "utf8")).map((name) => `${file}: ${name}`));
    expect(offenders).toEqual([]);
  });
});
