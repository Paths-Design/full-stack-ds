import { sessionPage, sessionUser, body } from "./session.mjs";
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { release } from "./resolve.mjs";
import { discover } from "../routes.mjs";

const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const dist = name => new URL("../dist/" + name, import.meta.url);

async function html(app, target, render, draftKey, live) {
  const { layout, themes, mode, artwork, pages, version, title } = app;
  const tokens = Object.entries(themes[mode]).map(([k,v]) => "--" + k + ":" + v);
  for (const [key,value] of Object.entries(layout)) tokens.push("--trail-" + key + ":" + value + "px");
  const islands = [];
  const blocks = [];
  const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(artwork[mode]);
  function prepare(node) {
    if (node["app.Panorama"]) node["app.Panorama"].src = src;
    node["fsds.Stack"]?.props.children.forEach(prepare);
  }
  prepare(pages[0].tree);
  const [header, body] = pages[0].tree["fsds.Stack"].props.children;
  // Keep the label, control and their association provider in one SSR root.
  // Only split a vertical page stack. Nested composite regions stay intact.
  const stack = body["fsds.Stack"];
  const sheet = stack?.frame === "sheet";
  const children = sheet || stack?.frame === "page" ? stack.props.children : [body];
  function hasField(node) {
    return !!node["fsds.Field"] || !!node["fsds.Stack"]?.props.children.some(hasField);
  }
  for (const [i, tree] of [header, ...children].entries()) {
    const prefix = "region-" + i;
    const interactive = hasField(tree);
    const markup = await render(tree, prefix);
    if (interactive) islands.push({ prefix, tree });
    blocks.push(interactive ? '<div data-island="' + prefix + '">' + markup + "</div>" : markup);
  }
  if (sheet) blocks.splice(1, children.length, '<div class="regions trail-sheet">' + blocks.slice(1).join("") + '</div>');
  if (live) blocks.push('<div role="status" aria-live="polite">Up to date</div><a href="/session">Account</a>');
  if (app.feedback) blocks.push('<script type="application/json" data-feedback="/assets/'+target+'-feedback.js">'+
    JSON.stringify(app.feedback).replaceAll("<","\\u003c")+"</script>");
  const state = JSON.stringify(islands).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="publication" content="${version}"><title>${escape(title)}</title>
    <link rel="stylesheet" href="/assets/${target}.css">
    <style>.regions{display:flex;flex-direction:column;gap:var(--trail-gap)}a.button{text-decoration:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}</style>
    </head><body><main data-sync="${live ? version : ""}" data-theme="${mode}" style="${tokens.join(";")}">
    <section class="regions" data-draft="${draftKey}">${blocks.join("")}</section></main>
    ${live || islands.length ? '<script type="application/json" id="islands">' + state + '</script><script type="module" src="/assets/' + target + '.js"></script>' : ""}
    </body></html>`;
}

export async function serve({ target = "vue", port = 0, input = discover(), identify = () => "", ...options } = {}) {
  if (!["vue","svelte"].includes(target)) throw Error("Unsupported renderer");
  const { render } = await import(dist(target + "-server.mjs"));
  const assets = new Map([
    ["/assets/" + target + "-feedback.js", ["text/javascript", readFileSync(dist(target + "-feedback.js"))]],
    ["/assets/" + target + ".js", ["text/javascript", readFileSync(dist(target + "-client.js"))]],
    ["/assets/" + target + ".css", ["text/css", readFileSync(dist(target + "-server.css"))]],
  ]);
  let current = await release(input, options);
  let previous;
  let pending = false;
  const secret = randomBytes(32);
  const active = new Map();
  const retiring = new Set();
  async function retire(snapshot) {
    if (!snapshot) return;
    if (active.has(snapshot)) retiring.add(snapshot);
    else await snapshot.close();
  }
  const server = createServer(async (req, res) => {
    const snapshot = current;
    active.set(snapshot, (active.get(snapshot) ?? 0) + 1);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status, type, bytes) => {
      res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
      res.end(bytes);
    };
    try {
      const { space } = options;
      const origin = "http://127.0.0.1:" + server.address().port;
      if (req.headers.host !== origin.slice(7)) return send(403, "text/plain", "Invalid host");
      if (req.method !== "GET" && (!space || req.method !== "POST")) return send(405, "text/plain", "Method not allowed");
      if (req.method === "POST" && (req.headers.origin !== origin && !(req.headers.authorization && !req.headers.origin))) {
        return send(403, "text/plain", "Wrong origin");
      }
      const [path, search] = req.url.split("?", 2);
      if (req.method === "GET" && assets.has(path)) return send(200, ...assets.get(path));
      const user = space && await sessionUser(req, space);
      if (space && path === "/session") return await sessionPage(req, res, space, user, snapshot.home, send);
      if (req.method === "POST") {
        if (req.headers["content-type"] !== "application/json") return send(415, "text/plain", "Expected JSON");
        const raw = await body(req);
        let input;
        try { input = JSON.parse(raw); } catch { return send(400,"text/plain","Malformed JSON"); }
        const result = await snapshot.save(path, user, input, () => snapshot === current);
        return send(200, "application/json", JSON.stringify(result));
      }
      const json = req.headers.accept === "application/json";
      if (json && req.headers["x-trail-schema"] !== "1") return send(406, "text/plain", "Unsupported page schema");
      const principal = user?.id ?? await identify(req);
      if (typeof principal !== "string") return send(403, "text/plain", "Access denied");
      const app = await snapshot.resolve(path, new URLSearchParams(search), principal, user);
      res.setHeader("X-Trail-Version", app.version);
      if (snapshot.privatePath(path)) res.setHeader("X-Trail-Live","1");
      if (snapshot.privatePath(path) && req.headers["if-none-match"] === '"' + app.version + '"') {
        res.writeHead(304);
        return res.end();
      }
      if (json) return send(200, "application/json", JSON.stringify(app));
      const selected = new URLSearchParams(search).get("selected");
      const draftKey = createHmac("sha256", secret).update(JSON.stringify([principal, selected, app.version])).digest("hex");
      return send(200, "text/html", await html(app, target, render, draftKey, snapshot.privatePath(path)));
    } catch (error) {
      const status = [400,401,403,404,405,409,413,415,422,502,504].includes(error.status) ? error.status : 500;
      if (status === 422 && error.field) return send(422,"application/json",JSON.stringify({field:error.field,rule:error.rule}));
      send(status, "text/plain", status === 404 ? "Page unavailable" : "Cannot load page");
    } finally {
      const count = active.get(snapshot) - 1;
      if (count) active.set(snapshot, count);
      else {
        active.delete(snapshot);
        if (retiring.delete(snapshot)) await snapshot.close();
      }
    }
  });
  await new Promise((ok, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", ok); });
  return {
    url: "http://127.0.0.1:" + server.address().port,
    get version() { return current.version; },
    async publish(input = discover()) {
      if (pending) throw Error("Publication in progress");
      pending = true;
      try {
        const next = await release(input, options);
        const retired = previous;
        previous = current;
        current = next;
        await retire(retired);
        return current.version;
      } finally { pending = false; }
    },
    rollback() {
      if (!previous || pending) throw Error("No rollback available");
      [current, previous] = [previous, current];
      return current.version;
    },
    async close() {
      await new Promise(ok => server.close(ok));
      await Promise.all([current.close(), previous?.close()]);
    },
  };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const service = await serve({ target: process.argv[2], port: Number(process.argv[3] ?? 4173) });
  console.log(service.url, service.version);
  process.on("SIGHUP", async () => {
    try { console.log("Published", await service.publish()); }
    catch (error) { console.error("Retained", service.version, error.message); }
  });
  process.on("SIGUSR2", () => {
    try { console.log("Restored", service.rollback()); }
    catch (error) { console.error(error.message); }
  });
}
