import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { startAPI, createResource } from "./resources.mjs";

const source = JSON.parse(readFileSync(new URL("../app.json", import.meta.url)));
const { items, collection } = source;
const status = expected => error => error.status === expected;
async function withAPI(t, records = items, authorize) {
  const api = await startAPI(records, collection, { authorize });
  t.after(api.close);
  return api;
}
async function upstream(t, handler) {
  const server = createServer(handler);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  return "http://127.0.0.1:" + server.address().port + "/capability";
}

test("pagination keeps full filtered counts and distinct values, detail bypasses list filters", async t => {
  const api = await withAPI(t);
  const first = await api.resource("hikes.list", { size: 1 });
  assert.equal(first.rows.length, 1);
  assert.deepEqual(first.bindings, { facet: "Level", filter: "All", sort: "Guide order", shown: 3, total: 3, areas: 3 });
  assert.equal(first.hasNext, true);
  assert.equal(first.nextFilter, items[0].level);
  assert.equal(first.nextSort, "name");
  const second = await api.resource("hikes.list", { page: 2, size: 1 });
  assert.equal(second.rows[0].id, items[1].id);
  const easy = await api.resource("hikes.list", { field: "level", filter: "Easy", size: 1 });
  assert.equal(easy.bindings.shown, 1);
  assert.equal(easy.bindings.total, 3);
  assert.equal(easy.hasNext, false);
  assert.deepEqual(await api.resource("hikes.get", { id: items[1].id }), items[1]);
});

test("interleaved principals isolate authorization before list, counts and detail", async t => {
  const api = await withAPI(t, items, (principal, item) => principal === "all" || (principal === "easy" && item.level === "Easy"));
  const [all, easy, nobody] = await Promise.all(["all", "easy", "none"].map(p => api.resource("hikes.list", {}, p)));
  assert.equal(all.bindings.total, 3);
  assert.deepEqual(easy.rows.map(x => x.id), [items[0].id]);
  assert.equal(easy.bindings.total, 1);
  assert.equal(easy.bindings.areas, 1);
  assert.deepEqual(nobody.rows, []);
  assert.equal(nobody.bindings.total, 0);
  await assert.rejects(api.resource("hikes.get", { id: items[1].id }, "easy"), status(404));
  assert.equal((await api.resource("hikes.get", { id: items[1].id }, "all")).id, items[1].id);
  const publicURL = new URL(api.url); publicURL.pathname = "/hikes.list";
  assert.equal((await fetch(publicURL)).status, 404);
  assert.equal((await fetch(api.url + "/hikes.list")).headers.get("cache-control"), "private, no-store");
});

test("invalid operations and query parameters fail before fetching", async t => {
  const api = await withAPI(t);
  for (const [operation, params] of [["arbitrary", {}], ["hikes.get", { id: "../x" }],
    ["hikes.list", { size: 101 }], ["hikes.list", { page: 0 }], ["hikes.list", { page: "2" }],
    ["hikes.list", { arbitrary: "expression" }], ["hikes.list", { sort: "eval()" }]]) {
    await assert.rejects(api.resource(operation, params), status(400));
  }
  assert.equal((await fetch(api.url + "/hikes.list?page=1&page=2")).status, 400);
  assert.equal((await fetch(api.url + "/hikes.list?size=1000")).status, 400);
  assert.equal((await fetch(api.url + "/hikes.list", { method: "POST" })).status, 405);
  assert.throws(() => createResource("https://example.com", collection), status(400));
});

test("caller mutation and authorization callbacks cannot mutate the stored records", async t => {
  const records = structuredClone(items);
  const api = await withAPI(t, records, (principal, item) => { item.name = "Tampered"; return true; });
  records[0].name = "Changed after startup";
  assert.equal((await api.resource("hikes.get", { id: items[0].id })).name, items[0].name);
});

test("invalid record bodies, malformed UTF-8, missing aggregates and redirects fail closed", async t => {
  const invalid = [JSON.stringify({ rows: [items[0]], selection: {}, bindings: {}, nextFilter: null, nextSort: "name", hasNext: false }),
    JSON.stringify({ ...items[0], name: 3 }), "{", Buffer.from([0xc3, 0x28])];
  let index = 0;
  const url = await upstream(t, (req, res) => res.end(invalid[index++]));
  const resource = createResource(url, collection);
  await assert.rejects(resource("hikes.list"), status(502));
  for (let i = 1; i < invalid.length; i++) await assert.rejects(resource("hikes.get", { id: items[0].id }), status(502));
  const redirect = await upstream(t, (req, res) => { res.writeHead(302, { location: url }); res.end(); });
  await assert.rejects(createResource(redirect, collection)("hikes.list"), status(502));
});

test("timeout includes response body and oversized upstream bodies are rejected", async t => {
  const hanging = await upstream(t, (req, res) => { res.writeHead(200); res.write("{"); });
  await assert.rejects(createResource(hanging, collection, 40)("hikes.list"), status(504));
  const huge = await upstream(t, (req, res) => res.end("x".repeat(2097153)));
  await assert.rejects(createResource(huge, collection)("hikes.list"), status(502));
});

test("the public snapshot and per-request authorization keep independent record values", async t => {
  const data = structuredClone(items);
  const plain = await withAPI(t, data);
  data[0].name = "outside change";
  assert.deepEqual(await plain.resource("hikes.get", {id: items[0].id}), items[0]);
  const calls = [];
  const scoped = await withAPI(t, items, async (principal, record) => {
    calls.push([principal, record.id]);
    record.name = "policy mutation";
    return principal === record.id;
  });
  for (const row of items) {
    const result = await scoped.resource("hikes.list", {}, row.id);
    assert.deepEqual(result.rows, [row]);
    assert.equal(result.bindings.total, 1);
  }
  assert.deepEqual(calls, items.flatMap(user => items.map(item => [user.id, item.id])));
  await assert.rejects(scoped.resource("hikes.get", {id: items[0].id}, items[1].id), status(404));
});

test("100000 source records produce one bounded page with full-set aggregates", async t => {
  const records = Array.from({ length: 100000 }, (_, i) => ({ ...items[0], id: "h" + i, area: i % 2 ? "North" : "South" }));
  const api = await withAPI(t, records);
  const page = await api.resource("hikes.list", { page: 2, size: 25 });
  assert.equal(page.rows.length, 25);
  assert.equal(page.rows[0].id, "h25");
  assert.equal(page.bindings.shown, 100000);
  assert.equal(page.bindings.total, 100000);
  assert.equal(page.bindings.areas, 2);
  assert.ok(Buffer.byteLength(JSON.stringify(page)) < 20000);
  console.log(JSON.stringify({ records: records.length, returned: page.rows.length, responseBytes: Buffer.byteLength(JSON.stringify(page)) }));
});
