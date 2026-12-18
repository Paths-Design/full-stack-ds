import { test } from "node:test";
import assert from "node:assert/strict";
import { discover, publish, match, locationFor, readSource } from "../routes.mjs";
import { release } from "./resolve.mjs";
import { serve } from "./http.mjs";
import { validateResolved } from "../runtime.mjs";

const json = { accept: "application/json", "x-trail-schema": "1" };
test("move templates by file name, route static before dynamic and reject unsafe and ambiguous paths", () => {
  const input = discover();
  const { files } = input;
  assert(!("pages" in input.app));
  assert(!("detail" in input.app));
  assert.deepEqual(publish(JSON.parse(JSON.stringify(input))).source, readSource());
  files["region/hikes/[route].json"] = files["hikes/[id].json"];
  delete files["hikes/[id].json"];
  files["region/hikes/new.json"] = files["route.json"];
  delete files["route.json"];
  const { routes } = publish(input);
  assert.equal(locationFor(routes, "trail-fern"), "/region/hikes/fern");
  assert.equal(match(routes, "/region/hikes/new").route.page.name, "route");
  assert.deepEqual(match(routes, "/region/hikes/fern").params, { route: "fern" });
  assert.throws(() => locationFor(routes, "trail-new"), /Shadowed/);
  for (const path of ["//", "/hikes/fern", "/region/hikes/%2e%2e", "/region/hikes/a/b", "/region/hikes/"]) {
    assert.equal(match(routes, path), undefined);
  }
  for (const file of ["region/hikes/new/index.json", "region/hikes/[other].json", "../bad.json", "[...slug].json"]) {
    assert.throws(() => publish({ ...input, files: { ...files, [file]: files["region/hikes/[route].json"] } }));
  }
});

test("requesting a detail calls only its registered operation, with stable identity", async t => {
  const input = discover();
  const calls = [];
  const entry = await release(input, { resource: async (...args) => {
    calls.push(args);
    return input.app.items[1];
  } });
  t.after(entry.close);
  const result = await entry.resolve("/hikes/mirror", new URLSearchParams("page=8&filter=Easy"), "reader");
  assert.deepEqual(calls, [["hikes.get", { id: "mirror" }, "reader"]]);
  assert.equal(result.pages.length, 1);
  assert.match(JSON.stringify(result), /selected=mirror/);
  assert.doesNotMatch(JSON.stringify(result), /Fern Hollow/);
  assert.throws(() => validateResolved(JSON.stringify({ ...result, schema: 2 })));
  assert.throws(() => validateResolved(JSON.stringify({ ...result, artwork: { day: "broken", night: "broken" } })));
  assert.throws(() => validateResolved(JSON.stringify(result).replace(/"href":"[^"]+"/, '"href":"//example.com"')));
  await assert.rejects(entry.resolve("/hikes/fern"), { status: 502 });
});

test("protect HTML, JSON and aggregates per request, including missing and unsupported routes", async t => {
  const service = await serve({
    identify: req => req.headers.authorization ?? null,
    authorize: (principal, item) => principal === "admin" || item.level === "Easy",
  });
  t.after(service.close);
  const get = (path, headers) => fetch(service.url + path, { headers });
  assert.equal((await get("/", {})).status, 403);
  assert.equal((await get("/", { ...json, "x-trail-schema": "2", authorization: "admin" })).status, 406);
  for (const headers of [{}, json]) {
    await Promise.all(["admin","guest","admin","guest"].map(async authorization => {
      const access = { ...headers, authorization };
      const res = await get("/", access);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "private, no-store");
      const text = await res.text();
      assert.equal(text.includes("Mirror Tarn"), authorization === "admin");
      assert(text.includes(authorization === "admin" ? "3 of 3" : "1 of 1"));
      for (const path of ["/hikes/mirror", "/route?selected=mirror"]) {
        const record = await get(path, access);
        assert.equal(record.status, authorization === "admin" ? 200 : 404);
        assert.equal((await record.text()).includes("Mirror Tarn"), authorization === "admin");
      }
    }));
  }
  assert.equal((await get("/hikes/unknown", {authorization:"admin"})).status, 404);
});

test("publication is atomic, old requests complete on their snapshot, rollback recovers identical HTML", async t => {
  const gate = Promise.withResolvers();
  const started = Promise.withResolvers();
  const service = await serve({ identify: async req => {
    if (req.headers.hold) { started.resolve(); await gate.promise; }
    return "";
  } });
  t.after(service.close);
  const initial = await (await fetch(service.url)).text();
  const pending = fetch(service.url, { headers: {hold:"yes"} });
  await started.promise;
  const next = discover();
  next.files["index.json"].tree["fsds.Stack"].props.children[1]["fsds.Stack"].props.children[0]["fsds.Text"].props.children = "Published";
  await service.publish(next);
  const changed = await (await fetch(service.url)).text();
  assert.match(changed, /Published/);
  const bad = structuredClone(next);
  bad.files["index.json"].operation = "eval";
  await assert.rejects(service.publish(bad));
  assert.equal(await (await fetch(service.url)).text(), changed);
  service.rollback();
  assert.equal(await (await fetch(service.url)).text(), initial);
  service.rollback();
  await service.publish(discover());
  gate.resolve();
  assert.equal(await (await pending).text(), initial);
});

test("untrusted record text remains literal, including inside hydration state", async t => {
  const input = discover();
  input.app.items[0].name = "</script><script>throw 123</script>{{name}}";
  const service = await serve({ input });
  t.after(service.close);
  for (const path of ["/hikes/fern","/route?selected=fern"]) {
    const res = await fetch(service.url + path);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert(!text.includes("<script>throw"));
    assert(text.includes("{{name}}"));
  }
});

test("bounded page projections for growing collections and independently scoped totals", async () => {
  for (const count of [100, 10000, 100000]) {
    const input = discover();
    const [example] = input.app.items;
    input.app.items = Array.from({length: count}, (_, i) => ({
      ...example, id: "item-" + i, name: "Hike " + i, level: i % 2 ? "Hard" : "Easy",
      area: "area-" + (i % 6),
    }));
    const service = await release(input);
    try {
      const result = await service.resolve("/", new URLSearchParams("filter=Easy&page=2"));
      const bytes = JSON.stringify(result);
      assert.equal(result.pages.length, 1);
      assert.equal(bytes.match(/Details →/g).length, 25);
      assert(bytes.includes((count / 2) + " of " + count + " hikes  ·  Areas: 3"));
      assert(bytes.includes("Hike 50"));
      assert(!bytes.includes(example.description));
      assert(Buffer.byteLength(bytes) < 100000);
      console.log({count, pages: result.pages.length, bytes: Buffer.byteLength(bytes)});
    } finally { await service.close(); }
  }
});

test("nested panoramas reach both web adapters and unsupported assignments fail publication", async t => {
  const input = discover();
  const children = input.files["hikes/[id].json"].tree["fsds.Stack"].props.children;
  const scene = children.shift();
  children[0]["fsds.Stack"].props.children.unshift(scene);
  for (const target of ["vue", "svelte"]) {
    const service = await serve({target, input});
    t.after(service.close);
    const response = await fetch(service.url + "/hikes/mirror");
    assert.match(await response.text(), /<img [^>]*src="data:image\/svg\+xml/);
  }
  const actions = input.files["route.json"].tree["fsds.Stack"].props.children.at(-1);
  actions["fsds.Stack"].props.children[1]["fsds.Button"].set = { time: "09:45" };
  assert.throws(() => publish(input), /assignment button/);
});

test("distinct detail templates share records, resolve their own links and preserve the assignment owner", async t => {
  const input = discover();
  const { files } = input;
  const rows = files["index.json"].tree["fsds.Stack"].props.children.find(node => node.$each);
  rows.$each["fsds.Stack"].props.children.push({
    "fsds.Button": { props: { variant: "secondary", children: "Notes" }, goto: "guide-{{id}}" },
  });
  files["guides/notes/[id].json"] = {
    operation: "hikes.get", name: "guide-{{id}}", description: "Notes",
    tree: { "fsds.Stack": { frame: "sheet", props: { variant: "vertical", children: [
      { "fsds.Text": { props: { variant: "headline", weight: "normal", size: "xl", children: "Notes for {{name}}" } } },
      { "fsds.Button": { props: { variant: "secondary", children: "Back" }, goto: "home" } },
    ] } } },
  };
  const service = await release(input);
  t.after(service.close);
  const list = JSON.stringify(await service.resolve("/"));
  assert.match(list, /"href":"\/guides\/notes\/mirror"/);
  assert.match(list, /"href":"\/hikes\/mirror"/);
  const guide = await service.resolve("/guides/notes/mirror");
  assert.equal(guide.start, "guide-mirror");
  assert.match(JSON.stringify(guide), /Notes for Mirror Tarn/);
  assert.match(JSON.stringify(guide), /"href":"\/"/);
  assert.equal((await service.resolve("/hikes/mirror")).start, "trail-mirror");
  const route = await service.resolve("/route", new URLSearchParams("selected=mirror"));
  assert.match(JSON.stringify(route), /"initial":"Mirror Tarn"/);
  files["guides/notes/fern.json"] = files["pack.json"];
  delete files["pack.json"];
  assert.throws(() => publish(input), /Shadowed record fern/);
});
