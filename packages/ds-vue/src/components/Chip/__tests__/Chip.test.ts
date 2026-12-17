// @generated:start imports
import { describe, it, expect } from "vitest";
import type { Component } from "vue";
import { mount } from "@vue/test-utils";
import { axe } from "vitest-axe";
import Chip from "../Chip.vue";
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Chip — unit", () => {
  it("renders with default props", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.element).toBeTruthy();
  });

  it("applies the base CSS class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip");
  });

  it("merges custom class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "chip", "class": "custom" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip");
    expect(wrapper.classes()).toContain("custom");
  });

  it("forwards data-testid to the rendered element", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.find('[data-testid="chip"]').exists()).toBe(true);
  });

  it("applies variant=default variant class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder", "variant": "default" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip--default");
  });

  it("applies variant=selected variant class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder", "variant": "selected" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip--selected");
  });

  it("applies variant=dismissible variant class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder", "variant": "dismissible" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip--dismissible");
  });

  it("applies size=small variant class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder", "size": "small" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip--small");
  });

  it("applies size=medium variant class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder", "size": "medium" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip--medium");
  });

  it("applies size=large variant class", () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder", "size": "large" }, attrs: { "data-testid": "chip" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("chip--large");
  });
});

describe("Chip — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const wrapper = mount(Chip as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "chip", "aria-label": "Test Chip" }, slots: { "default": "<span>content</span>" } });
    const results = await axe(wrapper.element, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests

// @custom:end
