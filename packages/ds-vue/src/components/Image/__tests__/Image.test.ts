// @generated:start imports
import { describe, it, expect } from "vitest";
import type { Component } from "vue";
import { mount } from "@vue/test-utils";
import { axe } from "vitest-axe";
import Image from "../Image.vue";
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Image — unit", () => {
  it("renders with default props", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.element).toBeTruthy();
  });

  it("applies the base CSS class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image");
  });

  it("merges custom class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder" }, attrs: { "data-testid": "image", "class": "custom" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image");
    expect(wrapper.classes()).toContain("custom");
  });

  it("forwards data-testid to the rendered element", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.find('[data-testid="image"]').exists()).toBe(true);
  });

  it("applies size=xs variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "size": "xs" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--size-xs");
  });

  it("applies size=sm variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "size": "sm" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--size-sm");
  });

  it("applies size=md variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "size": "md" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--size-md");
  });

  it("applies size=lg variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "size": "lg" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--size-lg");
  });

  it("applies size=xl variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "size": "xl" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--size-xl");
  });

  it("applies size=full variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "size": "full" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--size-full");
  });

  it("applies radius=none variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "radius": "none" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--radius-none");
  });

  it("applies radius=sm variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "radius": "sm" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--radius-sm");
  });

  it("applies radius=md variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "radius": "md" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--radius-md");
  });

  it("applies radius=lg variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "radius": "lg" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--radius-lg");
  });

  it("applies radius=full variant class", () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder", "radius": "full" }, attrs: { "data-testid": "image" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("image--radius-full");
  });
});

describe("Image — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const wrapper = mount(Image as Component, { props: { "alt": "placeholder" }, attrs: { "data-testid": "image", "aria-label": "Test Image" }, slots: { "default": "content" } });
    const results = await axe(wrapper.element, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
it("replaces the responsive candidate before assigning a new primary URL", async () => {
  const wrapper = mount(Image as Component, {
    props: { alt: "صورة", srcset: "/previous.svg 1x" },
  });
  try {
    const element = wrapper.get("img").element;
    expect(element.getAttribute("srcset")).toBe("/previous.svg 1x");
    const writes: (string | null)[] = [];
    const capture = (records: MutationRecord[]) => writes.push(...records.map(record => record.attributeName));
    const mutations = new MutationObserver(capture);
    mutations.observe(element, { attributes: true, attributeFilter: ["src", "srcset"] });
    try {
      await wrapper.setProps({ src: "/base.svg", srcset: "/next.svg 1x" });
      expect(element.getAttribute("src")).toBe("/base.svg");
      expect(element.getAttribute("srcset")).toBe("/next.svg 1x");
      capture(mutations.takeRecords());
      expect(writes).toEqual(["srcset", "src"]);
      await wrapper.setProps({ srcset: undefined });
      expect(element.hasAttribute("srcset")).toBe(false);
      expect(element.getAttribute("src")).toBe("/base.svg");
    } finally {
      mutations.disconnect();
    }
  } finally {
    wrapper.unmount();
  }
});

// @custom:end
