import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { androidTools, assertInputAutolink, assertRetainedAutolink, assertBound, assertDevice, assertFileHash, assertPackedSource, assertSourceIdentity, assertSuccess, digest, files, hostFiles, inspectMap, installedBasePath, peerFiles, unpack } from "./driver.mjs";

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
test("same-version tarball bytes must match the reconstructed source package", () => {
  const selected = { "package.json": digest('{"version":"1.0.0"}'), "dist/index.js": digest("old implementation") };
  assert.doesNotThrow(() => assertPackedSource(selected, { ...selected }));
  assert.throws(() => assertPackedSource(selected, { ...selected, "dist/index.js": digest("current implementation") }), /fresh pack/);
  assert.throws(() => assertPackedSource(selected, { "package.json": selected["package.json"] }), /fresh pack/);
});
test("source archive extraction works before the consumer host exists", () => {
  const root = mkdtempSync(join(tmpdir(), "fsds-native-unpack-"));
  try {
    mkdirSync(join(root, "package"));
    writeFileSync(join(root, "package/index.js"), "export const value = 1;");
    const archive = join(root, "source.tgz"), config = { repo: root, host: join(root, "not-created") };
    assertSuccess(spawnSync("tar", ["-czf", archive, "package/index.js"], { cwd: root }), "fixture archive");
    const run = (label, command, args, cwd = config.host) => {
      const result = spawnSync(command, args, { cwd, encoding: "utf8" });
      assertSuccess(result, label);
      return result.stdout;
    };
    assert.deepEqual(unpack(config, run, archive, join(root, "extracted")), { "index.js": digest("export const value = 1;") });
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("runtime peer inventories detect same-version changes and preserve authored build directories", () => {
  const root = mkdtempSync(join(tmpdir(), "fsds-native-peers-"));
  try {
    for (const name of ["react", "react-native", "react-native-svg"]) {
      const directory = join(root, "node_modules", name);
      mkdirSync(join(directory, "build"), { recursive: true });
      writeFileSync(join(directory, "package.json"), '{"version":"1.0.0"}');
      writeFileSync(join(directory, "build/index.js"), "authored");
    }
    const before = peerFiles(root), record = { inputs: before, identity: digest(before) };
    assert.equal(before.react["build/index.js"], digest("authored"));
    writeFileSync(join(root, "node_modules/react-native/build/index.js"), "changed");
    assert.throws(() => assertBound(record, peerFiles(root)), /Inputs changed/);
    mkdirSync(join(root, "node_modules/react-native/ReactAndroid/build"), { recursive: true });
    writeFileSync(join(root, "node_modules/react-native/ReactAndroid/build/generated"), "generated");
    assert.ok(!Object.hasOwn(peerFiles(root)["react-native"], "ReactAndroid/build/generated"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("IDE metadata is excluded while actual Gradle build inputs remain bound", () => {
  const root = mkdtempSync(join(tmpdir(), "fsds-native-host-"));
  try {
    mkdirSync(join(root, "android/.idea"), { recursive: true });
    const build = join(root, "android/build.gradle"), metadata = join(root, "android/.idea/gradle.xml");
    writeFileSync(build, "original build input");
    writeFileSync(metadata, "IDE metadata");
    const before = hostFiles(root), record = { inputs: before, identity: digest(before) };
    assert.deepEqual(before, { "android/build.gradle": digest("original build input") });
    writeFileSync(metadata, "changed IDE metadata");
    assert.doesNotThrow(() => assertBound(record, hostFiles(root)));
    writeFileSync(build, "changed build input");
    assert.throws(() => assertBound(record, hostFiles(root)), /Inputs changed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("only requested API36 ARM64 emulator is admitted", () => {
  const device = { sdk: "36", abi: "arm64-v8a", qemu: "1", avd: "FSDS_Release_API36" };
  assert.doesNotThrow(() => assertDevice(device, device.avd));
  for (const changed of [{ sdk: "35" }, { abi: "x86_64" }, { qemu: "0" }, { avd: "Other" }]) assert.throws(() => assertDevice({ ...device, ...changed }, device.avd));
});
test("Android randomized install paths are admitted only for the selected base APK", () => {
  const applicationId = "com.fsdspackedconsumer";
  const path = "/data/app/~~LzXcrJDrtrcDeahRlWc3lQ==/com.fsdspackedconsumer-_j49SvWJIF0pnobFd2bHJg==/base.apk";
  assert.equal(installedBasePath("package:" + path + "\r\n", applicationId), path);
  assert.equal(installedBasePath("package:/data/app/com.fsdspackedconsumer-1/base.apk", applicationId), "/data/app/com.fsdspackedconsumer-1/base.apk");
  for (const output of ["package:" + path + "\npackage:" + path, "package:" + path.replace("com.fsdspackedconsumer-", "com.other-"), "package:" + path.replace("~~LzXcrJDrtrcDeahRlWc3lQ==", ".."), "package:" + path.replace("/data/app/", "/sdcard/"), "package:" + path.replace("base.apk", "split.apk"), "package:" + path + ";echo bad", ""]) assert.throws(() => installedBasePath(output, applicationId));
});
const host = "/isolated/consumer";
const required = ["node_modules/@fsds/react-native/dist/index.js", "node_modules/@fsds/react-native/dist/primitives/index.js", "node_modules/@fsds/react-native/dist/tokens/index.js", "node_modules/@fsds/iconography/index.mjs", "node_modules/react-native/index.js", "node_modules/react-native-svg/src/index.ts"];
const map = sources => ({ version: 3, sources });
test("raw map requires each public entry and real native peers", () => {
  assert.deepEqual(inspectMap(map(required), host), required.map(path => join(host, path)));
  for (const missing of required) assert.throws(() => inspectMap(map(required.filter(path => path !== missing)), host), /absent/);
});
test("raw map refuses workspace, mocks and escaped installed modules", () => {
  for (const source of ["/workspace/packages/ds-react-native/src/index.ts", "/workspace/packages/ds-iconography/index.mjs", "node_modules/react-native/__mocks__/index.js", "test-react-native.tsx", "/other/node_modules/@fsds/react-native/dist/index.js"]) assert.throws(() => inspectMap(map([...required, source]), host));
  assert.throws(() => inspectMap({ version: 3, sources: [] }, host));
  assert.throws(() => inspectMap({ ...map(required), sections: [] }, host));
});
test("raw map validates sourceRoot and normalized traversal paths", () => {
  const absolute = required.map(path => join(host, path));
  assert.deepEqual(inspectMap({ ...map(required.map(path => path.slice(13))), sourceRoot: "node_modules" }, host), absolute);
  for (const [sourceRoot, source] of [
    ["/workspace/packages/ds-react-native", "src/index.ts"],
    ["/workspace/packages/ds-iconography", "index.mjs"],
    ["/other/node_modules/@fsds/react-native", "dist/index.js"],
    ["https://example.com", "index.js"],
    ["node_modules/react-native/__mocks__", "index.js"],
    ["", "node_modules/react-native/src/../../../packages/ds-react-native/src/index.ts"],
  ]) assert.throws(() => inspectMap({ ...map([...absolute, source]), sourceRoot }, host));
  assert.throws(() => inspectMap({ ...map(required), sourceRoot: {} }, host));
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

test("packed adapter registration binds the installed sources and generated package list", () => {
  const root = "/host/node_modules/@fsds/react-native";
  const android = {
    sourceDir: join(root, "android"),
    packageImportPath: "import com.fullstackds.input.FsdsInputPackage;",
    packageInstance: "new FsdsInputPackage()",
  };
  const registration = "      new com.fullstackds.input.FsdsInputPackage()";
  const check = (entry, list = registration) => assertInputAutolink("/host", { dependencies: { "@fsds/react-native": entry } }, list);
  const entry = { root, platforms: { android } };
  const evidence = mkdtempSync(join(tmpdir(), "fsds-registered-"));
  try {
    const config = { evidence, host: "/host" };
    const metadata = JSON.stringify({ dependencies: { "@fsds/react-native": entry } });
    const built = { autolinkingSha256: digest(metadata), packageListSha256: digest(registration) };
    writeFileSync(join(evidence, "autolinking.json"), metadata);
    writeFileSync(join(evidence, "PackageList.java"), registration);
    assertRetainedAutolink(config, built);
    for (const [file, bytes] of [["autolinking.json", metadata], ["PackageList.java", registration]]) {
      writeFileSync(join(evidence, file), bytes + " ");
      assert.throws(() => assertRetainedAutolink(config, built), /Artifact changed/);
      writeFileSync(join(evidence, file), bytes);
    }
  } finally {
    rmSync(evidence, { recursive: true, force: true });
  }
  check(entry);
  check(entry, registration + ",");
  assert.throws(() => check(undefined), /adapter root/);
  assert.throws(() => check({ ...entry, root: "/workspace" }), /adapter root/);
  for (const key of Object.keys(android)) {
    assert.throws(() => check({ root, platforms: { android: { ...android, [key]: "other" } } }), /Unexpected adapter/);
  }
  for (const list of ["", "// " + registration, registration + ",\n" + registration]) {
    assert.throws(() => check(entry, list), /adapter registration/);
  }
});
