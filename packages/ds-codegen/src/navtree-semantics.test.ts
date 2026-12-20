import { describe, expect, it } from 'vitest';
import { loadCorpusContract } from './frameworks/corpus-fixtures.js';
import { buildComponentIR } from './ir.js';
import { generateAngularComponentSource } from './frameworks/angular/component-source.js';
import { generateLitComponentSource } from './frameworks/lit/component-source.js';

describe('native list branch ownership', () => {
  it.each(['NavTree', 'RenamedBranch'])('keeps a single native item for %s', name => {
    const contract = JSON.parse(JSON.stringify(loadCorpusContract('NavTree')).replaceAll('NavTree', name).replaceAll('nav-tree', name === 'NavTree' ? 'nav-tree' : 'renamed-branch'));
    const ir = buildComponentIR(contract);
    const angular = generateAngularComponentSource(ir);
    expect(angular).toContain(`li[fsds${name}]`);
    expect(angular).toContain('"[class]": "classes()"');
    expect(angular).not.toContain('template: `<li');
    const lit = generateLitComponentSource(ir);
    expect(lit).not.toContain('this.setAttribute("role", "listitem")');
    expect(lit).not.toMatch(/<li|as="li"|role="listitem"/);
    expect(lit).toContain(ir.cssPrefix + '__headingLink');
    expect(lit).toContain('<slot>');
    expect(lit).not.toMatch(/<ul class=".*__list/);
  });
  it('retains roles and native semantics for unrelated interactive roots', () => {
    const ir = buildComponentIR(loadCorpusContract('ToggleSwitch'));
    expect(generateLitComponentSource(ir)).toContain('role="switch"');
    expect(generateAngularComponentSource(ir)).toContain('role="switch"');
  });
});
