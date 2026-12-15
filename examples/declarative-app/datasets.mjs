import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const directory = resolve("dist/test-data");
mkdirSync(directory, { recursive: true });
const alternate = ["west", "east"].map(id => ({
  id, name: "Raven’s Bluff", level: "Steady", distance: "7 km", gain: "240 m",
  duration: "2 hours", area: "Alder & Pine",
  description: id + " approach · {{literal}} </script><script>throw 1</script>",
}));

function exercise(data) {
  const env = { ...process.env };
  delete env.TRAILBOOK_DATA;
  if (data) {
    if (env.TRAILBOOK_CAPTURE) {
      env.TRAILBOOK_CAPTURE = resolve(env.TRAILBOOK_CAPTURE, data.length ? "alternate" : "empty");
      mkdirSync(env.TRAILBOOK_CAPTURE, { recursive: true });
    }
    env.TRAILBOOK_DATA = resolve(directory, "items.json");
    writeFileSync(env.TRAILBOOK_DATA, JSON.stringify(data));
  }
  const options = { stdio: "inherit", env };
  execFileSync("node", ["build.mjs"], { ...options, cwd: "vue" });
  execFileSync("node", ["build.mjs"], { ...options, cwd: "svelte" });
  execFileSync("bash", ["swift/build.sh"], options);
  execFileSync("node", ["browser.mjs"], options);
}

try {
  exercise(alternate);
  exercise([]);
} finally {
  exercise();
}
