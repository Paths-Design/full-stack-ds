import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// These files execute or compile in a downstream app. A path digest alone
// cannot detect a modified build script or substituted view implementation.
const paths = [
  "android/build.gradle",
  "android/src/main/AndroidManifest.xml",
  "android/src/main/java/com/fullstackds/input/DisclosureGroupManager.java",
  "android/src/main/java/com/fullstackds/input/FsdsInputPackage.java",
  "android/src/main/java/com/fullstackds/input/SettledEditText.java",
  "android/src/main/java/com/fullstackds/input/SettledInputManager.java",
  "react-native.config.cjs",
];

export function assertNativeInputPayload(directory, files) {
  const native = [...files.keys()].filter(name =>
    name.startsWith("android/") || name.startsWith("react-native.config.")
  ).sort();
  assert.deepEqual(native, paths, "NATIVE_INPUT_FILES: unexpected Android package inputs");
  for (const name of paths) {
    const source = readFileSync(join(directory, name));
    assert.ok(source.length && source.equals(files.get(name)), "NATIVE_INPUT_BYTES: " + name);
  }
}
