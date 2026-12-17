// @generated:start imports
import { describe, it, expect } from "vitest";
import type { Component } from "vue";
import { mount } from "@vue/test-utils";
import { axe } from "vitest-axe";
import Alert from "../Alert.vue";
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Alert — unit", () => {
  it("renders with default props", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.element).toBeTruthy();
  });

  it("applies the base CSS class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert");
  });

  it("merges custom class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "alert", "class": "custom" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert");
    expect(wrapper.classes()).toContain("custom");
  });

  it("forwards data-testid to the rendered element", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.find('[data-testid="alert"]').exists()).toBe(true);
  });

  it("has the correct ARIA role", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.attributes("role")).toBe("alert");
  });

  it("applies intent=info variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "intent": "info" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--info");
  });

  it("applies intent=success variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "intent": "success" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--success");
  });

  it("applies intent=warning variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "intent": "warning" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--warning");
  });

  it("applies intent=danger variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "intent": "danger" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--danger");
  });

  it("applies level=inline variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "level": "inline" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--inline");
  });

  it("applies level=section variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "level": "section" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--section");
  });

  it("applies level=page variant class", () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder", "level": "page" }, attrs: { "data-testid": "alert" }, slots: { "default": "content" } });
    expect(wrapper.classes()).toContain("alert--page");
  });
});

describe("Alert — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const wrapper = mount(Alert as Component, { props: { "dismissLabel": "placeholder" }, attrs: { "data-testid": "alert", "aria-label": "Test Alert" }, slots: { "default": "<span>content</span>" } });
    const results = await axe(wrapper.element, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
import AlertBody from "../AlertBody.vue";
import AlertTitle from "../AlertTitle.vue";


describe("Alert — compound parts", () => {
  it("mounts AlertBody with tag, base class, and slot content", () => {
    const wrapper = mount(AlertBody as Component, {
      slots: { default: "Alert part" },
      attrs: { "data-testid": "alert-alertbody" },
    });
    expect(wrapper.element.tagName.toLowerCase()).toBe("div");
    expect(wrapper.classes()).toContain("alert__body");
    expect(wrapper.text()).toContain("Alert part");
  });

  it("mounts AlertTitle with tag, base class, and slot content", () => {
    const wrapper = mount(AlertTitle as Component, {
      slots: { default: "Alert part" },
      attrs: { "data-testid": "alert-alerttitle" },
    });
    expect(wrapper.element.tagName.toLowerCase()).toBe("h3");
    expect(wrapper.classes()).toContain("alert__title");
    expect(wrapper.text()).toContain("Alert part");
  });
});
// @custom:end
