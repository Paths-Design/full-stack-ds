import { expect } from '@playwright/test';

// Inspect the actual property on the compiled surface, including detached DOM.
// The variable alone can resolve even if the current variant shadows its rule.
export async function observeBindings(page, samples, compiled, expected) {
  const rows = [];
  for (const [name, field] of samples) {
    const { cssVar, cssProperty, slot, dimension } = field;
    let root = compiled(name);
    const overlay = ['Sheet', 'Command', 'Toast', 'Walkthrough'].includes(name);
    if (overlay) {
      await root.getByText('Open ' + name, { exact: true }).click();
      root = page.locator('[data-fsds-component="' + name.toLowerCase() + '"]');
    }
    if (name === 'Tooltip' || name === 'Popover') {
      const key = name.toLowerCase();
      const trigger = root.locator('[data-' + key + '-trigger]');
      if (name === 'Tooltip') await trigger.hover();
      else await trigger.click();
      root = page.locator('[data-' + key + '-content]');
    }
    await expect(root.first(), name).toBeVisible();
    const property = cssProperty === 'border-color' ? 'border-right-color' : cssProperty;
    const wanted = dimension ?? expected;
    const measure = () =>
      root.first().evaluate(
        (el, { property, cssVar, wanted }) => {
          const found = [];
          for (const node of [el, ...el.querySelectorAll('*')]) {
            const styles = getComputedStyle(node);
            const variable = styles.getPropertyValue(cssVar).trim();
            if (!variable) continue;
            const actual = styles.getPropertyValue(property);
            const match = { class: node.getAttribute('class'), variable, actual };
            if (actual === wanted && node.getClientRects().length) {
              // A theme default may coincidentally match. Perturb just this
              // variable after measurement, then restore the exact inline style.
              const original = node.getAttribute('style');
              const sentinel = wanted.endsWith('px') ? '37px' : 'rgb(9, 8, 7)';
              try {
                node.style.setProperty('transition-property', 'none', 'important');
                node.style.setProperty(cssVar, sentinel, 'important');
                match.probe = getComputedStyle(node).getPropertyValue(property);
                if (match.probe === sentinel) return { consumer: match };
              } finally {
                if (original === null) node.removeAttribute('style');
                else node.setAttribute('style', original);
              }
            }
            if (found.length < 4) found.push(match);
          }
          return { found };
        },
        { property, cssVar, wanted },
      );
    let result = await measure();
    if (!result.consumer) {
      // Allow the authored transition to finish and retain the property on failure.
      await root.first().evaluate(async (node) => {
        await Promise.allSettled(
          node
            .getAnimations({ subtree: true })
            .filter((a) => a instanceof CSSTransition)
            .map((a) => a.finished),
        );
      });
      result = await measure();
    }
    rows.push({ name, slot, property, wanted, ...result });
    if (overlay || name === 'Tooltip' || name === 'Popover') {
      if (name === 'Toast') await root.locator('button').last().click();
      else if (name === 'Walkthrough') await root.locator('.walkthrough__skip').click();
      else await page.keyboard.press('Escape');
      if (name === 'Tooltip') await page.mouse.move(0, 0);
    }
  }
  return rows;
}
