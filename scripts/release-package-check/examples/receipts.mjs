import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { listComponentContracts } from "../../../packages/ds-codegen/src/contracts-fs.ts";
import { samples, assertSample } from "./public-inputs.mjs";
import { scenarios, assertExample } from "./scenarios.mjs";
import { contentCases, assertContent } from "./content.mjs";
import { recipes as disclosures, assertDisclosure } from "./disclosures.mjs";
import { recipes as overlays, assertOverlay } from "./overlays.mjs";
import { recipes as controls, obligations, assertControl } from "./controls.mjs";
import { assertMultiple } from "./multiple.mjs";
import { assertInteraction } from "./interactions.mjs";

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
}
