// @vitest-environment node
import path from "node:path";
import { expect, it } from "vitest";
import { loadConfigFromFile } from "vite";

it("isolates nested checkout and release fixtures relative to the serving project", async () => {
  const root = path.resolve(import.meta.dirname, "../..");
  const loaded = await loadConfigFromFile({ command: "serve", mode: "development" }, path.join(root, "vite.config.ts"));
  const ignored = loaded?.config.server?.watch?.ignored;
  if (typeof ignored !== "function") throw new Error("Showcase has no project-relative watcher predicate");
  for (const rel of [
    ".caws/worktrees", ".caws/worktrees/peer/examples/settings/index.html",
    ".caws/state/release-evidence", ".caws/state/release-evidence/run/consumer/tsconfig.json",
    ".caws/state/dependency-cache", ".caws/state/dependency-cache/project-node_modules/lib/tsconfig.json",
  ]) expect(ignored(path.join(root, rel)), rel).toBe(true);
  for (const rel of [
    ".", "tsconfig.json", "index.html", "src/app.tsx", "packages/ds-react/src/index.ts",
    ".caws/specs/active.yaml", ".caws/worktrees-extra/index.html", ".caws/state/release-evidence-old/index.html",
  ]) expect(ignored(path.join(root, rel)), rel).toBe(false);
});
