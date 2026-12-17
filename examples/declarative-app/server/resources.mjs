import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { project } from "../collection.mjs";
import { validateItems } from "../validate.mjs";

const limit = 2097152;
function fail(status, message) { return Object.assign(new Error(message), { status }); }
function object(value) { return value && typeof value === "object" && !Array.isArray(value); }
function paramsFor(operation, params, collection) {
  if (!object(params)) throw fail(400, "Invalid operation parameters");
  const keys = operation === collection.resource + ".list" ? ["field", "filter", "sort", "page", "size"]
    : operation === collection.resource + ".get" ? ["id"] : [];
  if (!keys.length || Object.keys(params).some(key => !keys.includes(key))) throw fail(400, "Unknown operation or parameter");
  if (operation === collection.resource + ".get") {
    if (typeof params.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(params.id)) throw fail(400, "Invalid record identifier");
    return { id: params.id };
  }
  const { field, filter = null, sort, page = 1, size = 25 } = params;
  if ((field !== undefined && !Object.hasOwn(collection.facets, field)) ||
    (filter !== null && (typeof filter !== "string" || filter.length > 1024)) ||
    (sort !== undefined && !collection.sort.some(option => option.field === sort)) ||
    !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(size) || size < 1 || size > 100 ||
    !Number.isSafeInteger((page - 1) * size)) throw fail(400, "Invalid collection parameters");
  return { field, filter, sort, page, size };
}

function validateResult(operation, result, collection, params) {
  if (operation === collection.resource + ".get") { validateItems([result], collection); return result; }
  if (!object(result) || !Array.isArray(result.rows) || result.rows.length > params.size ||
    !object(result.bindings) || !object(result.selection) || typeof result.hasNext !== "boolean" ||
    !(result.nextFilter === null || typeof result.nextFilter === "string") ||
    !collection.sort.some(option => option.field === result.nextSort)) throw fail(502, "Invalid resource response");
  validateItems(result.rows, collection);
  const { selection, bindings } = result;
  if (selection.field !== collection.filter.field ||
    !(selection.filter === null || typeof selection.filter === "string") ||
    !collection.sort.some(option => option.field === selection.sort)) throw fail(502, "Invalid resource selection");
  for (const [name, op] of Object.entries(collection.derived)) {
    if (!Number.isSafeInteger(bindings[name]) || bindings[name] < 0) throw fail(502, "Invalid resource aggregate");
    if (op === "count" && bindings[name] < result.rows.length) throw fail(502, "Invalid resource count");
  }
  return result;
}

// This capability URL authenticates the fixture service caller. The consuming
// server owns the principal and passes it independently on every operation.
export function createResource(url, collection, timeoutMs = 2000) {
  const base = new URL(url);
  if (base.protocol !== "http:" || !["127.0.0.1", "[::1]"].includes(base.hostname) || base.search || base.hash || base.username || base.password) {
    throw fail(400, "Fixture API must use a loopback HTTP capability URL");
  }
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) throw fail(400, "Invalid resource timeout");
  return async (operation, input = {}, principal = "") => {
    const params = paramsFor(operation, input, collection);
    if (typeof principal !== "string" || principal.length > 1024) throw fail(400, "Invalid principal");
    const endpoint = new URL(base);
    endpoint.pathname = base.pathname.replace(/\/$/, "") + "/" + operation;
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null) endpoint.searchParams.set(key, value);
    try {
      const response = await fetch(endpoint, { headers: { "x-trail-principal": encodeURIComponent(principal) },
        redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) throw fail(response.status === 404 ? 404 : response.status === 400 ? 400 : 502, "Resource request failed");
      const reader = response.body.getReader();
      const parts = [];
      let length = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > limit) { await reader.cancel(); throw fail(502, "Resource response exceeds 2 MiB"); }
        parts.push(value);
      }
      const result = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(parts)));
      return validateResult(operation, result, collection, params);
    } catch (error) {
      if (error.status) throw error;
      throw fail(error.name === "TimeoutError" || error.name === "AbortError" ? 504 : 502, "Resource unavailable or invalid");
    }
  };
}

export async function startAPI(items, collection, { authorize } = {}) {
  validateItems(items, collection);
  const records = structuredClone(items);
  const rules = structuredClone(collection);
  project(rules, records);
  const secret = randomBytes(32).toString("hex");
  const server = createServer(async (request, response) => {
    response.setHeader("cache-control", "private, no-store");
    response.setHeader("content-type", "application/json; charset=utf-8");
    try {
      const target = new URL(request.url, "http://127.0.0.1");
      const [, supplied = "", operation, ...extra] = target.pathname.split("/");
      const a = Buffer.from(supplied), b = Buffer.from(secret);
      if (a.length !== b.length || !timingSafeEqual(a, b) || extra.length) throw fail(404, "Not found");
      if (request.method !== "GET") throw fail(405, "Method not allowed");
      const raw = Object.fromEntries(target.searchParams);
      if ([...target.searchParams.keys()].length !== Object.keys(raw).length) throw fail(400, "Duplicate parameter");
      for (const key of ["page", "size"]) if (raw[key] !== undefined) raw[key] = /^\d+$/.test(raw[key]) ? Number(raw[key]) : NaN;
      const params = paramsFor(operation, raw, rules);
      const principal = decodeURIComponent(request.headers["x-trail-principal"] ?? "");
      if (principal.length > 1024) throw fail(400, "Invalid principal");
      // Public fixtures already have a private snapshot. Only an installed
      // policy needs a defensive copy per record, per principal and request.
      let allowed = records;
      if (authorize !== undefined) {
        allowed = [];
        for (const item of records) if (await authorize(principal, structuredClone(item))) allowed.push(item);
      }
      let result;
      if (operation === collection.resource + ".get") {
        result = allowed.find(item => item.id === params.id);
        if (!result) throw fail(404, "Not found");
      } else {
        const { rows, bindings, selection } = project(rules, allowed, params);
        const offset = (params.page - 1) * params.size;
        result = { rows: rows.slice(offset, offset + params.size), bindings, selection,
          nextFilter: project(rules, allowed, { ...selection, action: "filter" }).selection.filter,
          nextSort: project(rules, allowed, { ...selection, action: "sort" }).selection.sort,
          hasNext: offset + params.size < rows.length };
      }
      const body = JSON.stringify(result);
      if (Buffer.byteLength(body) > limit) throw fail(502, "Resource response exceeds 2 MiB");
      response.end(body);
    } catch (error) {
      response.statusCode = error.status ?? 500;
      response.end(JSON.stringify({ error: response.statusCode === 500 ? "Resource failure" : error.message }));
    }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const url = "http://127.0.0.1:" + server.address().port + "/" + secret;
  return { url, resource: createResource(url, rules), close: () => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve()); server.closeAllConnections();
  }) };
}
