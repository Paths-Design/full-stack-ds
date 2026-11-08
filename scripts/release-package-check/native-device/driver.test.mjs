import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { androidTools, assertBound, assertDevice, assertFileHash, assertSourceIdentity, assertSuccess, digest, files, inspectMap } from "./driver.mjs";

test("command success requires uninterrupted zero exit", () => {
  assert.doesNotThrow(() => assertSuccess({ status: 0, signal: null, error: undefined }, "good"));
  for (const result of [{ status: 1, signal: null }, { status: null, signal: "SIGTERM" }, { status: 0, signal: "SIGTERM" }, { status: 0, signal: null, error: new Error("spawn failed") }]) assert.throws(() => assertSuccess(result, "bad"));
});
test("package trees agree with checked source and candidate is clean", () => {
  const checked = { native: "native-tree", icons: "icons-tree" };
  assert.doesNotThrow(() => assertSourceIdentity({ checked, current: { ...checked }, dirty: "" }));
  assert.throws(() => assertSourceIdentity({ checked, current: { ...checked, native: "different" }, dirty: "" }), /source differs/);
  assert.throws(() => assertSourceIdentity({ checked, current: checked, dirty: " M package.json" }), /must be clean/);
});
test("identity refuses changed host, payload and internally inconsistent record", () => {
  const inputs = { app: "fixture-a", payload: "archive-a" }, record = { inputs, identity: digest(inputs) };
  assert.doesNotThrow(() => assertBound(record, { ...inputs }));
  assert.throws(() => assertBound(record, { ...inputs, app: "changed" }), /Inputs changed/);
  assert.throws(() => assertBound(record, { ...inputs, payload: "changed" }), /Inputs changed/);
  assert.throws(() => assertBound({ ...record, inputs: { ...inputs, payload: "forged" } }, inputs), /Stored identity/);
});
test("artifact hashes inspect bytes and package inventories refuse symlinks", () => {
  const root = mkdtempSync(join(tmpdir(), "fsds-native-identity-"));
  try {
    const path = join(root, "artifact");
    writeFileSync(path, "original");
    assertFileHash(path, digest("original"));
    assert.deepEqual(files(root), { artifact: digest("original") });
    writeFileSync(path, "changed");
    assert.throws(() => assertFileHash(path, digest("original")), /Artifact changed/);
    assert.throws(() => assertFileHash(path, "malformed"));
    symlinkSync(path, join(root, "alias"));
    assert.throws(() => files(root), /Unexpected symlink/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("only requested API36 ARM64 emulator is admitted", () => {
  const device = { sdk: "36", abi: "arm64-v8a", qemu: "1", avd: "FSDS_Release_API36" };
  assert.doesNotThrow(() => assertDevice(device, device.avd));
  for (const changed of [{ sdk: "35" }, { abi: "x86_64" }, { qemu: "0" }, { avd: "Other" }]) assert.throws(() => assertDevice({ ...device, ...changed }, device.avd));
});
const host = "/isolated/consumer";
const required = ["node_modules/@full-stack-ds/react-native/dist/index.js", "node_modules/@full-stack-ds/react-native/dist/primitives/index.js", "node_modules/@full-stack-ds/react-native/dist/tokens/index.js", "node_modules/@full-stack-ds/iconography/index.mjs", "node_modules/react-native/index.js", "node_modules/react-native-svg/src/index.ts"];
const map = sources => ({ version: 3, sources });
test("raw map requires each public entry and real native peers", () => {
  assert.deepEqual(inspectMap(map(required), host), required.map(path => join(host, path)));
  for (const missing of required) assert.throws(() => inspectMap(map(required.filter(path => path !== missing)), host), /absent/);
});
test("raw map refuses workspace, mocks and escaped installed modules", () => {
  for (const source of ["/workspace/packages/ds-react-native/src/index.ts", "/workspace/packages/ds-iconography/index.mjs", "node_modules/react-native/__mocks__/index.js", "test-react-native.tsx", "/other/node_modules/@full-stack-ds/react-native/dist/index.js"]) assert.throws(() => inspectMap(map([...required, source]), host));
  assert.throws(() => inspectMap({ version: 3, sources: [] }, host));
  assert.throws(() => inspectMap({ ...map(required), sections: [] }, host));
});
test("build refuses missing declared SDK prerequisites before Gradle", () => {
  const root = mkdtempSync(join(tmpdir(), "fsds-native-sdk-"));
  try {
    mkdirSync(join(root, "android"));
    writeFileSync(join(root, "android/build.gradle"), 'buildToolsVersion = "36.0.0"\nndkVersion = "27.1.12297006"\ncompileSdkVersion = 36\n');
    const config = { host: root, sdk: join(root, "sdk") };
    for (const path of ["platforms/android-36", "build-tools/36.0.0", "ndk/27.1.12297006"]) {
      assert.throws(() => androidTools(config), /Install Android prerequisite/);
      mkdirSync(join(config.sdk, path), { recursive: true });
      writeFileSync(join(config.sdk, path, "source.properties"), path);
    }
    assert.deepEqual(androidTools(config).versions, { buildToolsVersion: "36.0.0", ndkVersion: "27.1.12297006", compileSdkVersion: "36" });
  } finally { rmSync(root, { recursive: true, force: true }); }
});
