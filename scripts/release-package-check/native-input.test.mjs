import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { assertNativeInputPayload } from "./native-input.mjs";

const root = fileURLToPath(new URL("../../packages/ds-react-native/", import.meta.url));
const sources = readdirSync(join(root, "android/src/main"), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).slice(root.length).replaceAll("\\", "/"));
const names = ["android/build.gradle", "react-native.config.cjs", ...sources];
const files = new Map(names.map(name => [name, readFileSync(join(root, name))]));

test("accepts the native sources alongside JS distribution files", () => {
  assertNativeInputPayload(root, new Map([...files, ["dist/index.js", Buffer.from("export {};")]]));
});
for (const name of names) {
  test("rejects missing and substituted " + name, () => {
    const archive = new Map(files);
    archive.delete(name);
    assert.throws(() => assertNativeInputPayload(root, archive), /NATIVE_INPUT_FILES/);
    archive.set(name, Buffer.concat([files.get(name), Buffer.from(" ")]));
    assert.throws(() => assertNativeInputPayload(root, archive),
      error => error.message === "NATIVE_INPUT_BYTES: " + name);
  });
}
for (const name of ["android/build/cache.jar", "react-native.config.js"]) {
  test("rejects unexpected " + name, () => {
    const archive = new Map(files).set(name, Buffer.from("extra"));
    assert.throws(() => assertNativeInputPayload(root, archive), /NATIVE_INPUT_FILES/);
  });
}
