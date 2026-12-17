import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";

export function integrity(bytes) {
  return "sha512-" + createHash("sha512").update(bytes).digest("base64");
}

// Loopback only. No upstream proxy or fallback for the release scope.
export async function installFromRegistry({ archives, consumer, framework, peers, missing = false }) {
  const requests = [];
  const scope = archives[0].manifest.name.split("/")[0];
  const registry = createServer((req, res) => {
    const path = decodeURIComponent(req.url.slice(1));
    const row = archives.find(({ manifest }) => manifest.name === path || path === manifest.name + "/archive.tgz");
    const found = row && req.method === "GET" && !(missing && row.manifest.name === scope + "/iconography");
    requests.push([path, found ? 200 : 404]);
    if (!found) return res.writeHead(404).end('{"error":"not found"}');
    const { manifest, bytes } = row;
    if (path.endsWith("/archive.tgz")) return res.writeHead(200, { "Content-Type": "application/octet-stream" }).end(bytes);
    const dist = { tarball: url + manifest.name + "/archive.tgz", integrity: integrity(bytes) };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ name: manifest.name, "dist-tags": { latest: manifest.version },
      versions: { [manifest.version]: { ...manifest, dist } } }));
  });
  mkdirSync(consumer);
  registry.listen(0, "127.0.0.1");
  await once(registry, "listening");
  const url = "http://127.0.0.1:" + registry.address().port + "/";
  try {
    const dependencies = { ...peers };
    for (const id of [framework, "tokens"]) {
      const name = scope + "/" + id;
      dependencies[name] = archives.find(a => a.manifest.name === name).manifest.version;
    }
    writeFileSync(join(consumer, "package.json"), JSON.stringify({ private: true, type: "module", dependencies }));
    writeFileSync(join(consumer, ".npmrc"), scope + ":registry=" + url + "\n");
    const args = ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--strict-peer-deps",
      "--fetch-retries=1", "--cache", join(consumer, "cache")];
    const child = spawn("npm", args, { cwd: consumer, env: { PATH: process.env.PATH, HOME: consumer } });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", data => { output += data; });
    const [status] = await once(child, "close");
    writeFileSync(join(consumer, "install.log"), JSON.stringify({ args, status, requests }) + "\n" + output);
    if (missing) {
      assert.ok(status > 0 && requests.some(([name, code]) => name === scope + "/iconography" && code === 404), output);
      assert.match(output, /E404/);
      assert.ok(output.includes(scope + "/iconography"), output);
      return;
    }
    assert.equal(status, 0, output);
    const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json")));
    for (const id of [framework, "tokens", "iconography"]) {
      const name = scope + "/" + id;
      const row = archives.find(a => a.manifest.name === name);
      const installed = lock.packages["node_modules/" + name];
      assert.equal(installed.resolved, url + name + "/archive.tgz");
      assert.equal(installed.integrity, integrity(row.bytes));
      assert.equal(installed.version, row.manifest.version);
      const dir = join(consumer, "node_modules", name);
      assert.equal(realpathSync(dir), dir);
    }
  } finally {
    registry.close();
  }
}
