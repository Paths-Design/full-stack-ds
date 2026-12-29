import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, isAbsolute } from "node:path";
import { listComponentContracts } from "../../../packages/ds-codegen/src/contracts-fs.ts";
import { samples, assertSample } from "./public-inputs.mjs";
import { scenarios, assertExample } from "./scenarios.mjs";
import { contentCases, assertContent } from "./content.mjs";
import { recipes as disclosures, assertDisclosure } from "./disclosures.mjs";
import { recipes as overlays, assertOverlay } from "./overlays.mjs";
import { recipes as controls, obligations, assertControl } from "./controls.mjs";
import { assertMultiple } from "./multiple.mjs";
import { assertInteraction } from "./interactions.mjs";

export function exampleModules() {
  const root = new URL("./", import.meta.url);
  const modules = readdirSync(root).filter(name => name.endsWith(".mjs") && !name.endsWith(".test.mjs"));
  modules.push("../../../packages/ds-codegen/src/contracts-fs.ts");
  return Object.fromEntries(modules.sort().map(name => [name,
    createHash("sha256").update(readFileSync(new URL(name, root))).digest("hex")]));
}

// Check the entire esbuild input list, including inputs that a filter for the
// expected framework would silently drop. Only the entry point is virtual.
export function installedInputs({consumer, framework, inputs}, realpath) {
  const implementation = [];
  assert.ok(Array.isArray(inputs) && new Set(inputs).size === inputs.length, "invalid example inputs");
  for (const file of inputs) {
    if (file === "<stdin>") continue;
    assert.ok(/^node_modules\//.test(file) && !file.includes("\\")
      && !file.split("/").some(part => !part || part === "." || part === "..")
      && !file.includes("/packages/ds-"), "unexpected example input: " + file);
    const path = resolve(consumer, file);
    if (realpath) assert.equal(realpath(path), path, "linked example input: " + file);
    if (!file.includes("/@fsds/")) continue;
    if (file === "node_modules/@fsds/iconography/index.mjs") continue;
    assert.ok(file.startsWith("node_modules/@fsds/" + framework + "/dist/")
      && !file.includes("/node_modules/"), "escaped installed dist: " + file);
    implementation.push(path);
  }
  assert.ok(implementation.length, "installed example implementation required");
  return implementation;
}

// Styles enter the browser outside esbuild. Apply the same installation
// boundary and bind the exact CSS passed to the browser to the observations.
export function stylesheetInputs(framework) {
  const sheets = ["@fsds/tokens/tokens.css"];
  if (framework !== "lit") sheets.push("@fsds/" + framework + "/styles.css");
  return sheets;
}

export function assertStylesheet(specifier, file) {
  const owner = specifier.split("/")[1];
  const folder = owner === "tokens" ? "generated" : "dist";
  assert.ok(typeof file === "string" && file.startsWith("node_modules/@fsds/" + owner + "/" + folder + "/")
    && file.endsWith(".css") && !file.includes("\\") && !file.includes("/node_modules/")
    && !file.split("/").some(part => !part || part === "." || part === ".."),
    "stylesheet outside installed package: " + specifier);
}

// This detects misplaced cells and stale runner inputs. The candidate verifier
// must independently match the installation to approved archive integrities.
export function exampleRunIdentity(report) {
  const {framework, consumer, browser, node, package: version, integrity,
    runnerModules, implementation, runId} = report;
  assert.match(runId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, "missing example run ID");
  assert.ok(isAbsolute(consumer) && resolve(consumer) === consumer, "invalid example consumer");
  assert.equal(browser?.engine, "chromium", "unexpected example engine");
  assert.match(browser.version, /^\d+(?:\.\d+)+$/, "missing browser version");
  assert.match(node, /^\d+\.\d+\.\d+$/, "missing Node version");
  assert.match(version, /^\d+\.\d+\.\d+(?:[-+][0-9a-zA-Z.+-]+)?$/, "missing package version");
  assert.match(integrity, /^sha512-[A-Za-z0-9+/]{86}==$/, "missing package integrity");
  assert.deepEqual(runnerModules, exampleModules(), "stale example modules");
  assert.equal(report.runnerSha256, runnerModules["verify.mjs"], "stale example runner");
  assert.deepEqual(implementation, installedInputs(report), "example bundle inputs disagree");
  assert.ok(Array.isArray(report.styles), "missing example stylesheets");
  assert.deepEqual(report.styles.map(sheet => sheet.specifier), stylesheetInputs(framework),
    "unexpected example stylesheets");
  for (const {specifier, file, sha256} of report.styles) {
    assertStylesheet(specifier, file);
    assert.match(sha256, /^[a-f0-9]{64}$/, "missing stylesheet digest");
  }
  return createHash("sha256").update(JSON.stringify([framework, runId, consumer, node, browser,
    version, integrity, runnerModules, report.inputs, implementation, report.styles])).digest("hex");
}

// Bind each observation to its run before writing either artifact. This
// catches accidental substitutions, not someone rewriting both digests.
export function observationDigest(runIdentity, {component, id, facts, passed, error}) {
  return createHash("sha256").update(JSON.stringify([runIdentity, component, id, facts, passed, error])).digest("hex");
}

export function assertExampleRun(report) {
  const identity = exampleRunIdentity(report);
  for (const cell of report.cells) {
    assert.equal(cell.runIdentity, identity, "example from a different installation or run: " + cell.component);
    assert.equal(cell.observationSha256, observationDigest(identity, cell),
      "example observation differs: " + cell.component);
  }
}

// Derive the required set from the authored scenarios, independently of
// which browser probes returned observations.
function definitions(framework) {
  assert.ok(["react", "vue", "svelte", "angular", "lit"].includes(framework), "unknown framework");
  const cases = new Map();
  function add({component, id}, check, keys = [], callbacks = [], supplied = keys) {
    assert.ok(!cases.has(component), "duplicate example for " + component);
    const names = (kind, values) => values.map(key =>
      [framework, component, kind, encodeURIComponent(key)].join(":"));
    const identity = {
      component, id,
      obligationIds: [...names("prop", keys), ...names("callback", callbacks)],
      unverifiedObligationIds: names("prop", supplied.filter(key => !keys.includes(key))),
    };
    cases.set(component, {identity, check});
  }
  for (const entry of scenarios) add(entry, assertExample, entry.keys);
  for (const entry of contentCases) add(entry, assertContent, entry.keys);
  for (const entry of disclosures) {
    const keys = {List: ["as"], Accordion: ["collapsible"], Popover: [], Tooltip: []};
    add(entry, assertDisclosure, keys[entry.component], [], Object.keys(entry.tree.props ?? {}));
  }
  const overlayKeys = {
    Dialog: ["defaultOpen", "ariaLabel", "closeLabel"],
    Sheet: ["defaultOpen", "ariaLabel", "closeLabel"],
    Toast: ["regionLabel", "dismissLabel", "open"],
    Walkthrough: ["steps", "label", "nextLabel", "skipLabel", "previousStepLabel"],
  };
  for (const entry of overlays) {
    const callbacks = entry.component === "Walkthrough"
      ? ["onStepChange", "onNext", "onPrevious", "onSkip"] : ["onOpenChange"];
    add(entry, assertOverlay, overlayKeys[entry.component], callbacks, Object.keys(entry.props));
  }
  add({component: "Select", id: "controlled-multiple-selection"},
    (_, facts) => assertMultiple(facts), ["multiple", "value"], ["onChange"]);
  for (const entry of controls) {
    add(entry, assertControl);
    Object.assign(cases.get(entry.component).identity, obligations(framework, entry.component));
  }
  add({component: "NavTree", id: "valid-list-composition"}, (component, facts) => {
    assert.equal(facts.fixtureKind, framework === "lit" ? "literal-nested" : "native-flat",
      "NavTree composition must match the installed framework");
    assertInteraction(component, facts);
  }, ["label"]);
  add({component: "Command", id: "filtered-activation"}, assertInteraction, ["shouldFilter", "filter"]);
  add({component: "OTP", id: "completion"}, assertInteraction, ["length"], ["onChange", "onComplete"]);
  for (const entry of samples) {
    add(entry, assertSample, entry.keys, entry.callbacks, Object.keys(entry.props));
  }
  const root = fileURLToPath(new URL("../../../packages/ds-contracts/", import.meta.url));
  const corpus = listComponentContracts(root).map(c => c.name);
  assert.ok(corpus.length > 0, "component contracts unavailable");
  assert.deepEqual([...cases.keys()].sort(), corpus.sort(), "each web contract needs an installed example");
  return cases;
}

export function expectedExamples(framework) {
  return Array.from(definitions(framework).values(), entry => entry.identity);
}

function checkFacts(entry, facts) {
  assert.ok(facts && typeof facts === "object" && !Array.isArray(facts), "missing example facts");
  entry.check(entry.identity.component, facts);
}

export function observeExample(framework, component, facts) {
  const entry = definitions(framework).get(component);
  assert.ok(entry, "unknown example " + component);
  try {
    checkFacts(entry, facts);
    return {...entry.identity, facts, passed: true};
  } catch (error) {
    return {...entry.identity, facts, passed: false, error: error.stack ?? String(error)};
  }
}

export function verifyExampleCoverage(framework, cells) {
  const pending = definitions(framework);
  assert.ok(Array.isArray(cells) && cells.length > 0, "missing examples");
  for (const {component, id, obligationIds, unverifiedObligationIds} of cells) {
    const expected = pending.get(component);
    assert.ok(expected, "unexpected or duplicate example " + component);
    assert.deepEqual({component, id, obligationIds, unverifiedObligationIds},
      expected.identity, "wrong scenario or obligations for " + component);
    pending.delete(component);
  }
  assert.deepEqual([...pending.keys()], [], "missing required examples");
}

export function verifyExamples(framework, report) {
  assert.equal(report.passed, true, "missing example run success");
  assertExampleObservations(framework, report);
}

export function assertExampleObservations(framework, report) {
  assert.equal(report.framework, framework, "wrong example framework");
  assert.equal(report.schemaVersion, 2, "wrong example schema");
  assert.equal(report.error, undefined, "failed example run");
  assert.deepEqual(report.errors, [], "all example phases complete without page errors");
  verifyExampleCoverage(framework, report.cells);
  const failed = report.cells.filter(c => c.passed !== true || c.error !== undefined);
  assert.deepEqual(failed.map(c => c.component), [], "public example failed");
  const expected = definitions(framework);
  for (const cell of report.cells) checkFacts(expected.get(cell.component), cell.facts);
  assertExampleRun(report);
}
