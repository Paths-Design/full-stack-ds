import { expect, test } from "@playwright/test";

for (const target of ["vue", "svelte", "lit"]) {
  test(`${target} renders a native content prop as elements`, async ({ page }) => {
    let vueRuntime = "";
    let svelteRuntime = "";
    page.on("response", response => {
      if (/\/deps\/vue\.js(?:\?|$)/.test(response.url())) vueRuntime = response.url();
      // Use the same module instance as the compiled component in optimized and source previews.
      if (/\/(?:deps\/svelte\.js|svelte\/src\/index-client\.js)(?:\?|$)/.test(response.url())) svelteRuntime = response.url();
    });
    await page.goto(`/preview/${target}/Chip`);
    await page.locator("body[data-fsds-ready]").waitFor();
    await page.evaluate(async ({ target, vueRuntime, svelteRuntime }) => {
      const url = (path: string) => new URL(path, location.origin).href;
      const marker = '<svg data-content-node="true"><circle r="2"></circle></svg>';
      const host = document.createElement("div");
      host.id = "content-prop-fixture";
      document.body.append(host);
      if (target === "vue") {
        if (!vueRuntime) throw new Error("Preview did not load the Vue runtime");
        const vuePath = vueRuntime;
        const componentPath = url("/packages/ds-vue/src/components/Chip/Chip.vue");
        const { createApp, h } = await import(/* @vite-ignore */ vuePath);
        const { default: Chip } = await import(/* @vite-ignore */ componentPath);
        createApp({ render: () => h(Chip, { icon: h("svg", { "data-content-node": "true" }, [h("circle", { r: 2 })]) }, () => "Text") }).mount(host);
      } else if (target === "svelte") {
        if (!svelteRuntime) throw new Error("Preview did not load the Svelte runtime");
        const runtimePath = svelteRuntime;
        const componentPath = url("/packages/ds-svelte/src/components/Chip/Chip.svelte");
        const { mount, createRawSnippet } = await import(/* @vite-ignore */ runtimePath);
        const { default: Chip } = await import(/* @vite-ignore */ componentPath);
        mount(Chip, { target: host, props: { icon: createRawSnippet(() => ({ render: () => marker })) } });
      } else {
        const chip = document.createElement("fsds-chip");
        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.dataset.contentNode = "true";
        (chip as HTMLElement & { icon: Node }).icon = icon;
        host.append(chip);
      }
    }, { target, vueRuntime, svelteRuntime });
    await expect(page.locator('#content-prop-fixture [data-content-node="true"]')).toHaveCount(1);
    await expect(page.locator("#content-prop-fixture")).not.toContainText("[object Object]");
  });
}
