// @generated:start imports
import { describe, expect, it, beforeEach } from "@jest/globals";
import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import axe from "axe-core";
import { PageNavigatorComponent } from "../PageNavigator.component";
// @generated:end

// @generated:start tests
function createFixture() {
  const fixture = TestBed.createComponent(PageNavigatorComponent);
  fixture.componentInstance["label"] = "placeholder" as never;
  fixture.componentInstance["pageLabel"] = "placeholder" as never;
  fixture.componentInstance["previousLabel"] = "placeholder" as never;
  fixture.componentInstance["nextLabel"] = "placeholder" as never;
  fixture.componentInstance["commitLabel"] = "placeholder" as never;
  fixture.componentInstance["pageCountLabel"] = "placeholder" as never;
  return fixture;
}

describe("PageNavigator — unit", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [PageNavigatorComponent] });
  });

  it("creates the component", () => {
    const fixture = createFixture();
    expect(fixture.componentInstance).toBeInstanceOf(PageNavigatorComponent);
  });

  it("applies the base CSS class", () => {
    const fixture = createFixture();
    expect(classTokens(fixture.componentInstance)).toContain("page-navigator");
  });
});

// `region` asks whether all page content is landmark-contained, a page
// question; a single component under test cannot answer it.
const componentAxeOptions = { rules: { region: { enabled: false } } };

@Component({
  standalone: true,
  imports: [PageNavigatorComponent],
  template: "<fsds-page-navigator [label]=\"label\" [pageLabel]=\"pageLabel\" [previousLabel]=\"previousLabel\" [nextLabel]=\"nextLabel\" [commitLabel]=\"commitLabel\" [pageCountLabel]=\"pageCountLabel\"></fsds-page-navigator>",
})
class PageNavigatorAxeHost {
  readonly label = "Test PageNavigator";
  readonly pageLabel = "placeholder";
  readonly previousLabel = "placeholder";
  readonly nextLabel = "placeholder";
  readonly commitLabel = "placeholder";
  readonly pageCountLabel = "placeholder";
}

describe("PageNavigator — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    TestBed.configureTestingModule({ imports: [PageNavigatorAxeHost] });
    const fixture = TestBed.createComponent(PageNavigatorAxeHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(".page-navigator");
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
