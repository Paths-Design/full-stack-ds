// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { expect, it, vi } from 'vitest';
import { buildComponentIR } from './ir.js';
import { resultFilterSource } from './result-filter.js';
const contract = JSON.parse(readFileSync(resolve(__dirname, '../../ds-contracts/components/Command/Command.contract.json'), 'utf8'));
const ir = buildComponentIR(contract);
const install = new Function(ts.transpileModule(resultFilterSource(ir), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText + '; return fsdsFilterResults')() as (input: HTMLElement, query: string, enabled: boolean, predicate: ((v: string, q: string) => number) | undefined, selector: string, attr: string, readQuery?: () => string) => () => void;
function fixture() {
  const host = document.createElement('div');
  host.innerHTML = '<input aria-controls="results"><div id="results"><div role="option" data-value="alpha">A</div><div role="option" data-value="beta">B</div><div role="option" data-value="alpha" hidden>hidden</div></div>';
  document.body.append(host);
  const input = host.querySelector('input')!;
  const list = host.querySelector('#results')!;
  const items = Array.from(list.children) as HTMLElement[];
  return { host, input, list, items, run: (query: string, enabled = true, predicate?: (v: string, q: string) => number) => install(input, query, enabled, predicate, '[role="option"]', 'data-value') };
}
it('filters default values, preserves authored hidden state and restores styles on disposal', () => {
  const f = fixture(); f.items[1].style.display = 'flex';
  const dispose = f.run('ALP');
  expect(f.items.map(x => x.style.display)).toEqual(['', 'none', '']);
  expect(f.items[2].hidden).toBe(true);
  dispose(); expect(f.items[1].style.display).toBe('flex'); expect(f.items[2].hidden).toBe(true); f.host.remove();
});
it('honors custom score threshold and excludes rejected options from pointer activation', () => {
  const f = fixture(), predicate = vi.fn(() => 0), clicked = vi.fn();
  f.items[0].addEventListener('click',clicked); f.items[0].id = 'active'; f.input.setAttribute('aria-activedescendant','active');
  const dispose = f.run('query',true,predicate);
  expect(predicate).toHaveBeenCalledWith('alpha','query'); expect(f.items.every(x=>x.style.display==='none')).toBe(true);
  expect(f.input.hasAttribute('aria-activedescendant')).toBe(false); f.items[0].click(); expect(clicked).not.toHaveBeenCalled();
  dispose(); f.items[0].click(); expect(clicked).toHaveBeenCalledTimes(1); f.host.remove();
});
it('bypasses custom filtering when disabled and preserves empty-query results', () => {
  const f = fixture(), predicate = vi.fn(() => 0);
  let dispose = f.run('query',false,predicate); expect(predicate).not.toHaveBeenCalled(); expect(f.items[0].style.display).toBe(''); dispose();
  dispose = f.run('',true,predicate); expect(predicate).not.toHaveBeenCalled(); expect(f.items[0].style.display).toBe(''); dispose(); f.host.remove();
});
it('filters added options and updated values without re-registering and stops after cleanup', async () => {
  const f = fixture(), dispose = f.run('alpha');
  const option = document.createElement('div'); option.setAttribute('role','option'); option.setAttribute('data-value','beta'); f.list.append(option);
  await Promise.resolve(); expect(option.style.display).toBe('none'); option.setAttribute('data-value','alpha');
  await Promise.resolve(); expect(option.style.display).toBe(''); dispose(); option.setAttribute('data-value','beta');
  await Promise.resolve(); expect(option.style.display).toBe(''); f.host.remove();
});
it('rejects dangling filter metadata', () => {
  const copy = structuredClone(contract); copy.resultFilter.queryChannel='missing';
  expect(() => buildComponentIR(copy)).toThrow(/string query channel/);
});

it('lowers the declared projection in each web emitter', async () => {
  const emitters = await Promise.all([
    import('./frameworks/react/component-source.js').then(m => () => m.generateReactComponentSource(ir, '../../primitives/stack')),
    import('./frameworks/vue/component-source.js').then(m => () => m.generateVueComponentSource(ir)),
    import('./frameworks/svelte/component-source.js').then(m => () => m.generateSvelteComponentSource(ir)),
    import('./frameworks/angular/component-source.js').then(m => () => m.generateAngularComponentSource(ir)),
    import('./frameworks/lit/component-source.js').then(m => () => m.generateLitComponentSource(ir)),
  ]);
  for (const emit of emitters) {
    const source = emit();
    expect(source.match(/function fsdsFilterResults\(/g)).toHaveLength(1);
    expect(source.match(/fsdsFilterResults\(/g)).toHaveLength(2);
    expect(source).toContain('data-value');
  }
});

it('isolates duplicated identifiers in shadow roots and restores empty searches', () => {
  const roots = [document.createElement('div'), document.createElement('div')];
  for (const host of roots) { document.body.append(host); host.attachShadow({mode:'open'}).innerHTML = '<input aria-controls="same"><div id="same"><span role="option" data-value="alpha">Alpha</span><span role="option" data-value="beta">Beta</span></div>'; }
  const fields = roots.map(h=>h.shadowRoot!.querySelector('input')!);
  const options = roots.map(h=>Array.from(h.shadowRoot!.querySelectorAll<HTMLElement>('[role="option"]')));
  const disposeA = install(fields[0], 'alpha', true, undefined, '[role="option"]', 'data-value');
  const disposeB = install(fields[1], 'beta', true, (v) => v === 'beta' ? 1 : 0.5, '[role="option"]', 'data-value');
  expect(options.map(items=>items.map(x=>x.style.display))).toEqual([['','none'],['none','']]);
  disposeA();
  const empty = install(fields[0], '', true, () => 0, '[role="option"]', 'data-value');
  expect(options[0].map(x=>x.style.display)).toEqual(['','']);
  expect(options[1][0].style.display).toBe('none');
  empty(); disposeB(); roots.forEach(h=>h.remove());
});

it('projects a detached portal tree before it is attached', () => {
  const f = fixture(); f.host.remove();
  const dispose = f.run('alpha');
  expect(f.items[1].style.display).toBe('none');
  document.body.append(f.host);
  expect(f.items[1].style.display).toBe('none');
  dispose(); expect(f.items[1].style.display).toBe(''); f.host.remove();
});

it('preserves the explicit undefined union and rejects an invalid legacy predicate', async () => {
  const { generateReactComponentSource } = await import('./frameworks/react/component-source.js');
  expect(generateReactComponentSource(ir, '../../primitives/stack')).toContain('filter?: ((value: string, search: string) => number) | undefined');
  const copy = structuredClone(contract);
  copy.props.styled.members.find((p: {name:string}) => p.name === 'filter').type = '(value: string, search: string) => boolean';
  expect(() => buildComponentIR(copy)).toThrow(/number predicate/);
  copy.props.styled.members.find((p: {name:string}) => p.name === 'filter').type = '(value: string, search: string) => number | undefined';
  expect(() => buildComponentIR(copy)).toThrow(/number predicate/);
});

it('projects the latest accepted query before keyboard or pointer activation without a render', () => {
  const f = fixture(), clicked = vi.fn(); let accepted = '';
  f.items[0].addEventListener('click', clicked);
  f.input.addEventListener('keydown', () => f.items[0].click());
  const dispose = install(f.input, '', true, () => 0, '[role="option"]', 'data-value', () => accepted);
  accepted = 'rejected';
  f.input.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter',bubbles:true}));
  expect(clicked).not.toHaveBeenCalled(); expect(f.items[0].style.display).toBe('none');
  accepted = ''; f.input.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter',bubbles:true}));
  expect(clicked).toHaveBeenCalledTimes(1);
  accepted = 'rejected'; f.items[0].click(); expect(clicked).toHaveBeenCalledTimes(1);
  dispose(); f.host.remove();
});
