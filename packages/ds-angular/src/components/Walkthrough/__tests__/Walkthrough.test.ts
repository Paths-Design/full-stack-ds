// @generated:start imports
import { describe, expect, it, beforeEach } from "@jest/globals";
import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import axe from "axe-core";
import { WalkthroughComponent } from "../Walkthrough.component";
// @generated:end

// @generated:start tests
function createFixture() {
  const fixture = TestBed.createComponent(WalkthroughComponent);
  fixture.componentInstance["label"] = "placeholder" as never;
  fixture.componentInstance["nextLabel"] = "placeholder" as never;
  fixture.componentInstance["skipText"] = "placeholder" as never;
  fixture.componentInstance["skipLabel"] = "placeholder" as never;
  fixture.componentInstance["previousText"] = "placeholder" as never;
  fixture.componentInstance["previousStepLabel"] = "placeholder" as never;
  return fixture;
}

describe("Walkthrough — unit", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [WalkthroughComponent] });
  });

  it("creates the component", () => {
    const fixture = createFixture();
    expect(fixture.componentInstance).toBeInstanceOf(WalkthroughComponent);
  });

  it("applies the base CSS class", () => {
    const fixture = createFixture();
    expect(classTokens(fixture.componentInstance)).toContain("walkthrough");
  });

  it("applies placement=top variant class", () => {
    const fixture = createFixture();
    fixture.componentInstance.placement = "top";
    expect(classTokens(fixture.componentInstance)).toContain("walkthrough--top");
  });

  it("applies placement=bottom variant class", () => {
    const fixture = createFixture();
    fixture.componentInstance.placement = "bottom";
    expect(classTokens(fixture.componentInstance)).toContain("walkthrough--bottom");
  });

  it("applies placement=left variant class", () => {
    const fixture = createFixture();
    fixture.componentInstance.placement = "left";
    expect(classTokens(fixture.componentInstance)).toContain("walkthrough--left");
  });

  it("applies placement=right variant class", () => {
    const fixture = createFixture();
    fixture.componentInstance.placement = "right";
    expect(classTokens(fixture.componentInstance)).toContain("walkthrough--right");
  });

  it("applies placement=auto variant class", () => {
    const fixture = createFixture();
    fixture.componentInstance.placement = "auto";
    expect(classTokens(fixture.componentInstance)).toContain("walkthrough--auto");
  });
});

// `region` asks whether all page content is landmark-contained, a page
// question; a single component under test cannot answer it.
const componentAxeOptions = { rules: { region: { enabled: false } } };

@Component({
  standalone: true,
  imports: [WalkthroughComponent],
  template: "<div id=\"step-1\"></div><fsds-walkthrough [label]=\"label\" [nextLabel]=\"nextLabel\" [skipText]=\"skipText\" [skipLabel]=\"skipLabel\" [previousText]=\"previousText\" [previousStepLabel]=\"previousStepLabel\" [steps]=\"steps\"><span slot=\"title\">Test Walkthrough title</span><span slot=\"description\">Test Walkthrough description</span></fsds-walkthrough>",
})
class WalkthroughAxeHost {
  readonly label = "placeholder";
  readonly nextLabel = "placeholder";
  readonly skipText = "placeholder";
  readonly skipLabel = "placeholder";
  readonly previousText = "placeholder";
  readonly previousStepLabel = "placeholder";
  readonly steps = [{"title":"Test anchor","anchor":"#step-1"}];
}

describe("Walkthrough — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    TestBed.configureTestingModule({ imports: [WalkthroughAxeHost] });
    const fixture = TestBed.createComponent(WalkthroughAxeHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = document.body.querySelector<HTMLElement>(".walkthrough");
    expect(root).not.toBeNull();
    const results = await axe.run(root as HTMLElement, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

function classTokens(component: { classes: () => string }): string[] {
  return component.classes().split(/\s+/).filter(Boolean);
}
// @generated:end

// @custom:start tests

// @custom:end
