import assert from "node:assert/strict";
import test from "node:test";
import { orderImports } from "./order-shared-imports.mjs";

const primitive = 'import {\n  FsdsMessagesProvider,\n  Stack\n} from "./chunk-XYZ.js";\n';
const token = 'import {\n  FsdsThemeProvider,\n  useFsdsTheme,\n  value\n} from "./chunk-ABC.js";\n';
const entry = block => block.replace("./chunk", "../chunk");
const body = 'import "external";\nexport { Stack };\n';
const map = { version: 3, mappings: ";;;;;;;;;AAAA" };
const order = (source, mappings = map) => orderImports(source, entry(primitive), entry(token), mappings);

test("both orders yield identical bytes without moving mapped lines or hiding edits", () => {
  const expected = primitive + token + body;
  for (const prefix of [primitive + token, token + primitive]) {
    assert.equal(order(prefix + body), expected);
    assert.equal(order(prefix + body + "changed"), expected + "changed");
    assert.equal(order(prefix.replace("Stack", "Widget") + body), expected.replace("Stack", "Widget"));
  }
});

test("refuses mapped prefixes and missing, duplicate, or unrelated chunks", () => {
  for (const mappings of ["AAAA", ";;;;;;;;AAAA"]) {
    assert.throws(() => order(token + primitive + body, { ...map, mappings }), /Mapped/);
  }
  for (const prefix of [primitive, primitive + primitive, primitive + token + token,
    primitive + token.replace("ABC", "OTHER"), token.replace("FsdsThemeProvider", "Other") + primitive,
    'import "unrelated";\n' + primitive + token]) {
    assert.throws(() => order(prefix + body), /shared/);
  }
});
