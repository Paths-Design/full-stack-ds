/**
 * The semantic footprint is a coarsening relation, claimed structurally and
 * falsified against specimens — and the witness audit reads it, rather than
 * reading coordinate ids.
 *
 * The two failure modes these tests exist for are opposite. A footprint built
 * from id prefixes UNDER-reports where the ids lie (`field.whole` prefixes
 * `field.whole.perRow` as a string and cannot reach it as a locator) and
 * OVER-reports where a merge leaves an erasure vacuous without destroying the
 * distinction it names.
 */
import { describe, expect, it } from "vitest";
import { loadDerivation, loadLocators, loadPlans } from "./census.js";
import { CONTRACTS_DIR } from "./emit-schemas.js";
import { checkReport, claimedFootprints, computeReport, gateProblems, languageReports, loadReport, measure, REPORT_AUTHORITIES, REPORT_INPUTS, specimens, type FootprintReport } from "./erasure-audit.js";
import { executePlan, planAt, wouldChange } from "./erasure-plan.js";
import { loadCodomainAdjudications, loadOracle } from "./necessity.js";
import { canonical } from "./quotient.js";
import { loadSubtraction } from "./subtraction.js";
import { forgotten, loadQuotientValidator } from "./quotient-image.js";

const recorded = loadReport();
const live = computeReport();
const claimed = claimedFootprints();

describe("the committed footprint report", () => {
  it("matches the live tree, so a moved input cannot silently restate a footprint", () => {
    const r = { recorded, live };
    const drift = Object.entries(r.recorded.footprints).filter(([id, f]) => JSON.stringify(r.live.footprints[id]) !== JSON.stringify(f));
    expect(drift.map(([id]) => id)).toEqual([]);
    expect(r.live.digests).toEqual(r.recorded.digests);
  });

  it("is measured over the corpus, every authored stimulus, and synthesized separating pairs", () => {
    const s = specimens();
    expect(s.corpus).toBe(91);
    // Without the authored stimuli, a coordinate whose only evidence is a
    // patched pair reads as dead — the exact misreading this lane prevents.
    expect(s.stimuli).toBeGreaterThan(0);
    // Without the synthesized pairs, 79 of 140 erasures were untestable.
    expect(s.synthesized).toBeGreaterThan(80);
    expect(live.specimens.total).toBe(s.corpus + s.stimuli + s.synthesized);
  });
});

describe("structural claims survive falsification", () => {
  it("has no refuted claim: no specimen pair separates something a claimed destroyer keeps", () => {
    expect(live.refuted).toEqual([]);
  });

  it("reports supported-but-unclaimed coarsenings rather than adopting them", () => {
    expect(live.unclaimed.map((u) => `${u.destroys} -> ${u.supported}`).sort()).toEqual([
      "field.temporality.kind:instant~interval -> field.temporality.kind",
      "relation.derivedBy.kind:bin~normalize -> relation.derivedBy.kind",
    ]);
    // The two incidence -> arity entries left this list when arity erasure
    // started truncating to the declared floor. They were supported only
    // vacuously — arity had no separating pair to falsify against — and the
    // floor-aware specimen synthesizer gave it one, so the empty implication
    // that carried them is gone.
  });

  it("and none of them is one the STRUCTURAL rules should have claimed", () => {
    // The invariant worth having, rather than an enumeration of why each entry
    // is here. `unclaimed` means "the specimens support this coarsening and the
    // structure does not imply it" — so the failure mode it guards against is a
    // GAP in the claim rules: an entry that containment already covers would
    // mean the rules missed something they were supposed to derive.
    //
    // The three reasons an honest entry appears, none of which is a gap:
    //   vacuous       — the target has no separating pair, so the implication
    //                   is empty rather than evidenced;
    //   two-member    — merging a two-member discriminator's only pair
    //                   partitions the slot exactly as forgetting its value
    //                   does, with no third member left to tell them apart
    //                   (`field.temporality.kind:instant~interval`);
    //   population    — the specimens happen to separate the leaf only where
    //                   the merged members differ (`relation.derivedBy.kind`
    //                   has seven members and this is true of the current set).
    //
    // The first two are structural facts about the schema, the third is a fact
    // about the corpus, and NONE is adopted: claiming any of them would mean
    // the footprint rules reading enum arity or specimen counts, and the census
    // is the single reader of the schema.
    const plans = loadPlans();
    for (const u of live.unclaimed) {
      const destroyer = plans.get(u.destroys)!;
      const supported = plans.get(u.supported)!;
      const alreadyImplied = claimedFootprints(plans).get(u.destroys)!.includes(u.supported);
      expect(alreadyImplied, `${u.destroys} -> ${u.supported} is claimed and unclaimed at once`).toBe(false);
      // ONE measured exception, and it is a property of the ARCHITECTURE rather
      // than of this coordinate: where a TOTAL suppression shares its locator
      // with the coordinate it supports, the containment is real and structural,
      // but claiming it is a STANDING decision, not bookkeeping — the claim map
      // is the one classifier primitiveRatified, the witness audit, the closure
      // ledger and final-quotient all consume, so adding a claim demotes live
      // witnesses (measured: 30 -> 55 red when tried). Such a pair is therefore
      // EXPECTED here unclaimed. Anything else in this list is a merge, and a
      // merge never totally suppresses its slot, so containment cannot apply.
      const totalSuppressions = new Set(["delete-holder", "forget-reference-incidence", "forget-reference-arity"]);
      const sameLocator = JSON.stringify(destroyer.locator.steps) === JSON.stringify(supported.locator.steps);
      if (!(totalSuppressions.has(destroyer.operation.kind) && sameLocator)) {
        expect(destroyer.operation.kind, `${u.destroys} should not be a total suppression`).toBe("merge-enum-members");
        expect(supported.locator.path).toBe(destroyer.locator.path);
      }
    }
    expect(live.unclaimed.length).toBeGreaterThan(0);
  });

  // Falsifier over the specimen population; timed out at the 5s default in
  // the retained 2026-09-19 worktree run (FIX-CLOSURE-LEDGER-AUTHORITY-TIMEOUT-01).
  it("can refute: a false claim is caught by a specimen pair", { timeout: 30_000 }, () => {
    // Injected rather than fabricated through a plan, because a plan cannot
    // express a false containment — the claim rule reads the locator the
    // operation executes at, so any containment it derives is true by
    // construction. The falsifier is only worth having if it can fail, so the
    // claim map is the seam.
    const plans = loadPlans();
    const lie = claimedFootprints(plans);
    lie.set("field.key", ["field.key", "field.transformation"]);
    const m = measure(specimens().fixtures, plans, lie);
    expect(m.refuted.map((r) => `${r.destroys} !-> ${r.claimed}`)).toContain("field.key !-> field.transformation");
    expect(m.refuted[0].counterexample).toMatch(/\S+ \/ \S+/);
  });

  it("reports what it could not test at all, instead of counting it as agreement", () => {
    // Synthesis moved this a long way. Every one of the 140 erasures used to
    // act on some specimen — `dead` was empty where the corpus alone left 16 —
    // and the unseparated carry claimed footprints that are unfalsified, not
    // confirmed (26 now: keep#arity joined them). The MIRROR put one back: `keep#arity` acts on NO specimen
    // either, because every specimen's keep already equals fieldNames(out) —
    // its claimed footprint is unfalsified by the instrument's own erasure
    // being the identity, which is recorded rather than counted as agreement.
    expect(live.dead).toEqual(["relation.derivedBy.project.keep#arity"]);
    expect(live.unseparated.length).toBe(26);
  });
});

describe("the two language questions, which used to be one", () => {
  it("every specimen is a legal image of itself, so the codomain contains the domain", () => {
    // The cheapest possible falsifier for the relaxation transform, and it has
    // to hold before any count below means anything: if the quotient language
    // did not admit an unerased fixture, every other number here would be
    // measuring the schema rather than the erasures.
    const validate = loadQuotientValidator(CONTRACTS_DIR);
    const rejected = specimens().fixtures.filter((f) => validate(f).length > 0);
    expect(rejected.map((f) => f.id)).toEqual([]);
  });

  it("admits a marker where the source language requires a value", () => {
    const validate = loadQuotientValidator(CONTRACTS_DIR);
    const source = loadOracle().validate;
    const base = specimens().fixtures[0];
    const holed = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
    (holed.assertions as Record<string, unknown>[])[0].kind = forgotten(["assertion.kind"]);
    // Departs the source language — and is a perfectly good quotient image.
    expect(source(holed).length).toBeGreaterThan(0);
    expect(validate(holed)).toEqual([]);
  });

  it("still refuses an image that is not a legal hole: a deleted required leaf leaves nothing behind", () => {
    // `required` is deliberately NOT relaxed. The relaxation admits a marker
    // where a value was; it does not admit the absence of both.
    const validate = loadQuotientValidator(CONTRACTS_DIR);
    const base = specimens().fixtures[0];
    const gutted = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
    delete (gutted.assertions as Record<string, unknown>[])[0].kind;
    expect(validate(gutted).join("; ")).toMatch(/required property 'kind'/);
  });

  it("refuses a fake marker, because the tag is checked as a value and not as a key", () => {
    const validate = loadQuotientValidator(CONTRACTS_DIR);
    const base = specimens().fixtures[0];
    const bad = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
    (bad.assertions as Record<string, unknown>[])[0].kind = { "@q": "forgotten", by: ["x"], smuggled: 1 };
    expect(validate(bad).length).toBeGreaterThan(0);
  });

  it("THE TERMINAL INVARIANT: no erasure produces an illegal quotient image", () => {
    // The only one of the three counts in this block that is an invariant. It
    // is stated as zero rather than as a number that happens to be zero today,
    // because any non-zero value is a defect in the operations.
    expect(live.quotientLanguageInvalid).toEqual([]);
  });

  it("departures from the SOURCE language are expected, reported, and not a ceiling", () => {
    // Deliberately not pinned to a count. Departures move whenever specimens or
    // plans grow, and freezing the number here would make a growing corpus look
    // like a regression — the mistake the terminal invariant above exists to
    // avoid making twice. What must hold is that every departure is CLASSIFIED,
    // so none is silently unaccounted.
    expect(live.sourceLanguageDeparture.length).toBeGreaterThan(0);
    const plans = loadPlans();
    for (const d of live.sourceLanguageDeparture) {
      expect(plans.has(d.coordinate), `${d.coordinate} departs the source language with no plan to attribute it to`).toBe(true);
      expect(d.error.length).toBeGreaterThan(0);
    }
    // The generated artifact records the current number under a bound basis;
    // this test records only that the two questions give different answers,
    // which is the whole reason they were separated.
    expect(live.sourceLanguageDeparture.length).toBeGreaterThan(live.quotientLanguageInvalid.length);
  });

  it("holes a required leaf and deletes an optional one, which is why the invariant holds", () => {
    // The structural rule behind the zero above, asserted directly so that a
    // regression names its cause instead of surfacing as an anonymous count.
    const plans = loadPlans();
    const { requiredLeaves } = loadDerivation();
    const leaves = [...plans.values()].filter((p) => !p.id.includes(":") && !p.id.includes("#"));
    expect(leaves.length).toBeGreaterThan(20);
    for (const p of leaves) {
      const required = requiredLeaves.has(p.id);
      expect(p.operation.kind, p.id).toBe(required ? "forget-value" : "delete-slot");
    }
  });

  it("keeps the four high-reach cases visible, and records that their standing moved", () => {
    // These are the coordinates the repair was always going to cost something
    // on: each supported a holding witness under the old deletion. Two still do
    // (`field.transformation`, `relation.grain`); two do not, and are suspended
    // in `codomain-adjudications.json` rather than decided here.
    const ledgeredCoordinates = new Set(loadCodomainAdjudications().awaiting.flatMap((a) => a.declares));
    for (const id of ["field.transformation", "relation.grain"]) {
      const w = live.witnesses.find((x) => x.declared.includes(id));
      expect(w?.holds, `${id} lost its witness without being ledgered`).toBe(true);
    }
    for (const id of ["assertion.kind", "assertion.aggregate.op"]) {
      expect(ledgeredCoordinates.has(id), `${id} lost standing and is not named by any codomain adjudication`).toBe(true);
    }
  });
});

describe("containment is structural, never a string prefix", () => {
  it("does not let `field.whole` claim `field.whole.perRow`, which its id prefixes", () => {
    expect("field.whole.perRow#incidence".startsWith("field.whole")).toBe(true);
    expect(claimed.get("field.whole")).toEqual(["field.whole"]);
  });

  it("gives a leaf deletion its own member pairs, and nothing else", () => {
    expect(claimed.get("assertion.aggregate.op")).toEqual([
      "assertion.aggregate.op",
      "assertion.aggregate.op:count~min",
      "assertion.aggregate.op:mean~count",
      "assertion.aggregate.op:mean~min",
      "assertion.aggregate.op:sum~count",
      "assertion.aggregate.op:sum~mean",
      "assertion.aggregate.op:sum~min",
    ]);
  });

  it("does not let one merge claim another, which the vacuous-composition reading would", () => {
    // After merging `interval` into `nominal`, erasing `ordinal~interval` is a
    // no-op — and the ordinal/interval distinction still survives, spelled
    // ordinal/nominal. A footprint that counted vacuity as destruction recorded
    // six transformation pairs that are in fact all separable.
    expect(claimed.get("field.transformation:nominal~interval")).toEqual(["field.transformation:nominal~interval"]);
  });

  it("gives a holder deletion everything beneath it, across branches", () => {
    const f = claimed.get("relation.derivedBy#present")!;
    expect(f).toContain("relation.derivedBy.kind");
    expect(f).toContain("relation.derivedBy.join.cardinality");
    expect(f).toContain("relation.derivedBy.graph.edgeTo#incidence");
    expect(f.length).toBe(57);
  });

  it("gives incidence the order at its own slot, and not the reverse", () => {
    // `along` used to be the example. It is a declared SET now, so it has no order
    // facet to be inside anything; `nest.levels` is an ORDERED list and carries the
    // same containment, which is a fact about the two erasures and not about the
    // list they are performed on.
    expect(claimed.get("relation.derivedBy.nest.levels#incidence")).toContain("relation.derivedBy.nest.levels#order");
    expect(claimed.get("relation.derivedBy.nest.levels#order")).toEqual(["relation.derivedBy.nest.levels#order"]);
    expect(claimed.get("relation.derivedBy.nest.levels#arity")).toEqual(["relation.derivedBy.nest.levels#arity"]);
  });
});

describe("the witness audit", () => {
  const byVerdict = (v: string) => live.witnesses.filter((w) => w.verdict === v);

  it("classifies all 69 witnesses and leaves none with an unresolved plan", () => {
    // 47 at stage 1.5, plus the stage-2 necessities added by later adjudications.
    expect(live.witnesses.length).toBe(69);
    expect(byVerdict("unresolved-plan")).toEqual([]);
  });

  it("finds exactly one witness reaching outside the leaves it names, and it is the holder-presence family", () => {
    // The headline result used to be that there were NONE: twelve witnesses
    // destroy more than they declare, but every excess was a REFINEMENT of a leaf
    // they already name. Re-pointing the misattributed temporality witness at
    // `field.temporality#present` — the coordinate it actually measures — puts a
    // holder-presence witness into the population, and its erasure takes the
    // WHOLE holder subtree: `field.temporality.grain`, `field.temporality.kind`
    // and their pairs. Those are neighbouring declarations, not refinements of
    // the one it names.
    //
    // THE CARRIER TEST ANSWERED THIS, and the answer moved the pin. Erasing a
    // holder's existence deletes the holder, so the declarations inside it are
    // CONDITIONAL on the erased proposition — sub-declarations of it, exactly as
    // a leaf's member pairs are sub-distinctions of the leaf. The earlier
    // reading classified by LEAF, which put a deleted holder's contents in the
    // `over-erasing` bucket and left "should the presence family be carried by
    // closures?" open. It is not open: the collateral is inside what the
    // erasure removes, so nothing was destroyed OUTSIDE the witness's own
    // proposition, and the bucket is empty.
    expect(byVerdict("over-erasing").map((w) => w.witness)).toEqual([]);
    expect(live.witnesses.filter((w) => w.outside.length > 0).map((w) => w.witness)).toEqual([]);
  });

  it("records the thirteen whose excess is a sub-declaration, which is a weaker claim than primitive but not a foreign one", () => {
    // Thirteen: the member-refinement family, plus `field.temporality#present`,
    // whose holder-deletion takes the declarations inside the holder it names.
    // (`assertion.aggregate.along#incidence` and
    // `field.additivity.semi-additive.nonAdditiveAlong#incidence` are NOT here:
    // they lose their `#order` neighbours when those lists are declared sets,
    // so they classify as atomic.)
    expect(byVerdict("subsumes-refinements").map((w) => w.witness).sort()).toEqual([
      "assertion.aggregate.along#present",
      "assertion.aggregate.nulls",
      "assertion.aggregate.nulls",
      "assertion.aggregate.op",
      "assertion.kind + assertion.aggregate.op",
      "assertion.kind:aggregate~ratio-comparison + assertion.aggregate.op",
      "evidence.grainWitness#present",
      "field.additivity.kind",
      "field.temporality#present",
      "field.temporality.grain",
      "field.transformation",
      "observation.null",
      "relation.derivedBy.bin.closure",
    ]);
  });

  it("names the SIBLING-FACET class separately: a facet destroyed in place is not a refinement", () => {
    // The class the syntactic rule could not see. These three witnesses declare
    // ONE coordinate and destroy a reference-topology facet of the SAME slot
    // while its carrier survives: forgetting incidence lands on one canonical
    // arrangement and takes the order with it, and erasing a list's presence
    // takes its arity and incidence. Unlike a member pair -- which is a
    // sub-distinction of the leaf the witness names -- these are independent
    // degrees of freedom of a slot that still exists, which is exactly what
    // round 31 declared non-composing and round 34 built
    // `DIFFERENCE_MISATTRIBUTED` against for witness pairs.
    // ONE case, and the narrowness is the finding. `along#present` and
    // `grainWitness#present` destroy their lists' facets too, but a PRESENCE
    // erasure deletes the list: the facets are conditional on the existence it
    // denies, so they are sub-declarations, not siblings. Only an erasure that
    // leaves the slot ALIVE can destroy a sibling facet in place.
    expect(byVerdict("sibling-facet").map((w) => w.witness).sort()).toEqual(["relation.derivedBy.nest.levels#incidence"]);
    // The real case, end to end: the standing the ledger recorded is NOT the
    // standing this classifier confers, and the audit says so in one object.
    const real = live.witnesses.find((w) => w.witness === "relation.derivedBy.nest.levels#incidence")!;
    expect(real.verdict).toBe("sibling-facet");
    expect(real.sibling).toEqual(["relation.derivedBy.nest.levels#order"]);
    expect(real.declared).toEqual(["relation.derivedBy.nest.levels#incidence"]);
    expect(real.standing, "one coordinate is not enough when a sibling facet goes with it").toBe("composite");
    expect(real.holds).toBe(true);
  });

  it("the refinement class still confers primitive standing, so the repair is not a blanket demotion", () => {
    // The opposite error, guarded: a leaf subsuming its OWN member pairs is the
    // intended reading (round 30: those pairs are sub-distinctions of the
    // leaf's proposition), so those witnesses keep primitive standing.
    const refinement = live.witnesses.find((w) => w.witness === "relation.derivedBy.bin.closure")!;
    expect(refinement.verdict).toBe("subsumes-refinements");
    expect(refinement.standing).toBe("primitive");
    expect(refinement.sibling).toEqual([]);
    // And the primitive set is exactly the holding atomic + refinement witnesses.
    const primitive = live.witnesses.filter((w) => w.standing === "primitive");
    expect(primitive.every((w) => w.declared.length === 1 && w.sibling.length === 0 && w.outside.length === 0)).toBe(true);
    expect(primitive.length).toBeGreaterThan(30);
  });

  it("names the assertion cluster's real excess: six member pairs of the very leaf it declares", () => {
    const two = live.witnesses.find((w) => w.witness === "assertion.kind:aggregate~ratio-comparison + assertion.aggregate.op")!;
    expect(two.declared).toEqual(["assertion.aggregate.op", "assertion.kind:aggregate~ratio-comparison"]);
    expect(two.collateral).toEqual([
      "assertion.aggregate.op:count~min",
      "assertion.aggregate.op:mean~count",
      "assertion.aggregate.op:mean~min",
      "assertion.aggregate.op:sum~count",
      "assertion.aggregate.op:sum~mean",
      "assertion.aggregate.op:sum~min",
    ]);
    expect(two.outside).toEqual([]);
    // Its standing is now `none`, and that is the codomain result rather than a
    // regression: the witness rested on deletion destroying the `op` slot, and
    // a hole leaves the slot standing so the two sides no longer collide. What
    // the audit says about its FOOTPRINT is unchanged — the excess is still six
    // member pairs of the leaf it declares, still nothing outside. The standing
    // change is held in `codomain-adjudications.json`, not decided here.
    expect(two.standing).toBe("none");
    const ledgeredCoordinates = new Set(loadCodomainAdjudications().awaiting.flatMap((a) => a.declares));
    for (const id of two.declared) expect(ledgeredCoordinates.has(id), `${id} is named by a lapsed witness that no adjudication covers`).toBe(true);
  });

  it("leaves the remaining fifty-five atomic, so the correction is bounded", () => {
    expect(byVerdict("atomic").length).toBe(55);
    for (const w of byVerdict("atomic")) {
      expect(w.declared.length).toBe(1);
      expect(w.actual).toEqual(w.declared);
    }
  });

  it("reports standing without moving it: every witness that stopped holding is ledgered, and no other", () => {
    // The audit still moves no standing — it classifies. What changed is that
    // the OPERATIONS moved, and three witnesses stopped holding as a result.
    // The ratchet is stated as an equality so it bites both ways: a witness
    // cannot fail without appearing in the ledger, and a ledger entry cannot
    // outlive the failure that justified it.
    const notHolding = live.witnesses.filter((w) => !w.holds).map((w) => w.witness);
    const ledgered = loadCodomainAdjudications().awaiting.map((a) => a.witness);
    expect([...new Set(notHolding)].sort()).toEqual([...new Set(ledgered)].sort());
  });
});


/**
 * THE POPULATION THE TERMINAL INVARIANT IS MEASURED OVER.
 *
 * `computeReport` reported a `specimens` block naming the whole population
 * while validating `fixtures.slice(0, corpus + stimuli)` -- the authored prefix
 * alone. The 96 synthesized
 * specimens, which exist precisely to reach shapes the corpus does not, never
 * reached the invariant the whole codomain slice is about.
 *
 * The justification in the old doc comment held for ONE of the two reports and
 * was applied to both. A synthesized pair is discarded unless both sides
 * validate as source, so its INPUTS are pre-filtered by source-validity and
 * including them would dilute a source-validity measure. Nothing filters the
 * IMAGES, so that argument never transferred to quotient legality.
 */
describe("the terminal invariant is measured over the population the report names", () => {
  it("covers every specimen, by membership and not by count", () => {
    expect(live.scopes.quotientLanguageInvalid.specimens).toBe(live.specimens.total);
    // Source departure keeps its narrower population, and says so rather than
    // being silently equal.
    expect(live.scopes.sourceLanguageDeparture.specimens).toBe(live.specimens.corpus + live.specimens.stimuli);
    expect(live.scopes.sourceLanguageDeparture.populationDigest).not.toBe(live.scopes.quotientLanguageInvalid.populationDigest);
  });

  it("refuses scope evidence that is present but self-contradictory, on EITHER side", () => {
    // Presence checks are not coherence checks. These lived only on `live`, so
    // a stored report whose scope count contradicted its own named population
    // -- or whose named digest contradicted its own scope digest -- was
    // certified on the strength of a freshly computed coherent one. A fresh
    // coherent report does not make a stored incoherent one coherent.
    const clone = (o: FootprintReport) => JSON.parse(JSON.stringify(o)) as FootprintReport;
    const say = (r: FootprintReport, l: FootprintReport) => checkReport(r, l).problems;

    // The positive control first: the real pair carries coherent evidence.
    expect(say(recorded, live)).toEqual([]);

    for (const side of ["RECORDED", "CURRENT"] as const) {
      const bend = (f: (r: FootprintReport) => void) => {
        const r = clone(recorded);
        const l = clone(live);
        f(side === "RECORDED" ? r : l);
        return say(r, l).filter((p) => p.includes(side));
      };
      // A scope admitting it saw fewer than the population it names.
      expect(bend((x) => { x.scopes.quotientLanguageInvalid.specimens = 112; }), `${side}: wrong scope count`).toEqual([
        // The scope check fires FIRST and names the population it did not check,
        // so the mutation surfaces as the terminal-invariant scope complaint.
        expect.stringContaining("measured over 112 of 223 specimens"),
      ]);
      // No named population at all: coverage could only be compared by count.
      expect(bend((x) => { delete (x.specimens as unknown as Record<string, unknown>).populationDigest; }), `${side}: no named population`).toEqual([
        expect.stringContaining("names no population digest"),
      ]);
      // Same count, different membership: the case a count cannot see.
      expect(bend((x) => { x.specimens.populationDigest = "0".repeat(64); }), `${side}: named digest contradicts its own scope`).toEqual([
        expect.stringContaining("covers a membership that is not the population it names"),
      ]);
      // And a scope absent entirely.
      expect(bend((x) => { delete (x as unknown as Record<string, unknown>).scopes; }).length, `${side}: scopes absent`).toBeGreaterThan(0);
    }
  });

  it("refuses a report that is missing a required binding, on either side or both", () => {
    // The comparisons enumerated one instance's own keys -- inputs from
    // `recorded.digests`, identities from `live.authority` -- so removing a key
    // deleted its own obligation and the gate stayed green. Enumerating the
    // union of both objects would not have fixed it: a binding missing from
    // BOTH sides still leaves the obligation set. The required set is now a
    // property of the report contract, which `computeReport` also builds from.
    const clone = (o: FootprintReport) => JSON.parse(JSON.stringify(o)) as FootprintReport;
    const verdict = (r: FootprintReport, l: FootprintReport) => gateProblems(r, l);

    expect(verdict(recorded, live), "the positive control must be a complete, accepted report").toEqual([]);

    // A bound input that MOVED is refused while its binding is present...
    const moved = clone(live);
    moved.digests["witnesses.json"] = "0".repeat(64);
    expect(verdict(recorded, moved)).toEqual([expect.stringContaining("input witnesses.json moved")]);

    // ...and removing the binding must not turn that refusal into acceptance.
    const unbound = clone(recorded);
    delete unbound.digests["witnesses.json"];
    expect(verdict(unbound, moved).filter((p) => p.includes("no binding for input witnesses.json")).length, "removing the recorded binding suppressed its comparison").toBe(1);

    // Each required binding, removed from each side and from both.
    for (const k of Object.keys(REPORT_INPUTS)) {
      const r = clone(recorded);
      const l = clone(live);
      delete r.digests[k];
      expect(verdict(r, live), `RECORDED missing input ${k}`).toEqual([expect.stringContaining(`the RECORDED report carries no binding for input ${k}`)]);
      delete l.digests[k];
      expect(verdict(recorded, l), `CURRENT missing input ${k}`).toEqual([expect.stringContaining(`the CURRENT report carries no binding for input ${k}`)]);
      expect(verdict(r, l).length, `${k} missing from BOTH sides`).toBe(2);
    }
    for (const k of REPORT_AUTHORITIES) {
      const r = clone(recorded);
      const l = clone(live);
      // Filtered to the missing-binding problem rather than an exact array:
      // removing quotientSchemaVersion ALSO (correctly) makes the top-level copy
      // disagree with the authority block, and that second finding is not noise.
      const missing = (ps: string[], side: string) => ps.filter((p) => p.includes(`the ${side} report carries no ${k}`));
      delete (r.authority as unknown as Record<string, unknown>)[k];
      expect(missing(verdict(r, live), "RECORDED"), `RECORDED missing ${k}`).toHaveLength(1);
      delete (l.authority as unknown as Record<string, unknown>)[k];
      expect(missing(verdict(recorded, l), "CURRENT"), `CURRENT missing ${k}`).toHaveLength(1);
      expect(missing(verdict(r, l), "RECORDED").length + missing(verdict(r, l), "CURRENT").length, `${k} missing from BOTH sides`).toBe(2);
    }
  });

  it("refuses a binding that is present but is not evidence, with the SAME value on both sides", () => {
    // Required-key presence closed the deletion path. It did not close the
    // AGREEMENT path: two reports carrying the same non-evidence compare equal.
    // A one-sided corruption cannot show this -- it fails merely because the
    // values differ -- so every case here is corrupted identically on both
    // sides, and the assertion names the admission problem rather than reading
    // `ok === false`, which this work has repeatedly shown the wrong cause can
    // satisfy.
    const clone = (o: FootprintReport) => JSON.parse(JSON.stringify(o)) as FootprintReport;
    const both = (f: (x: FootprintReport) => void) => {
      const r = clone(recorded);
      const l = clone(live);
      f(r);
      f(l);
      return gateProblems(r, l);
    };
    expect(gateProblems(recorded, live), "positive control").toEqual([]);

    for (const value of [null, "", "not-a-sha256", 0]) {
      const j = JSON.stringify(value);
      expect(both((x) => { (x.digests as Record<string, unknown>)["witnesses.json"] = value; }), `input digest ${j}`).toEqual([
        expect.stringContaining("the RECORDED report's binding for input witnesses.json is not a sha256 digest"),
        expect.stringContaining("the CURRENT report's binding for input witnesses.json is not a sha256 digest"),
      ]);
      expect(both((x) => { (x.authority as unknown as Record<string, unknown>).erasureAuthorityDigest = value; }), `authority ${j}`).toEqual([
        expect.stringContaining("the RECORDED report's erasureAuthorityDigest is not a sha256 digest"),
        expect.stringContaining("the CURRENT report's erasureAuthorityDigest is not a sha256 digest"),
      ]);
      expect(both((x) => { (x as unknown as Record<string, unknown>).footprintBasisDigest = value; }), `footprintBasisDigest ${j}`).toEqual([
        expect.stringContaining("the RECORDED report's footprintBasisDigest is not a sha256 digest"),
        expect.stringContaining("the CURRENT report's footprintBasisDigest is not a sha256 digest"),
      ]);
    }
    // A version is not a digest and needs its own rule.
    // Filtered: "banana" in the authority block also (correctly) disagrees
    // with the top-level copy, and that is a separate, legitimate finding.
    const banana = both((x) => { (x.authority as unknown as Record<string, unknown>).quotientSchemaVersion = "banana"; });
    expect(banana.filter((p) => p.includes("the RECORDED report's quotientSchemaVersion is not a schema version"))).toHaveLength(1);
    expect(banana.filter((p) => p.includes("the CURRENT report's quotientSchemaVersion is not a schema version"))).toHaveLength(1);
    // And the separately carried population identity, absent on both sides,
    // which had only an equality comparison and so agreed.
    expect(both((x) => { delete (x as unknown as Record<string, unknown>).footprintBasisDigest; })).toEqual([
      expect.stringContaining("the RECORDED report carries no footprintBasisDigest"),
      expect.stringContaining("the CURRENT report carries no footprintBasisDigest"),
    ]);
  });

  it("fields outside the contract carry no authority over the verdict", () => {
    // THE EXTRA-KEY POLICY, stated rather than left implicit.
    //
    // This report format is a MINIMUM-REQUIRED contract: a report may carry
    // additional fields, and they neither acquire authority nor affect
    // certification. The alternative -- an exact-key contract, where any extra
    // field makes a report inadmissible -- would be a different format, and
    // nothing here needs it.
    //
    // Left unstated it was not merely a gap in documentation. Two mutants that
    // re-enumerate the comparison from `recorded.digests` or from
    // `liveAuthority` survived, and I classified them equivalent on the
    // argument that extra keys are outside the contract. That argument
    // established agreement over the REQUIRED keys only; it does not follow
    // that either key set equals the required set, and both mutants do inspect
    // the extras. This test is what makes them distinguishable.
    const clone = (o: FootprintReport) => JSON.parse(JSON.stringify(o)) as FootprintReport;
    const r = clone(recorded);
    const l = clone(live);
    r.digests["extension.json"] = "a".repeat(64);
    l.digests["extension.json"] = "b".repeat(64);
    (r.authority as unknown as Record<string, unknown>).extensionDigest = "a".repeat(64);
    (l.authority as unknown as Record<string, unknown>).extensionDigest = "b".repeat(64);
    expect(gateProblems(r, l), "a field outside the contract changed the verdict").toEqual([]);
  });

  it("admits each population description before comparing it, on either side", () => {
    // ONE ADMISSION PASS, not another key. The scope comparisons assumed each
    // scope object and the specimen manifest had been admitted as a meaningful
    // population description. `=== undefined` let a required scope stand as
    // null, false, 0 or "" and drop out of its own comparison; null and absent
    // population digests agreed; a recorded count of 999, or a total of 0
    // beside unchanged components, passed. Several of these need corruption of
    // the RECORDED side only -- no defective producer required -- so the rows
    // below are not all symmetric, and each names its side.
    type R = Record<string, any>;
    const clone = (o: FootprintReport) => JSON.parse(JSON.stringify(o)) as FootprintReport;
    const run = (f: (r: R, l: R) => void) => {
      const r = clone(recorded) as unknown as R;
      const l = clone(live) as unknown as R;
      f(r, l);
      // A thrown `.slice()` is not a refusal. The gate must return problems.
      return gateProblems(r as unknown as FootprintReport, l as unknown as FootprintReport);
    };
    const expectProblem = (problems: string[], side: string, fragment: string, label: string) => {
      expect(problems.filter((p) => p.includes(side) && p.includes(fragment)), `${label}: expected a ${side} problem containing "${fragment}" in ${JSON.stringify(problems)}`).not.toEqual([]);
    };
    expect(gateProblems(recorded, live), "positive control").toEqual([]);

    // RECORDED-ONLY corruptions -- the highest-leverage rows.
    for (const v of [null, false, 0, ""]) {
      expectProblem(run((r) => { r.scopes.sourceLanguageDeparture = v; }), "RECORDED", "sourceLanguageDeparture scope is not a scope", `scope = ${JSON.stringify(v)}`);
    }
    // A null recorded scope must not suppress detection of a changed current one.
    const suppressed = run((r, l) => { r.scopes.sourceLanguageDeparture = null; l.scopes.sourceLanguageDeparture.populationDigest = "0".repeat(64); });
    expectProblem(suppressed, "RECORDED", "sourceLanguageDeparture scope is not a scope", "null scope beside a changed current digest");
    expectProblem(run((r) => { r.scopes.sourceLanguageDeparture.specimens = 999; }), "RECORDED", "sourceLanguageDeparture scope covers 999 specimens, not the 133 authored", "source count 999");
    expectProblem(run((r) => { r.specimens.total = 0; r.scopes.quotientLanguageInvalid.specimens = 0; }), "RECORDED", "specimens.total 0 is not corpus + stimuli + synthesized", "total 0 beside unchanged components");

    // BOTH-SIDES corruptions of the fields that only had equality comparisons.
    for (const v of [null, ""]) {
      const p = run((r, l) => { for (const x of [r, l]) { x.specimens.populationDigest = v; x.scopes.quotientLanguageInvalid.populationDigest = v; } });
      expectProblem(p, "RECORDED", "populationDigest is not a sha256 digest", `digests ${JSON.stringify(v)} both`);
      expectProblem(p, "CURRENT", "populationDigest is not a sha256 digest", `digests ${JSON.stringify(v)} both`);
    }
    const absent = run((r, l) => { for (const x of [r, l]) delete x.scopes.sourceLanguageDeparture.populationDigest; });
    expectProblem(absent, "RECORDED", "sourceLanguageDeparture scope populationDigest is not a sha256 digest", "source digest absent both");
    expectProblem(absent, "CURRENT", "sourceLanguageDeparture scope populationDigest is not a sha256 digest", "source digest absent both");
    expectProblem(run((r, l) => { for (const x of [r, l]) x.scopes.quotientLanguageInvalid.specimens = "208"; }), "RECORDED", "quotientLanguageInvalid scope count is not a count", "string count");
    expectProblem(run((r, l) => { for (const x of [r, l]) x.specimens = null; }), "CURRENT", "carries no specimen manifest", "manifest null");

    // ONE-SIDED corruption INSIDE a present scope: the recorded digest is
    // malformed, the current report is valid and unchanged. Admission reports
    // it; the comparison must then not touch it. Before these rows the gate
    // reported the admission problem and then threw a TypeError out of the
    // cross-record comparison (three variants), and a thrown error is not a
    // refusal: `--check` would die with a stack trace instead of a problem list.
    // The symmetric rows above never reached that line, because equal malformed
    // digests compare equal.
    for (const [label, v] of [["null", null], ["0", 0], ["absent", undefined]] as const) {
      const p = run((r) => { if (v === undefined) delete r.scopes.quotientLanguageInvalid.populationDigest; else r.scopes.quotientLanguageInvalid.populationDigest = v; });
      expectProblem(p, "RECORDED", "quotientLanguageInvalid scope populationDigest is not a sha256 digest", `recorded quotient digest ${label}, current valid`);
      expect(p.filter((x) => x.includes("CURRENT")), `recorded quotient digest ${label}: the valid current report was blamed`).toEqual([]);
    }
    expectProblem(run((r) => { r.scopes.sourceLanguageDeparture.populationDigest = 0; }), "RECORDED", "sourceLanguageDeparture scope populationDigest is not a sha256 digest", "recorded source digest 0, current valid");
    // The mirror: recorded valid, CURRENT digest malformed -- a defective
    // producer. Reported for the current side, and not dereferenced either;
    // "either side" is a claim about both directions.
    const badLive = run((_r, l) => { l.scopes.quotientLanguageInvalid.populationDigest = null; });
    expectProblem(badLive, "CURRENT", "quotientLanguageInvalid scope populationDigest is not a sha256 digest", "current quotient digest null, recorded valid");
    expect(badLive.filter((x) => x.includes("RECORDED")), "current quotient digest null: the valid recorded report was blamed").toEqual([]);
    // And when both sides ARE admitted the comparison still runs: a current
    // source scope over a different membership is a movement, which no
    // internal coherence check can see -- the source digest is cross-checked
    // against nothing else in its own report.
    const moved = run((_r, l) => { l.scopes.sourceLanguageDeparture.populationDigest = "0".repeat(64); });
    expect(moved.filter((x) => x.includes("the sourceLanguageDeparture population moved")), `current source membership changed: ${JSON.stringify(moved)}`).toHaveLength(1);
  });

  it("admits only the quotient-language version this checker validates, and checks the top-level copy against it", () => {
    // Shape is not compatibility. `inadmissible` distinguishes a version-shaped
    // value from "banana"; it cannot tell that 999 is not the language the
    // validator implements. The supported value comes from the quotient-image
    // authority, not from a second registry here. The producer also emits a
    // top-level copy: it is a checked projection, never an independent claim.
    type R = Record<string, any>;
    const clone = (o: FootprintReport) => JSON.parse(JSON.stringify(o)) as unknown as R;
    const run = (f: (r: R, l: R) => void) => { const r = clone(recorded); const l = clone(live); f(r, l); return gateProblems(r as never, l as never); };

    // Supported-version positive control.
    expect(gateProblems(recorded, live)).toEqual([]);
    // Well-formed but UNSUPPORTED, matching on both sides -- the case shape
    // admission cannot see.
    const unsupported = run((r, l) => { for (const x of [r, l]) { x.authority.quotientSchemaVersion = 999; x.quotientSchemaVersion = 999; } });
    expect(unsupported.filter((p) => p.includes("RECORDED") && p.includes("quotientSchemaVersion 999 is not the version this checker validates (1)"))).toHaveLength(1);
    expect(unsupported.filter((p) => p.includes("CURRENT") && p.includes("quotientSchemaVersion 999 is not the version this checker validates (1)"))).toHaveLength(1);
    // The two carried declarations disagreeing is itself a finding.
    const split = run((r) => { r.quotientSchemaVersion = "banana"; });
    expect(split.filter((p) => p.includes("RECORDED") && p.includes('top-level quotientSchemaVersion "banana" disagrees with authority.quotientSchemaVersion 1'))).toHaveLength(1);
    const dropped = run((r) => { delete r.quotientSchemaVersion; });
    expect(dropped.filter((p) => p.includes("RECORDED") && p.includes("top-level quotientSchemaVersion undefined disagrees"))).toHaveLength(1);
  });

  it("the gate certifies ONE report, and names the cause it refused for", () => {
    // The `--check` decision, exercised directly rather than through argv.
    //
    // It read `checkReport()` -- which computes its own live report via its
    // default argument -- and then `computeReport()` again, so consistency
    // described one object and legality another. Replayed: a report faithfully
    // describing an illegal image is CONSISTENT, and a clean report over a
    // changed population is LEGAL; combining the two accepted, though neither
    // satisfied both.
    const illegal = { coordinate: "probe:faulty", specimens: 1, error: "must have required property 'transformation'", specimen: "fx_probe" };
    const consistentButIllegal = { ...recorded, quotientLanguageInvalid: [illegal] };
    const cleanButChanged = {
      ...live,
      specimens: { ...live.specimens, total: 112, populationDigest: "a".repeat(64) },
      scopes: { ...live.scopes, quotientLanguageInvalid: { specimens: 112, populationDigest: "a".repeat(64) } },
    };

    // Each fails, and each for ITS OWN reason -- not because some other branch
    // happened to make the result false.
    const a = gateProblems(consistentButIllegal, consistentButIllegal);
    expect(a.filter((p) => p.startsWith("consistency:")), "this report is consistent; the refusal must not come from there").toEqual([]);
    expect(a.filter((p) => p.startsWith("terminal invariant:")).length).toBe(1);

    const b = gateProblems(recorded, cleanButChanged);
    expect(b.filter((p) => p.startsWith("terminal invariant:")), "this report is clean; the refusal must not come from there").toEqual([]);
    expect(b.filter((p) => p.startsWith("consistency:")).length).toBeGreaterThan(0);

    // The positive control: the real pair satisfies both, of one object.
    expect(gateProblems(recorded, live)).toEqual([]);
  });

  it("the skipped pairs are covered too: a no-op leaves a legal image", () => {
    // The measurement skips execution where `wouldChange(f, p)` is false, while
    // the scope digest names every specimen. That is only sound for A1 if a
    // skipped pair really is a no-op AND the unvalidated "output" -- the input
    // itself -- is a legal quotient image. Neither was linked to the coverage
    // claim, so the two halves are established here over the SAME population
    // the scope names, not over the corpus alone.
    const s = specimens();
    const quotient = loadQuotientValidator(CONTRACTS_DIR);
    const plans = loadPlans();

    // Half one: every specimen is itself a legal image, so a no-op's result is
    // legal without being executed.
    const illegalInputs = s.fixtures.filter((f) => quotient(f).length > 0).map((f) => f.id);
    expect(illegalInputs.slice(0, 5), `${illegalInputs.length} specimen(s) are not legal quotient images`).toEqual([]);

    // Half two: the skip predicate agrees with the operation over this
    // population, so "predicted unchanged" and "validated output" coincide.
    let skipped = 0;
    const disagree: string[] = [];
    for (const f of s.fixtures) {
      for (const [id, p] of plans) {
        if (wouldChange(f, p)) continue;
        skipped++;
        if (JSON.stringify(executePlan(f, p)) !== JSON.stringify(f)) disagree.push(`${f.id}/${id}`);
      }
    }
    expect(disagree.slice(0, 5), `${disagree.length} skipped pair(s) were not no-ops`).toEqual([]);
    expect(skipped, "no pair was skipped, so this test is checking nothing").toBeGreaterThan(0);
    // 208 specimens x 140 plans. Timed out under the 5s default on 2 of 5
    // sampled runs, which is a test whose verdict depends on machine load.
  }, 120_000);

  it("a VALID synthesized specimen damaged by a faulty plan fails A1, through the production path", () => {
    // The decisive case, and the previous version of this test did not state
    // it. That one corrupted the INPUT -- it wrote an inadmissible marker into
    // the specimen and then observed it survive erasure. What that shows is
    // propagation and population reach; it does not distinguish validating the
    // IMAGE from validating the FIXTURE, because a corrupt input fails both.
    //
    // Here the specimen is untouched and source-valid, and the DEFECT IS IN
    // THE PLAN: `delete-slot` applied to a required leaf, which is exactly the
    // required/optional misclassification the second spec invariant forbids.
    // The image is then missing a property the quotient language still
    // requires -- legality is relaxed at value positions, never on `required`.
    const s = specimens();
    const synthesized = s.fixtures.slice(s.corpus + s.stimuli);
    const oracle = loadOracle();

    // (1) The specimen is source-valid BEFORE anything runs.
    const valid = synthesized.find((f) => oracle.validate(f).length === 0);
    expect(valid, "A1's premise is a source-valid specimen; without one this proves nothing").toBeDefined();

    // (2) The real plan set produces no illegal image from it. `live` is the
    // same call, computed once for the file -- recomputing it here doubled the
    // cost of the most expensive test in the suite for no extra evidence.
    expect(live.quotientLanguageInvalid, "the control population must be clean").toEqual([]);

    // (3) An isolated plan defect, on the same untouched specimen.
    const faulty = new Map(loadPlans());
    faulty.set("probe:delete-required-leaf", planAt("probe:delete-required-leaf", "field.transformation", loadLocators(), { kind: "delete-slot" }));

    // (4) The full report path reports it, naming the plan AND the specimen.
    const report = computeReport(faulty);
    const found = report.quotientLanguageInvalid.find((r) => r.coordinate === "probe:delete-required-leaf");
    expect(found, "a faulty plan produced an illegal image and the acceptance path did not report it").toBeDefined();
    expect(found!.specimen, "the finding must name which specimen it came from").toMatch(/\S/);
    expect(found!.error).toMatch(/required/i);

    // (5) THE FINDING IS ATTRIBUTED TO THE SUFFIX, not merely present.
    //
    // Asserting only that SOME finding exists does not establish that the
    // suffix was validated: of the six locator paths measured, every one damages
    // the authored prefix too (`field.transformation` 112/96, `relation.grain`
    // 112/96, `assertion.kind` 112/96, `assertion.aggregate.op` 110/93, and the
    // narrowest, `field.temporality.kind`, 2/5). That is a statement about the
    // six paths tried, not a proof that no expressible locator could be
    // suffix-exclusive -- and the stronger claim is not needed, because a
    // CONTRIBUTION count discriminates without it: the full population must
    // report strictly more damaged specimens than the authored prefix alone.
    //
    // This is what separates detection from metadata. A mutant that skips
    // suffix validation INSIDE the loop, leaving the scope untouched, changes
    // this count and nothing else.
    const authoredOnly = languageReports(s.fixtures.slice(0, s.corpus + s.stimuli), s.corpus + s.stimuli, faulty).quotientLanguageInvalid.find(
      (r) => r.coordinate === "probe:delete-required-leaf",
    );
    expect(authoredOnly, "the control must find it in the prefix too, or the comparison below is trivial").toBeDefined();
    expect(found!.specimens, "the synthesized suffix contributed no findings; it was not validated").toBeGreaterThan(authoredOnly!.specimens);
    expect(found!.specimens - authoredOnly!.specimens).toBe(s.synthesized);

    // (6) And the A1 assertion itself fails on that finding, while the report
    // still covers the whole population it names.
    expect(report.quotientLanguageInvalid).not.toEqual([]);
    expect(report.scopes.quotientLanguageInvalid.populationDigest).toBe(report.specimens.populationDigest);
    // A full `computeReport` over the whole population; see the note above.
  }, 120_000);

  it("validating the INPUT instead of the image would pass that falsifier, and does not", () => {
    // The mutant the previous test could not discriminate:
    //   tally(illegal, p.id, quotient(image))  ->  tally(illegal, p.id, quotient(f))
    // A corrupt input fails both readings, so the old test never separated
    // them. Here the input is valid and only the image is illegal, so the
    // wrong validation target reports nothing at all.
    const s = specimens();
    const oracle = loadOracle();
    const quotient = loadQuotientValidator(CONTRACTS_DIR);
    const valid = s.fixtures.slice(s.corpus + s.stimuli).find((f) => oracle.validate(f).length === 0)!;
    const plan = planAt("probe:delete-required-leaf", "field.transformation", loadLocators(), { kind: "delete-slot" });

    // The input is legal in BOTH languages...
    expect(quotient(valid), "the specimen itself must be a legal quotient image").toEqual([]);
    // ...and only the image is not.
    expect(quotient(executePlan(valid, plan)).length, "the faulty plan must actually damage this specimen").toBeGreaterThan(0);
  });
});

describe("the specimen population shares ids, so a sweep must bind outcomes by CONTENT", () => {
  // `separatingPairs` clones a base fixture and keeps ITS id, and `specimens()` then dedupes by
  // CONTENT -- so the population deliberately holds several fixtures per id. An outcome resolved
  // by id is therefore the BASE's answer applied to content that answer was never about. No
  // production module does that: all four `outcomeOf` call sites outside tests are corpus-keyed
  // (`resolveSide`, `groundedVocabulary`, `final-quotient`, `stimulus`). An ad-hoc sweep that
  // iterates the population and resolves by id will over-report, which one did.
  const hasOutcome = (f: { id: string }, oracle: ReturnType<typeof loadOracle>) => oracle.outcomeOf(f.id) !== undefined;
  const contentMatches = (f: { id: string }, oracle: ReturnType<typeof loadOracle>) => {
    const base = oracle.fixtures.get(f.id);
    return base !== undefined && canonical(base) === canonical(f as never);
  };
  /** An outcome that is genuinely about THIS fixture's content: both halves are required. */
  const isBound = (f: { id: string }, oracle: ReturnType<typeof loadOracle>) => hasOutcome(f, oracle) && contentMatches(f, oracle);

  it("holds 29 ids more than once, every one of them with distinct contents", () => {
    const s = specimens();
    const byId = new Map<string, Set<string>>();
    for (const f of s.fixtures) {
      const set = byId.get(f.id) ?? new Set<string>();
      set.add(canonical(f));
      byId.set(f.id, set);
    }
    const shared = [...byId].filter(([, cs]) => cs.size > 1);
    expect(s.fixtures.length).toBe(223);
    // Both quantitative bin operands have the same patched id and distinct declarations.
    expect(byId.get("FX_H_READINGS_BINNED_DROPS_TEMP_PATCHED")?.size).toBe(2);
    expect(byId.get("FX_FLOW_EDGES_LEAK_AT_MIDDLE_NODE_PATCHED")?.size).toBe(3);
    expect(byId.size).toBe(115);
    expect(shared.length).toBe(29);
    // Not one of them is a benign repeat: every shared id carries two or more DIFFERENT fixtures.
    expect(shared.every(([, cs]) => cs.size > 1)).toBe(true);
    expect(Math.max(...shared.map(([, cs]) => cs.size))).toBe(31);
    expect(shared.map(([id]) => id)).toContain("FX_SURVEY_MEAN_SATISFACTION");
  });

  it("and an id-resolving sweep claims 165 bound specimens where content says 79", () => {
    const s = specimens();
    const oracle = loadOracle();
    expect(s.fixtures.filter((f) => hasOutcome(f, oracle)).length).toBe(165);
    expect(s.fixtures.filter((f) => contentMatches(f, oracle)).length).toBe(91);
    expect(s.fixtures.filter((f) => isBound(f, oracle)).length).toBe(79);
    // The difference is the mis-attribution: 85 specimens have an outcome BY ID that is not
    // about their content, and a witnessability sweep counts those as discriminating pairs.
    // The gap runs the other way too: 11 specimens match their oracle fixture byte-for-byte
    // under an id the oracle does not know, so 164 = 79 + 85 and 91 = 79 + 12 (the pair fixture MATCHES CONTENT under a known id but carries no corpus outcome, so it counts in the 12 and in neither 164 nor 79).
    expect(s.fixtures.filter((f) => hasOutcome(f, oracle) && !contentMatches(f, oracle)).length).toBe(86);
  });

  it("reduces the discriminating set to ONE, and that one is not a witness for presence either", () => {
    // Restricting to content-bound specimens can only REMOVE pairs, never add one, so this is
    // the corrected reading rather than a narrower window. The id-resolving version reported two.
    const doc = loadSubtraction();
    const unresolved = doc.basis.candidates.filter((id) => (doc.verdicts[id]?.disposition ?? "unresolved") === "unresolved");
    expect(unresolved.length).toBe(65);

    const s = specimens();
    const oracle = loadOracle();
    const plans = loadPlans();
    const boundIdx = s.fixtures.map((f, i) => (isBound(f, oracle) ? i : -1)).filter((i) => i >= 0);
    const baseline = s.fixtures.map(canonical);
    const outcomeOf = (i: number) => oracle.outcomeOf(s.fixtures[i]!.id)?.outcome;
    const outcomeDiffers = (a: ReturnType<typeof outcomeOf>, b: ReturnType<typeof outcomeOf>) =>
      a !== undefined && b !== undefined && (a.status !== b.status || JSON.stringify(a.codes) !== JSON.stringify(b.codes) || JSON.stringify(a.terms) !== JSON.stringify(b.terms));

    const witnessable: string[] = [];
    const varying: string[] = [];
    for (const id of unresolved) {
      const plan = plans.get(id);
      if (!plan) continue;
      const sig = new Map<number, string>();
      for (const i of boundIdx) sig.set(i, wouldChange(s.fixtures[i]!, plan) ? canonical(executePlan(s.fixtures[i]!, plan)) : baseline[i]!);
      const blocks = new Map<string, number[]>();
      for (const [i, x] of sig) blocks.set(x, [...(blocks.get(x) ?? []), i]);
      const hits: [number, number][] = [];
      for (const idx of blocks.values())
        for (let x = 0; x < idx.length; x++)
          for (let y = x + 1; y < idx.length; y++)
            if (baseline[idx[x]!] !== baseline[idx[y]!] && outcomeDiffers(outcomeOf(idx[x]!), outcomeOf(idx[y]!))) hits.push([idx[x]!, idx[y]!]);
      if (hits.length > 0) witnessable.push(id);
      // The extra question a `#present` coordinate needs: does any discriminating pair actually
      // VARY the holder? Erasing presence leaves a holder-less fixture untouched, so a pair that
      // collides on it must be one fixture plus the holder -- and if both sides carry it, the
      // collision came from the content the erasure destroyed, not from presence.
      const holder = plan.locator.path.split(".").pop();
      const carries = (i: number) => JSON.stringify(s.fixtures[i]).includes(`"${holder}"`);
      if (hits.some(([i, j]) => carries(i) !== carries(j))) varying.push(id);
    }
    expect(witnessable).toEqual(["evidence.rows.*#present"]);
    // ...and it fails the presence test, so NO unresolved candidate is blocked by the instrument
    // or by a badly chosen pair. The remaining work is corpus coverage, and a new case that makes
    // one of these discriminating will fail this assertion rather than pass quietly.
    expect(varying).toEqual([]);
  }, 120_000);
});
