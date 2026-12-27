#!/usr/bin/env node
// prepare --repo WT --host CANONICAL/tmp/HOST --evidence RETAINED_DIR
//   --release RELEASE_RUN --source-commit SHA --sdk SDK_ROOT --java JAVA_HOME
// build --evidence RETAINED_DIR
// install --evidence RETAINED_DIR --serial EXPLICIT_SERIAL --avd EXPECTED_AVD
// Run with Node22 >=22.19. The optional --app fixture defaults to adjacent App.tsx.
// Installation identity does not establish visible UI or interaction. The official
// template's local release signing does not establish production signing readiness.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
// Match the official RN template and its bundled renderer version.
const pins = { react: "19.2.3", "react-native": "0.85.3", "react-native-svg": "15.15.5" };
const packageNames = ["react-native", "iconography"];
const sourcePaths = ["packages/ds-react-native", "packages/ds-iconography", "LICENSE", "THIRD_PARTY_NOTICES"];
const slash = value => value.replaceAll("\\", "/");
export const digest = value => createHash("sha256").update(typeof value === "string" || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest("hex");
const hashFile = path => digest(readFileSync(path));
const json = path => JSON.parse(readFileSync(path, "utf8"));
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");

export function assertSuccess(result, label) {
  assert.equal(result.error, undefined, `${label}: command launch failed`);
  assert.equal(result.signal, null, `${label}: command interrupted`);
  assert.equal(result.status, 0, `${label}: command failed`);
}
export function assertFileHash(path, expected) {
  assert.match(expected, /^[a-f0-9]{64}$/);
  assert.equal(hashFile(path), expected, `Artifact changed: ${path}`);
}
export function assertBound(record, current) {
  assert.equal(record.identity, digest(record.inputs), "Stored identity is inconsistent");
  assert.equal(record.identity, digest(current), "Inputs changed; prepare/build again");
}
export function assertSourceIdentity({ checked, current, dirty }) {
  assert.equal(dirty, "", "Candidate must be clean");
  assert.deepEqual(current, checked, "Packed package source differs from checked source");
}
export function assertDevice({ sdk, abi, qemu, avd }, expectedAvd) {
  assert.equal(sdk, "36", "Selected device must run API36");
  assert.equal(abi, "arm64-v8a", "Selected device must be ARM64");
  assert.equal(qemu, "1", "Selected device must be an emulator");
  assert.equal(avd, expectedAvd, "Selected AVD differs");
}
export function installedBasePath(output, applicationId) {
  const paths = output.trim().split(/\r?\n/);
  assert.equal(paths.length, 1, "Expected a single installed base APK");
  assert.match(applicationId, /^[A-Za-z0-9_.]+$/);
  assert.match(paths[0], /^package:\/data\/app\/[A-Za-z0-9_./=+~-]+\/base\.apk$/);
  const path = paths[0].slice("package:".length), parts = path.split("/");
  assert.ok(!parts.some(part => part === "." || part === ".."), "Installed path traverses directories");
  assert.ok(parts.at(-2).startsWith(applicationId + "-"), "Installed path belongs to another application");
  return path;
}

export function files(root, ignored = new Set()) {
  const result = {};
  function visit(directory) {
    for (const name of readdirSync(directory).sort()) {
      const path = join(directory, name);
      if (ignored.has(name) || ignored.has(slash(relative(root, path)))) continue;
      const stat = lstatSync(path);
      assert.ok(!stat.isSymbolicLink(), `Unexpected symlink: ${path}`);
      if (stat.isDirectory()) visit(path);
      else {
        assert.ok(stat.isFile(), `Unexpected file type: ${path}`);
        result[slash(relative(root, path))] = hashFile(path);
      }
    }
  }
  visit(root);
  return result;
}

function runner(config, stage) {
  let sequence = 0;
  const env = { ...process.env, JAVA_HOME: config.java, ANDROID_HOME: config.sdk,
    ANDROID_SDK_ROOT: config.sdk, PATH: dirname(process.execPath) + ":" + process.env.PATH };
  return (label, command, args, cwd = config.host, binary = false) => {
    console.log(`${stage}: ${label}`);
    const result = spawnSync(command, args, { cwd, env, encoding: binary ? undefined : "utf8", maxBuffer: 128 * 1024 * 1024 });
    const output = binary ? `binary stdout bytes: ${result.stdout?.length ?? 0}` : result.stdout ?? "";
    writeFileSync(join(config.evidence, `${stage}-${++sequence}-${label}.log`),
      JSON.stringify({ command, args, cwd, status: result.status, signal: result.signal, error: result.error?.message }) +
      `\nstdout:\n${output}\nstderr:\n${result.stderr ?? ""}`);
    assertSuccess(result, label);
    return result.stdout;
  };
}

function payloads(config) {
  const rows = json(join(config.release, "payloads.json"));
  return packageNames.map(short => {
    const name = "@fsds/" + short, matches = rows.filter(row => row.name === name);
    assert.equal(matches.length, 1, `Missing or duplicate payload: ${name}`);
    const row = matches[0];
    assert.match(row.version, /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/);
    assert.ok(Array.isArray(row.files) && row.files.length > 0);
    const archive = join(config.release, "tarballs", `fsds-${short}-${row.version}.tgz`);
    assertFileHash(archive, row.sha256);
    return { ...row, short, archive };
  });
}
function source(config, run) {
  const git = args => run("git", "git", args, config.repo).trim();
  assert.match(config.sourceCommit, /^[a-f0-9]{40}$/);
  const checked = {}, current = {};
  for (const path of sourcePaths) {
    checked[path] = git(["rev-parse", `${config.sourceCommit}:${path}`]);
    current[path] = git(["rev-parse", `HEAD:${path}`]);
  }
  assertSourceIdentity({ checked, current, dirty: git(["status", "--porcelain", "--untracked-files=normal"]) });
  return { candidate: git(["rev-parse", "HEAD"]), checkedCommit: config.sourceCommit, trees: current };
}
function installed(config, rows) {
  for (const [name, version] of Object.entries(pins)) {
    const root = join(config.host, "node_modules", name);
    assert.equal(realpathSync(root), root, `${name} must be physically installed`);
    assert.equal(json(join(root, "package.json")).version, version);
  }
  const reactPath = join(config.host, "node_modules/react/package.json"), packageFiles = {};
  for (const row of rows) {
    const root = join(config.host, "node_modules/@fsds", row.short);
    assert.equal(realpathSync(root), root, `${row.name} must be physically installed`);
    const manifest = json(join(root, "package.json")), inventory = files(root);
    assert.equal(manifest.name, row.name);
    assert.equal(manifest.version, row.version);
    assert.deepEqual(Object.keys(inventory).sort(), [...row.files].sort());
    packageFiles[row.short] = inventory;
    const require = createRequire(join(root, "package.json"));
    if (row.short === "react-native") {
      assert.equal(realpathSync(require.resolve("react/package.json")), reactPath);
      for (const name of ["react-native", "react-native-svg"]) assert.equal(realpathSync(require.resolve(name + "/package.json")), join(config.host, "node_modules", name, "package.json"));
      assert.equal(realpathSync(require.resolve("@fsds/iconography")), join(config.host, "node_modules/@fsds/iconography/index.mjs"));
      for (const key of [".", "./primitives", "./tokens"]) assert.match(manifest.exports[key]["react-native"], /^\.\/dist\/.+\.js$/);
    }
  }
  for (const name of ["react-native", "react-native-svg"]) assert.equal(realpathSync(createRequire(join(config.host, "node_modules", name, "package.json")).resolve("react/package.json")), reactPath);
  return packageFiles;
}
export function peerFiles(host) {
  // Bind direct runtime-peer source bytes as well as versions. Nested dependency
  // resolution remains bounded by the retained host lock and trusted pnpm install.
  // These exact Gradle output directories are generated from the bound sources.
  const generated = new Set(["node_modules", "ReactAndroid/build", "ReactAndroid/hermes-engine/build", "android/build", "android/.cxx"]);
  return Object.fromEntries(Object.keys(pins).map(name => [name, files(join(host, "node_modules", name), generated)]));
}
export function assertPackedSource(selected, rebuilt) {
  assert.deepEqual(selected, rebuilt, "Selected tarball differs from a fresh pack of checked source");
}
export function hostFiles(host) {
  // IDE metadata and compiler outputs do not feed the command-line build.
  // Actual Gradle scripts, wrapper properties, Metro config and app sources do.
  return files(host, new Set(["node_modules", ".git", ".gradle", ".kotlin", ".cxx", ".local", ".idea", "build", "Pods"]));
}
export function unpack(config, run, archive, target) {
  const listing = run("archive-list", "tar", ["-tzf", archive], config.repo).trimEnd().split("\n"), details = run("archive-types", "tar", ["-tvzf", archive], config.repo).trimEnd().split("\n");
  assert.equal(listing.length, details.length);
  assert.equal(new Set(listing).size, listing.length);
  listing.forEach((entry, index) => {
    assert.match(entry, /^package\/[A-Za-z0-9_./@-]+$/);
    assert.ok(!entry.split("/").some(part => part === "." || part === ".."));
    assert.ok(details[index].startsWith("-") || details[index].startsWith("d"));
  });
  mkdirSync(target);
  run("archive-extract", "tar", ["-xzf", archive, "-C", target], config.repo);
  return files(join(target, "package"));
}
function inputs(config, run) {
  const rows = payloads(config);
  const packedSource = Object.fromEntries(rows.map(row => {
    const rebuilt = files(join(config.evidence, "source-" + row.short, "package"));
    assertPackedSource(files(join(config.evidence, "unpacked-" + row.short, "package")), rebuilt);
    return [row.short, rebuilt];
  }));
  return {
    source: source(config, run), payloadManifest: hashFile(join(config.release, "payloads.json")),
    payloads: rows.map(({ name, version, archive, sha256 }) => ({ name, version, archive, sha256 })),
    driver: hashFile(self), fixture: hashFile(config.app),
    node: { executable: process.execPath, version: process.version, sha256: hashFile(process.execPath) },
    java: { root: config.java, release: hashFile(join(config.java, "release")) }, sdk: config.sdk,
    host: hostFiles(config.host),
    packedSource, installed: installed(config, rows), peers: peerFiles(config.host),
  };
}

export function inspectMap(map, host) {
  assert.equal(map.version, 3);
  assert.ok(Array.isArray(map.sources) && map.sources.length > 0);
  assert.ok(!map.sections, "Expected actual flat Metro packager map");
  assert.equal(typeof (map.sourceRoot ?? ""), "string");
  const root = slash(map.sourceRoot ?? "");
  assert.ok(!/^[a-z]+:/i.test(root), "Unexpected source-map URL");
  const sources = map.sources.map(value => {
    assert.equal(typeof value, "string");
    assert.ok(!/^[a-z]+:/i.test(slash(value)), "Unexpected source-map URL");
    const text = slash(resolve(host, root, slash(value)));
    assert.ok(!/\/packages\/ds-(?:react-native|iconography)\//.test("/" + text), `Workspace FSDS source reached release bundle: ${text}`);
    assert.ok(!/(?:^|\/)(?:__tests__|__mocks__)(?:\/|$)|(?:^|\/)test-react-native(?:-svg)?\.tsx$/.test(text), `Mock/test source reached release bundle: ${text}`);
    return text;
  });
  const prefix = slash(join(host, "node_modules/@fsds")) + "/";
  for (const file of sources.filter(file => file.includes("/node_modules/@fsds/"))) assert.ok(file.startsWith(prefix), `FSDS source escaped installed host: ${file}`);
  for (const entry of ["react-native/dist/index.js", "react-native/dist/primitives/index.js", "react-native/dist/tokens/index.js", "iconography/index.mjs"]) assert.ok(sources.includes(prefix + entry), `Required public entry absent: ${entry}`);
  for (const name of ["react-native", "react-native-svg"]) assert.ok(sources.some(file => file.startsWith(slash(join(host, "node_modules", name)) + "/")), `Actual ${name} absent from release map`);
  return sources;
}

export function androidTools(config) {
  const gradle = readFileSync(join(config.host, "android/build.gradle"), "utf8"), versions = {};
  for (const key of ["buildToolsVersion", "ndkVersion", "compileSdkVersion"]) {
    const found = new RegExp(`\\b${key}\\s*=\\s*["']?([0-9.]+)`).exec(gradle);
    assert.ok(found, `Template did not declare ${key}`);
    versions[key] = found[1];
  }
  const properties = {};
  for (const path of [`platforms/android-${versions.compileSdkVersion}`, `build-tools/${versions.buildToolsVersion}`, `ndk/${versions.ndkVersion}`]) {
    const file = join(config.sdk, path, "source.properties");
    assert.ok(existsSync(file), `Install Android prerequisite through SDK Manager: ${path}`);
    properties[path] = readFileSync(file, "utf8");
  }
  return { versions, properties };
}

function prepare(config, run) {
  assert.ok(!existsSync(config.host), "Use a fresh host directory");
  const before = source(config, run), rows = payloads(config);
  const repacked = join(config.evidence, "repacked");
  mkdirSync(repacked);
  for (const row of rows) {
    // A manifest SHA identifies an archive but cannot establish its source.
    // Rebuild through the package's real prepack and compare every shipped byte.
    run("source-pack", "pnpm", ["pack", "--pack-destination", repacked], join(config.repo, "packages/ds-" + row.short));
    const rebuilt = unpack(config, run, join(repacked, `fsds-${row.short}-${row.version}.tgz`), join(config.evidence, "source-" + row.short));
    const selected = unpack(config, run, row.archive, join(config.evidence, "unpacked-" + row.short));
    assertPackedSource(selected, rebuilt);
  }
  assert.deepEqual(source(config, run), before, "Source changed during package reconstruction");
  mkdirSync(dirname(config.host), { recursive: true });
  run("template", "corepack", ["pnpm", "dlx", "--", "@react-native-community/cli@20.2.0", "init", "FsdsPackedConsumer", "--version", "0.85.3", "--directory", config.host, "--skip-install", "--install-pods", "false", "--skip-git-init"], config.repo);
  const manifestFile = join(config.host, "package.json");
  assert.ok(existsSync(manifestFile), "CLI did not create the host");
  const manifest = json(manifestFile);
  manifest.packageManager = "pnpm@10.14.0";
  Object.assign(manifest.dependencies, pins, Object.fromEntries(rows.map(row => [row.name, "file:" + row.archive])));
  // Before registry publication, transitive FSDS dependencies must select the
  // same validated archives as the direct dependencies. Metro remains unaliased.
  manifest.pnpm = { ...manifest.pnpm, overrides: { ...manifest.pnpm?.overrides,
    ...Object.fromEntries(rows.map(row => [row.name, "file:" + row.archive])),
  } };
  Object.assign(manifest.devDependencies, { "@react-native/babel-preset": "0.85.3", "@react-native/metro-config": "0.85.3" });
  save(manifestFile, manifest);
  let app = readFileSync(config.app, "utf8");
  for (const [placeholder, value] of [["__FSDS_SOURCE_REVISION__", before.candidate], ["__FSDS_NATIVE_PAYLOAD_SHA256__", rows.find(row => row.short === "react-native").sha256], ["__FSDS_ICON_PAYLOAD_SHA256__", rows.find(row => row.short === "iconography").sha256]]) {
    assert.ok(app.includes(placeholder), `Fixture omitted ${placeholder}`);
    app = app.replaceAll(placeholder, value);
  }
  writeFileSync(join(config.host, "App.tsx"), app);
  writeFileSync(join(config.host, "metro.config.js"), `const {getDefaultConfig,mergeConfig}=require('@react-native/metro-config');\nmodule.exports=mergeConfig(getDefaultConfig(__dirname),{maxWorkers:2,resolver:{useWatchman:false}});\n`);
  writeFileSync(join(config.host, "babel.config.js"), `module.exports={presets:['module:@react-native/babel-preset']};\n`);
  writeFileSync(join(config.host, "android/local.properties"), "sdk.dir=" + config.sdk.replaceAll("\\", "\\\\").replaceAll(":", "\\:") + "\n");
  const gradleFile = join(config.host, "android/app/build.gradle"), gradle = readFileSync(gradleFile, "utf8");
  assert.match(gradle, /autolinkLibrariesWithApp\(\)/);
  writeFileSync(gradleFile, gradle + `\nreact {\n  nodeExecutableAndArgs = [${JSON.stringify(process.execPath)}]\n  extraPackagerArgs = ["--max-workers", "2"]\n  hermesFlags = ["-O", "-output-source-map"]\n}\n`);
  const wrapperFile = join(config.host, "android/gradle/wrapper/gradle-wrapper.properties");
  const wrapper = readFileSync(wrapperFile, "utf8");
  assert.match(wrapper, /distributionUrl=https\\:\/\/services\.gradle\.org\/distributions\/gradle-9\.3\.1-bin\.zip/);
  assert.ok(!wrapper.includes("distributionSha256Sum="));
  writeFileSync(wrapperFile, wrapper + "\ndistributionSha256Sum=b266d5ff6b90eada6dc3b20cb090e3731302e553a27c5d3e4df1f0d76beaff06\n");
  // RN0.85.3's included Gradle build requests Foojay0.5, which references
  // IBM_SEMERU removed in Gradle9. Pin the official compatible resolver using
  // Gradle's plugin-resolution API; installed native dependency bytes stay intact.
  // https://github.com/gradle/foojay-toolchains/blob/main/CHANGELOG.md
  writeFileSync(join(config.host, "android/fsds-toolchain.init.gradle"), `gradle.beforeSettings { settings ->\n  settings.pluginManagement.resolutionStrategy.eachPlugin { details ->\n    if (details.requested.id.id == "org.gradle.toolchains.foojay-resolver-convention") {\n      println("FSDS toolchain: Foojay " + details.requested.version + " -> 1.0.0")\n      details.useVersion("1.0.0")\n    }\n  }\n}\ngradle.beforeProject { project ->
  if (project.path == ":fsds_react-native") {
    // Keep Gradle outputs outside the installed package. Its full inventory
    // must still match the archive after the release build.
    project.layout.buildDirectory.set(project.rootProject.layout.buildDirectory.dir("fsds-input"))
  }
}
`);
  run("install", "corepack", ["pnpm", "install", "--ignore-workspace", "--node-linker=hoisted", "--ignore-scripts"]);
  for (const row of rows) {
    assert.deepEqual(files(join(config.host, "node_modules/@fsds", row.short)), files(join(config.evidence, "unpacked-" + row.short, "package")), `Installed ${row.name} differs from its archive`);
  }
  run("host-typecheck", join(config.host, "node_modules/.bin/tsc"), ["--noEmit"]);
  const current = inputs(config, run);
  assert.deepEqual(current.source, before, "Source changed during preparation");
  save(join(config.evidence, "prepared.json"), { config, inputs: current, identity: digest(current) });
}
export function assertInputAutolink(host, autolink, packageList) {
  const expected = join(host, "node_modules/@fsds/react-native");
  const dependency = autolink.dependencies["@fsds/react-native"];
  assert.equal(dependency?.root, expected, "Unexpected adapter root");
  const android = dependency.platforms?.android;
  assert.equal(android?.sourceDir, join(expected, "android"), "Unexpected adapter sources");
  assert.equal(android.packageInstance, "new FsdsInputPackage()", "Unexpected adapter instance");
  assert.equal(android.packageImportPath, "import com.fullstackds.input.FsdsInputPackage;", "Unexpected adapter import");
  assert.equal(packageList.match(/^\s*new com\.fullstackds\.input\.FsdsInputPackage\(\),?\s*$/gm)?.length, 1, "Expected one generated adapter registration");
}

function build(config, run, prepared) {
  assertBound(prepared, inputs(config, run));
  const tools = androidTools(config);
  run("java", join(config.java, "bin/java"), ["-version"]);
  run("gradle-version", "./gradlew", ["--version"], join(config.host, "android"));
  run("assemble-release", "./gradlew", ["--init-script", "fsds-toolchain.init.gradle", "assembleRelease", "--max-workers=2", "-PreactNativeArchitectures=arm64-v8a"], join(config.host, "android"));
  assertBound(prepared, inputs(config, run));
  const retained = {};
  for (const [name, path] of Object.entries({ apk: "outputs/apk/release/app-release.apk", bundle: "generated/assets/react/release/index.android.bundle", rawMap: "intermediates/sourcemaps/react/release/index.android.bundle.packager.map", hermesMap: "generated/sourcemaps/react/release/index.android.bundle.map" })) {
    const target = join(config.evidence, name + (name === "apk" ? ".apk" : name === "bundle" ? ".bundle" : ".map"));
    copyFileSync(join(config.host, "android/app/build", path), target);
    retained[name] = { path: target, sha256: hashFile(target) };
  }
  const sources = inspectMap(json(retained.rawMap.path), config.host);
  assert.equal(digest(run("apk-bundle", "unzip", ["-p", retained.apk.path, "assets/index.android.bundle"], config.host, true)), retained.bundle.sha256, "APK bundle differs from Gradle output");
  const badging = run("apk-badging", join(config.sdk, `build-tools/${tools.versions.buildToolsVersion}/aapt2`), ["dump", "badging", retained.apk.path]);
  assert.match(badging, /^package: name='com\.fsdspackedconsumer'/m);
  assert.match(badging, /^native-code: 'arm64-v8a'\s*$/m);
  const autolinkFile = join(config.host, "android/build/generated/autolinking/autolinking.json"), autolink = json(autolinkFile);
  assert.equal(realpathSync(autolink.dependencies["react-native-svg"].root), join(config.host, "node_modules/react-native-svg"));
  const packageList = join(config.host, "android/app/build/generated/autolinking/src/main/java/com/facebook/react/PackageList.java");
  assertInputAutolink(config.host, autolink, readFileSync(packageList, "utf8"));
  copyFileSync(packageList, join(config.evidence, "PackageList.java"));
  copyFileSync(autolinkFile, join(config.evidence, "autolinking.json"));
  save(join(config.evidence, "built.json"), { inputs: prepared.inputs, identity: prepared.identity, ...retained, tools, applicationId: "com.fsdspackedconsumer", sources, packageListSha256: hashFile(join(config.evidence, "PackageList.java")), autolinkingSha256: hashFile(join(config.evidence, "autolinking.json")) });
}
export function assertRetainedAutolink(config, built) {
  const metadata = join(config.evidence, "autolinking.json");
  const registration = join(config.evidence, "PackageList.java");
  assertFileHash(metadata, built.autolinkingSha256);
  assertFileHash(registration, built.packageListSha256);
  assertInputAutolink(config.host, json(metadata), readFileSync(registration, "utf8"));
}

function install(config, run, prepared, options) {
  assert.ok(options.serial && options.avd, "Explicit --serial and --avd are required");
  assert.match(options.serial, /^[A-Za-z0-9._:-]+$/);
  const built = json(join(config.evidence, "built.json")), current = inputs(config, run);
  assertBound(prepared, current);
  assertBound(built, current);
  assertRetainedAutolink(config, built);
  for (const name of ["apk", "bundle", "rawMap", "hermesMap"]) assertFileHash(built[name].path, built[name].sha256);
  const adb = (label, args) => run(label, join(config.sdk, "platform-tools/adb"), ["-s", options.serial, ...args]);
  assert.equal(adb("device-state", ["get-state"]).trim(), "device");
  const property = name => adb("property", ["shell", "getprop", name]).trim();
  const device = { serial: options.serial, sdk: property("ro.build.version.sdk"), abi: property("ro.product.cpu.abi"), qemu: property("ro.kernel.qemu"), avd: adb("avd", ["emu", "avd", "name"]).trim().split(/\r?\n/)[0] };
  assertDevice(device, options.avd);
  assert.match(adb("install", ["install", "-r", built.apk.path]), /^Success\s*$/m);
  const path = installedBasePath(adb("installed-path", ["shell", "pm", "path", built.applicationId]), built.applicationId);
  const target = join(config.evidence, "installed-base.apk");
  adb("pull-installed", ["pull", path, target]);
  assertFileHash(target, built.apk.sha256);
  save(join(config.evidence, "installed.json"), { identity: built.identity, apkSha256: built.apk.sha256, applicationId: built.applicationId, device, boundary: "Installation identity only; visible UI, pointer interaction and accessibility observations require separate evidence." });
}

export function main(argv = process.argv.slice(2)) {
  const stage = argv.shift(), options = {};
  while (argv.length) {
    const flag = argv.shift(), value = argv.shift();
    assert.match(flag ?? "", /^--(?:repo|host|evidence|release|source-commit|app|sdk|java|serial|avd)$/);
    assert.ok(value && !value.startsWith("--"), `Missing value for ${flag}`);
    assert.equal(options[flag.slice(2)], undefined, `Duplicate ${flag}`);
    options[flag.slice(2)] = value;
  }
  assert.ok(["prepare", "build", "install"].includes(stage), "Expected prepare|build|install");
  assert.ok(options.evidence, "--evidence is required");
  const [major, minor] = process.versions.node.split(".").map(Number);
  assert.ok(major === 22 && minor >= 19, "Use Node22 >=22.19");
  const evidence = resolve(options.evidence);
  mkdirSync(evidence, { recursive: true });
  let config, prepared;
  if (stage === "prepare") {
    for (const key of ["repo", "host", "release", "sdk", "java", "source-commit"]) assert.ok(options[key], `--${key} is required`);
    config = Object.fromEntries(["repo", "host", "release", "sdk", "java"].map(key => [key, resolve(options[key])]));
    config.app = resolve(options.app ?? join(dirname(self), "App.tsx"));
    config.evidence = evidence;
    config.sourceCommit = options["source-commit"];
    for (const value of Object.values(config)) assert.ok(!/[\r\n]/.test(value));
    assert.ok(!config.host.startsWith(config.repo + "/"), "Keep disposable host outside bound source worktree");
    assert.ok(evidence !== config.host && !evidence.startsWith(config.host + "/"), "Retain evidence outside disposable host");
    for (const key of ["repo", "release", "app", "sdk", "java"]) config[key] = realpathSync(config[key]);
  } else {
    prepared = json(join(evidence, "prepared.json"));
    config = prepared.config;
    assert.equal(config.evidence, evidence, "Prepared evidence directory moved");
  }
  const run = runner(config, stage);
  if (stage === "prepare") prepare(config, run);
  else if (stage === "build") build(config, run, prepared);
  else install(config, run, prepared, options);
}
if (process.argv[1] && resolve(process.argv[1]) === self) main();
