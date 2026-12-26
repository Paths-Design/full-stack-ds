import { describe, expect, it } from 'vitest';
import { loadCorpusContract } from './frameworks/corpus-fixtures.js';
import { buildComponentIR } from './ir.js';
import { isProjectedListItem, nativeListItemRoot } from './list-ownership.js';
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
  it.each(['NavList', 'Breadcrumbs', 'NavTree'])('keeps native item ownership in %s', name => {
    const ir = buildComponentIR(loadCorpusContract(name));
    const angular = generateAngularComponentSource(ir);
    const part = angular.split(`selector: "li[fsds${name}Item]`)[1]!.split('export class')[0]!;
    expect(part).toContain('"role": "listitem"');
    expect(part).toContain('<ng-content />');
    expect(part).not.toContain('<fsds-stack');
    const lit = generateLitComponentSource(ir).split(`export class ${name}ItemElement`)[1]!.split('export class')[0]!;
    if (name === 'NavTree') {
      expect(lit).not.toContain('this.setAttribute("role", "listitem")');
      expect(lit).toContain('data-fsds-last-sibling');
    } else {
      expect(lit).toContain('this.setAttribute("role", "listitem")');
      expect(lit).not.toContain('data-fsds-last-sibling');
    }
  });

  it.each(['Shuttle', 'Command', 'Select'])('preserves the options in %s', name => {
    const ir = buildComponentIR(loadCorpusContract(name));
    const angular = generateAngularComponentSource(ir);
    const lit = generateLitComponentSource(ir);
    expect(angular).toContain('role="option"');
    expect(angular).not.toContain('"role": "listitem"');
    expect(lit).toMatch(/role="option"|setAttribute\("role", "option"\)/);
    expect(lit).not.toContain('data-fsds-last-sibling');
  });

  it('respects an explicit option on a native li root in the component and fixture', () => {
    const contract = loadCorpusContract('NavTree');
    const ir = buildComponentIR({
      ...contract, a11y: { ...contract.a11y, role: 'option' },
    });
    expect(ir.root.rootRole).toBe('option');
    const angular = generateAngularComponentSource(ir);
    const lit = generateLitComponentSource(ir);
    expect.soft(angular).not.toContain('li[fsdsNavTree],');
    expect.soft(angular).toMatch(/<li [^>]*role="option"/);
    expect.soft(lit).toMatch(/<li [^>]*role="option"/);
    expect.soft(lit).not.toContain('data-fsds-last-sibling');
    expect(generateLitTest(ir)).not.toContain('list.append(item)');
  });

  it('leaves conflicting roles and interactive descendants with their own renderer', () => {
    const ir = buildComponentIR(loadCorpusContract('NavTree'));
    const root = ir.dom!;
    const item = ir.compoundParts.find(part => part.name === 'item')!;
    expect(nativeListItemRoot(ir)?.list?.part).toBe('list');
    expect(isProjectedListItem(item)).toBe(true);
    expect(isProjectedListItem({ ...item, details: { ...item.details, interactive: true } })).toBe(false);
    expect(isProjectedListItem({ ...item, isExplicitSubcomponent: undefined })).toBe(false);
    expect(nativeListItemRoot({ ...ir, dom: { ...root, attrs: { ...root.attrs, role: 'option' } } })).toBeUndefined();
    expect(nativeListItemRoot({
      ...ir, dom: { ...root, bindings: { ...root.bindings, role: { kind: 'prop', prop: 'itemRole' } } },
    })).toBeUndefined();
  });

  it('retains roles and native semantics for unrelated interactive roots', () => {
    const ir = buildComponentIR(loadCorpusContract('ToggleSwitch'));
    expect(generateLitComponentSource(ir)).toContain('role="switch"');
    expect(generateAngularComponentSource(ir)).toContain('role="switch"');
  });
});
