// @generated:start imports
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { Carousel } from "../Carousel";

declare module "vitest" {
  interface Assertion<T> {
    // The positional T keeps this augmentation mergeable with vitest's
    // own Assertion<T = any> declaration (TS2428 fires on any rename);
    // the expected param references it so it is never an unused type param.
    toHaveNoViolations(expected?: T): void;
  }
}
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Carousel — unit", () => {
  it("renders with default props", () => {
    render(<Carousel data-testid="carousel" label={"placeholder"} roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"}><span>content</span></Carousel>);
    expect(screen.getByTestId("carousel")).toBeInTheDocument();
  });

  it("applies the base CSS class", () => {
    render(<Carousel data-testid="carousel" label={"placeholder"} roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"}><span>content</span></Carousel>);
    expect(screen.getByTestId("carousel")).toHaveClass("carousel");
  });

  it("merges custom className", () => {
    render(<Carousel data-testid="carousel" label={"placeholder"} roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"} className="custom"><span>content</span></Carousel>);
    expect(screen.getByTestId("carousel")).toHaveClass("carousel", "custom");
  });

  it("applies indicator=pagination variant class", () => {
    render(<Carousel data-testid="carousel" label={"placeholder"} roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"} indicator="pagination"><span>content</span></Carousel>);
    expect(screen.getByTestId("carousel")).toHaveClass("carousel--pagination");
  });

  it("applies indicator=next variant class", () => {
    render(<Carousel data-testid="carousel" label={"placeholder"} roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"} indicator="next"><span>content</span></Carousel>);
    expect(screen.getByTestId("carousel")).toHaveClass("carousel--next");
  });

  it("applies indicator=both variant class", () => {
    render(<Carousel data-testid="carousel" label={"placeholder"} roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"} indicator="both"><span>content</span></Carousel>);
    expect(screen.getByTestId("carousel")).toHaveClass("carousel--both");
  });
});

describe("Carousel — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { baseElement } = render(<><Carousel label="Test Carousel" roleDescription={"placeholder"} rotationStartLabel={"placeholder"} rotationStopLabel={"placeholder"} slideRoleDescription={"placeholder"} slidePositionLabel={"placeholder"} previousSlideLabel={"placeholder"} nextSlideLabel={"placeholder"} chooseSlideLabel={"placeholder"}><span>content</span></Carousel></>);
    const component = baseElement.querySelector('[data-fsds-component="carousel"]');
    expect(component).not.toBeNull();
    const results = await axe(component!, componentAxeOptions) as unknown as { violations: Array<{ id: string }> };
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests

// @custom:end
