import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { allCorpusComponentNames, loadCorpusContract } from "./corpus-fixtures.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const NATIVE_ROOTS = {
  swiftui: "packages/ds-swiftui/Sources/DsSwiftUI/Components",
  compose: "packages/ds-jetpack-compose/library/src/main/kotlin/com/fullstackds/components",
} as const;

/**
 * Messages a native target emits a component for but never renders: the
 * part is not realized natively (a dismiss or close button, a search field)
 * or the element renders without the contract's accessible
 * name. Each is native-realization debt owned by the native accessibility
 * semantics slice. The ledger only shrinks: an entry whose key starts
 * resolving must be removed.
 */
const UNRENDERED = ["compose Sheet.close", "compose Toast.dismiss", "compose Toast.regionLabel", "swiftui Carousel.roleDescription", "swiftui Carousel.slidePosition", "swiftui Carousel.slideRoleDescription", "swiftui Toast.dismiss", "swiftui Toast.regionLabel"];

function committedSource(dir: string): string | null {
  if (!fs.existsSync(dir)) return null;
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => fs.readFileSync(path.join(dir, entry.name), "utf8"))
    .join("\n");
}

describe("native message reach", () => {
  it("every message of an emitted native component resolves through its catalog, or is ledgered as unrendered", () => {
    const unrendered: string[] = [];
    for (const name of allCorpusComponentNames()) {
      const messages = loadCorpusContract(name).messages ?? {};
      const keys = Object.keys(messages);
      for (const [target, root] of Object.entries(NATIVE_ROOTS)) {
        const source = committedSource(path.join(REPO_ROOT, root, name));
        if (source === null) continue;
        for (const key of keys) {
          if (!source.includes(messages[key]!.sourceProp ?? `"${name}.${key}"`)) unrendered.push(`${target} ${name}.${key}`);
        }
      }
    }
    expect(unrendered.sort()).toEqual(UNRENDERED);
  });

  it("no native source authors a message default outside a catalog lookup", () => {
    const authored: string[] = [];
    for (const name of allCorpusComponentNames()) {
      const messages = Object.values(loadCorpusContract(name).messages ?? {});
      for (const [target, root] of Object.entries(NATIVE_ROOTS)) {
        const source = committedSource(path.join(REPO_ROOT, root, name));
        if (source === null) continue;
        for (const message of messages) {
          if (message.sourceProp) continue;
          for (const line of source.split("\n")) {
            if (line.includes(`"${message.defaultMessage}"`) && !line.includes(".string(")) {
              authored.push(`${target} ${name}: ${line.trim()}`);
            }
          }
        }
      }
    }
    expect(authored).toEqual([]);
  });

  it.each(["Dialog", "Sheet"])("connects the required %s label to the SwiftUI close action", name => {
    const source = committedSource(path.join(REPO_ROOT, NATIVE_ROOTS.swiftui, name))!;
    const message = loadCorpusContract(name).messages!.close!;
    expect(message.sourceProp).toBe("closeLabel");
    expect(source).toContain("`closeLabel`: String,");
    const button = source.split("SwiftUI.Button(action: { open.set(false) }) {")[1];
    expect(button).toBeDefined();
    expect(button!.split("SwiftUI.Button(")[0]).toContain(".accessibilityLabel(SwiftUI.Text(`closeLabel`))");
  });

  it("direct native labels have no implicit catalog fallback", () => {
    const swift = committedSource(path.join(REPO_ROOT, NATIVE_ROOTS.swiftui, "Command"))!;
    const kotlin = committedSource(path.join(REPO_ROOT, NATIVE_ROOTS.compose, "Calendar"))!;
    const command = committedSource(path.join(REPO_ROOT, NATIVE_ROOTS.compose, "Command"))!;
    expect(command).toContain("placeholder: String,");
    expect(command).toContain("BasicText(text = placeholder");
    expect(swift).toContain("placeholder: String,");
    expect(swift).not.toContain('"Search..."');
    expect(kotlin).toContain("previousMonthLabel: String,");
    expect(kotlin).not.toContain('"Previous month"');
  });
});
