import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { geometryFingerprint, validateOwnership } from "./ownership.mjs";
import { icons, resolveIcon } from "../index.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inventory = JSON.parse(fs.readFileSync(path.join(root, "ownership.json")));
const contracts = inventory.icons.map(row => ({ relPath: row.contract, data: JSON.parse(fs.readFileSync(path.join(root, row.contract))) }));
const fresh = () => structuredClone(contracts);

test("the declared first-party catalog matches the admitted geometry", () => {
  assert.deepEqual(validateOwnership(contracts, inventory), []);
  for (const row of inventory.icons) assert.equal(row.license, "repo-owned");
});

for (const field of ["source", "license"]) test(`missing ${field} refuses admission`, () => {
  const candidate = fresh();
  delete candidate[0].data.provenance[field];
  assert.match(validateOwnership(candidate, inventory).map(i => i.message).join(), /source and license/);
});

test("a third-party declaration cannot use admitted first-party geometry", () => {
  const candidate = fresh();
  candidate[0].data.provenance.source = "Lucide Icons, adapted";
  assert.match(validateOwnership(candidate, inventory).map(i => i.message).join(), /source and license/);
});

test("relabelling foreign geometry as repo-owned does not admit it", () => {
  const candidate = fresh();
  candidate[0].data.variants["24"].paths[0].d = "M0 0L1 1";
  assert.match(validateOwnership(candidate, inventory).map(i => i.message).join(), /geometry changed/);
});

test("renaming admitted geometry cannot create a new admitted glyph", () => {
  const candidate = fresh();
  candidate.push({ ...structuredClone(candidate[0]), relPath: "icons/Foreign/Foreign.icon.json", data: { ...structuredClone(candidate[0].data), name: "foreign" } });
  assert.match(validateOwnership(candidate, inventory).map(i => i.message).join(), /no admission record/);
});

test("alias collisions and additions require admission", () => {
  const candidate = fresh();
  candidate[0].data.aliases = [candidate[1].data.name];
  const issues = validateOwnership(candidate, inventory).map(i => i.message).join();
  assert.match(issues, /aliases differ/);
  assert.match(issues, /collides/);
});

test("deleted contracts leave a failing admission record", () => {
  assert.match(validateOwnership(contracts.slice(1), inventory).map(i => i.message).join(), /missing/);
});

test("all sizes and path attributes contribute to geometry identity", () => {
  const original = contracts[0].data;
  const candidate = structuredClone(original);
  candidate.variants["16"].paths[0].strokeWidth = 99;
  assert.notEqual(geometryFingerprint(original), geometryFingerprint(candidate));
});

test("unknown or malformed inventory refuses admission", () => {
  assert.match(validateOwnership(contracts, { schemaVersion: 2 }).map(i => i.message).join(), /unsupported/);
  const candidate = structuredClone(inventory);
  candidate.icons.push(candidate.icons[0]);
  assert.match(validateOwnership(contracts, candidate).map(i => i.message).join(), /duplicate/);
});

test("the emitted runtime contains exactly admitted variants and preserves missing-name behavior", () => {
  assert.deepEqual(Object.keys(icons).sort(), contracts.map(icon => icon.data.name).sort());
  for (const { data } of contracts) {
    for (const [size, variant] of Object.entries(data.variants)) {
      assert.deepEqual(resolveIcon(data.name, Number(size)), {
        name: data.name, size: Number(size), viewBox: variant.viewBox, paths: variant.paths,
      });
    }
  }
  for (const name of ["alarm", "arrow-up-down", "at-sign", "baseline", "calculator", "circle-dot", "missing-icon", "__proto__", "constructor", "toString"]) {
    assert.equal(resolveIcon(name, 24), undefined, name);
    assert.equal(Object.hasOwn(icons, name), false, name);
  }
  assert.equal(resolveIcon("check", 23).size, 16);
  assert.equal(resolveIcon("check", 1).size, 16);
});
