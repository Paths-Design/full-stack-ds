import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { assertIOSInputPayload } from "./native-ios.mjs";

const directory = fileURLToPath(new URL("../../packages/ds-react-native/", import.meta.url));
const sources = ["FsdsInput.podspec", "ios/FsdsIOSInput.m"];
const fixture = () => new Map(sources.map(name => [name, readFileSync(join(directory, name))]));

test("accepts the reviewed CocoaPods inputs alongside unrelated package files", () => {
  assertIOSInputPayload(directory, fixture().set("dist/index.js", Buffer.from("export {};")));
});

for (const name of sources) {
  test("requires " + name, () => {
    const files = fixture();
    files.delete(name);
    assert.throws(() => assertIOSInputPayload(directory, files), /IOS_INPUT_FILES/);
  });
  test("detects substitution at " + name, () => {
    const files = fixture();
    files.get(name)[0] ^= 1;
    assert.throws(() => assertIOSInputPayload(directory, files), /IOS_INPUT_BYTES/);
  });
}

for (const name of ["ios/Other.m", "IOS/injected.h", "Extra.podspec", "Extra.podspec.json"]) {
  test("rejects unexpected native input " + name, () => {
    const files = fixture().set(name, Buffer.from("extra"));
    assert.throws(() => assertIOSInputPayload(directory, files), /IOS_INPUT_FILES/);
  });
}
