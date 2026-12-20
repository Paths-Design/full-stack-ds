import { describe, expect, it } from 'vitest';
import { loadCorpusContract } from './frameworks/corpus-fixtures.js';
import { buildComponentIR } from './ir.js';
import { generateAngularComponentSource } from './frameworks/angular/component-source.js';
import { generateLitComponentSource } from './frameworks/lit/component-source.js';
import { generateLitTest } from './frameworks/lit/tests.js';

describe('native list branch ownership', () => {
  it.each(['NavTree', 'RenamedBranch'])('keeps a single native item for %s', name => {
    const contract = JSON.parse(JSON.stringify(loadCorpusContract('NavTree')).replaceAll('NavTree', name).replaceAll('nav-tree', name === 'NavTree' ? 'nav-tree' : 'renamed-branch'));
    const ir = buildComponentIR(contract);
    const angular = generateAngularComponentSource(ir);
    expect(angular).toContain(`li[fsds${name}]`);
    expect(angular).toContain('"[class]": "classes()"');
    expect(angular).not.toContain('template: `<li');
    const lit = generateLitComponentSource(ir);
    const fixture = generateLitTest(ir);
    expect(fixture).toContain('const item = document.createElement("li")');
    expect(fixture).toContain('list.append(item)');
    expect(fixture).toContain('item.append(element)');
    expect(fixture).toContain('item.setAttribute("aria-label", "Test ' + name + '")');
    expect(fixture).not.toMatch(/renderElement\([^\n]*"aria-label"/);
    expect(fixture).toContain('<ul><li>content</li></ul>');
    expect(fixture).toContain('await axe(list, componentAxeOptions)');
    expect(lit).not.toContain('this.setAttribute("role", "listitem")');
    expect(lit).not.toMatch(/<li|as="li"|role="listitem"/);
    expect(lit).toContain(ir.cssPrefix + '__headingLink');
    expect(lit).toContain('<slot>');
    expect(lit).toContain(`.${ir.cssPrefix}__list > slot::slotted(ul)`);
    const part = lit.split(`export class ${name}ItemElement`)[1]!;
    const selector = `.${ir.cssPrefix}__item`;
    for (const qualifier of ["", ":focus-visible", ":hover", '[aria-current="page"]']) {
      expect(part).toContain(selector + " > slot::slotted(*" + qualifier + ")");
    }
    expect(part.split("@media (prefers-reduced-motion: reduce)")[1]).toContain(selector + " > slot::slotted(*)");
    expect(part).toContain(":host([data-fsds-last-sibling]) " + selector + "::before");
    expect(part).not.toContain(selector + ":last-child::before");
    expect(part).toContain('item?.matches("li:last-child")');
    const branch = lit.split("export class " + name + "ListElement")[0]!;
    expect(branch).toContain("<div class=${'" + ir.cssPrefix + "__list'}>");
    expect(branch).not.toMatch(/<ul\b|as="ul"/);
  });
  it('retains roles and native semantics for unrelated interactive roots', () => {
    const ir = buildComponentIR(loadCorpusContract('ToggleSwitch'));
    expect(generateLitComponentSource(ir)).toContain('role="switch"');
    expect(generateAngularComponentSource(ir)).toContain('role="switch"');
  });
});
