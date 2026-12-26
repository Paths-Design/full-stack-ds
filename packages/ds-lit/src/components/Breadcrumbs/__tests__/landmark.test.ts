import { expect, it } from "vitest";
import { BreadcrumbsElement } from "../Breadcrumbs";

it("forwards only the caller's landmark text and does not infer text for untyped markup", async () => {
  const host = new BreadcrumbsElement();
  document.body.append(host);
  try {
    await host.updateComplete;
    const landmark = host.shadowRoot!.querySelector("nav")!;
    expect(landmark.hasAttribute("aria-label")).toBe(false);
    host.setAttribute("aria-label", "مسار التنقل");
    await host.updateComplete;
    expect(landmark.getAttribute("aria-label")).toBe("مسار التنقل");
    host.ariaLabel = "Fil d’Ariane";
    await host.updateComplete;
    expect(landmark.getAttribute("aria-label")).toBe("Fil d’Ariane");
    expect(host.hasAttribute("aria-label")).toBe(false);
    host.setAttribute("aria-label", "مسار");
    await host.updateComplete;
    host.removeAttribute("aria-label");
    await host.updateComplete;
    expect(landmark.hasAttribute("aria-label")).toBe(false);
  } finally {
    host.remove();
  }
});
