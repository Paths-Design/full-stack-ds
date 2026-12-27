import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const paths = ["FsdsInput.podspec", "ios/FsdsIOSInput.m"];

// CocoaPods evaluates the manifest and compiles the sources downstream.
export function assertIOSInputPayload(directory, files) {
  const native = [...files.keys()].filter(name =>
    /^ios\//i.test(name) || /\.podspec(?:\.json)?$/i.test(name)
  ).sort();
  assert.deepEqual(native, paths, "IOS_INPUT_FILES: unexpected CocoaPods inputs");
  for (const name of paths) {
    const source = readFileSync(join(directory, name));
    assert.ok(source.length && source.equals(files.get(name)), "IOS_INPUT_BYTES: " + name);
  }
}
