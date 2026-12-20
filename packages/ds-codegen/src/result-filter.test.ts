// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { afterEach, expect, it, vi } from 'vitest';
import { buildComponentIR } from './ir.js';
import { resultFilterSource } from './result-filter.js';
const contract = JSON.parse(readFileSync(resolve(__dirname, '../../ds-contracts/components/Command/Command.contract.json'), 'utf8'));
const ir = buildComponentIR(contract);
const createProjection = new Function(ts.transpileModule(resultFilterSource(ir), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText + '; return fsdsFilterResults')() as (input: HTMLElement, query: string, enabled: boolean, predicate: ((v: string, q: string) => number) | undefined, selector: string, attr: string, readQuery?: () => string, readValue?: (element: HTMLElement) => string | null, itemHost?: string) => () => void;
const activeProjections = new Set<() => void>();
const install: typeof createProjection = (...args) => {
  const dispose = createProjection(...args); activeProjections.add(dispose);
  return () => { activeProjections.delete(dispose); dispose(); };
};
afterEach(() => { activeProjections.forEach(dispose => dispose()); activeProjections.clear(); document.body.replaceChildren(); });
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
  expect(f.items.map(x => x.style.display)).toEqual(['', 'none', 'none']);
  expect(f.items[2].hidden).toBe(true);
  dispose(); expect(f.items[1].style.display).toBe('flex'); expect(f.items[2].style.display).toBe(''); expect(f.items[2].hidden).toBe(true); f.host.remove();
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

it('keeps ordinary hidden options hidden through filter removal and reapplies authored display', async () => {
  const f = fixture(); f.items[0].style.display = 'flex'; f.items[0].hidden = true;
  let dispose = f.run('alpha');
  expect(f.items[0].style.display).toBe('none'); expect(f.items[0].hidden).toBe(true);
  dispose(); dispose = f.run('', false);
  expect(f.items[0].style.display).toBe('none'); expect(f.items[0].hidden).toBe(true);
  f.items[0].hidden = false; await Promise.resolve();
  expect(f.items[0].style.display).toBe('flex');
  f.host.hidden = true; await Promise.resolve(); expect(f.items[0].style.display).toBe('none');
  f.host.hidden = false; await Promise.resolve(); expect(f.items[0].style.display).toBe('flex');
  dispose(); f.host.remove();
});
it('preserves hidden until-found and caller display priority changes during projection', async () => {
  const f = fixture(); f.items[0].setAttribute('hidden','until-found'); f.items[0].style.display='flex';
  let dispose=f.run('alpha'); expect(f.items[0].style.display).toBe('flex'); expect(f.items[0].getAttribute('hidden')).toBe('until-found');
  dispose(); f.items[0].removeAttribute('hidden');
  f.items[1].style.display='flex'; dispose=f.run('alpha');
  f.items[1].style.setProperty('display','none',''); f.input.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true})); await Promise.resolve(); dispose();
  expect(f.items[1].style.display).toBe('none'); expect(f.items[1].style.getPropertyPriority('display')).toBe('');
  f.host.remove();
});
it('reads changing public part-host values without moving native option ownership', async () => {
  const f = fixture(), host=document.createElement('section');
  host.dataset.fsdsPart='command.item'; host.dataset.value='public-value'; f.list.prepend(host);host.append(f.items[0]);f.items[0].removeAttribute('data-value');
  const dispose=install(f.input,'public',true,undefined,'[role="option"]','data-value',undefined,item=>item.closest('[data-fsds-part="command.item"]')?.getAttribute('data-value')??null);
  expect(f.items[0].style.display).toBe('');
  host.dataset.value='different';await Promise.resolve();expect(f.items[0].style.display).toBe('none');
  f.items[0].dataset.value='public-native';await Promise.resolve();expect(f.items[0].style.display).toBe('');
  dispose();f.host.remove();
});

it('uses the declared Angular option host as a projected value carrier', async () => {
  const {generateAngularComponentSource} = await import('./frameworks/angular/component-source.js');
  const probe = buildComponentIR({ ...structuredClone(contract), name: 'PaletteProbe' });
  probe.cssPrefix = 'palette-probe';
  const source = generateAngularComponentSource(probe);
  const part = probe.resultFilter!.itemPart;
  const marker = 'palette-probe.' + part;
  expect(source).toContain('host: { "data-fsds-part": "' + marker + '" }');
  expect(source).toContain('item.closest(' + JSON.stringify('[data-fsds-part="' + marker + '"]') + ')?.getAttribute("data-value")');
  expect(source.match(/host: \{ "data-fsds-part"/g)).toHaveLength(1);
});

it('classifies the web result projection separately from native search channels', async () => {
  const {classifyLeaves} = await import('./frameworks/godot/boundary.js');
  const {classifyContract, loadContractWithSidecars} = await import('./frameworks/unity/boundary.js');
  const input = loadContractWithSidecars(resolve(__dirname, '../../..'), 'Command');
  for (const leaves of [classifyLeaves(input), classifyContract(input)]) {
    const projection = leaves.filter(entry => entry.pointer.startsWith('/resultFilter/'));
    expect(projection.map(entry => entry.pointer.split('/').at(-1)).sort()).toEqual(Object.keys(contract.resultFilter).sort());
    for (const entry of projection) {
      expect(entry).toMatchObject({ rule: 'web-result-filter-refused', disposition: 'refused', catchAll: false });
    }
  }
});

it.each(["aria-disabled", "disabled", "inert"])("blocks %s options and their descendants without swallowing the next enabled click", attribute => {
  const f = fixture();
  const onClick = vi.fn();
  const item = f.items[0]!;
  const child = document.createElement("span");
  item.append(child);
  item.addEventListener("click", onClick);
  f.run("", false);
  const click = () => child.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }));
  item.setAttribute(attribute, "true");
  expect(click()).toBe(false);
  expect(onClick).not.toHaveBeenCalled();
  item.removeAttribute(attribute);
  const group = document.createElement("div");
  item.before(group);
  group.append(item);
  group.setAttribute(attribute, "true");
  expect(click()).toBe(false);
  expect(onClick).not.toHaveBeenCalled();
  group.removeAttribute(attribute);
  expect(click()).toBe(true);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it("uses the caller's search label for the listbox instead of the editable search value", () => {
  type Node = {part?: string; children?: Node[]; bindings?: Record<string, string>};
  const find = (node: Node, part: string): Node | undefined =>
    node.part === part ? node : node.children?.map(n => find(n, part)).find(Boolean);
  expect(find(contract.anatomy.dom, "list")?.bindings?.["aria-label"]).toBe("prop:searchLabel");
  expect(find(contract.anatomy.dom, "input")?.bindings?.["aria-label"]).toBe("prop:searchLabel");
  expect(contract.relationships).not.toContainEqual(expect.objectContaining({ from:"list", attribute:"aria-labelledby", to:"input" }));
});

it("routes the dialog focus trap to its rendered panel while the input owns active descendants", () => {
  const renamed = structuredClone(contract);
  renamed.name = "ActionPalette";
  const palette = buildComponentIR(renamed);
  expect(palette.interaction?.content.name).toBe("dialog");
  expect(palette.interaction?.focusContainer).toBe(true);
  expect(palette.behavior.focus?.initialFocus).toBe("input");
  expect(palette.resultFilter).toBeDefined();
});

it.each(["hidden", "collapse"])("blocks CSS visibility %s during activation without changing caller styles", visibility => {
  const f = fixture();
  const item = f.items[0]!;
  const activate = vi.fn();
  item.addEventListener("click", activate);
  f.run("", false);
  item.style.visibility = visibility;
  item.click();
  expect(activate).not.toHaveBeenCalled();
  expect(item.style.visibility).toBe(visibility);
  item.style.visibility = "visible";
  item.click();
  expect(activate).toHaveBeenCalledTimes(1);
});

it("guards direct activation of the projected host as well as its option", () => {
  const f = fixture();
  const item = f.items[0]!;
  const host = document.createElement("li");
  host.dataset.fsdsPart = "picker.row";
  item.replaceWith(host);
  host.append(item);
  const action = vi.fn();
  host.addEventListener("click", action);
  const dispose = install(f.input, "", true, undefined, '[role="option"]', "data-value",
    undefined, undefined, '[data-fsds-part="picker.row"]');
  host.click();
  item.click();
  expect(action).toHaveBeenCalledTimes(2);
  action.mockClear();
  host.style.visibility = "hidden";
  host.click();
  item.click();
  expect(action).not.toHaveBeenCalled();
  host.style.visibility = "";
  host.setAttribute("aria-disabled", "true");
  host.click();
  item.click();
  expect(action).not.toHaveBeenCalled();
  host.removeAttribute("aria-disabled");
  host.click();
  expect(action).toHaveBeenCalledOnce();
  dispose();
  const filtered = install(f.input, "beta", true, undefined, '[role="option"]', "data-value",
    undefined, undefined, '[data-fsds-part="picker.row"]');
  host.click();
  expect(action).toHaveBeenCalledOnce();
  filtered();
  host.click();
  expect(action).toHaveBeenCalledTimes(2);
  f.host.remove();
});

it.each(["option", "ancestor"])("does not activate content beneath display:none on the %s", target => {
  const f = fixture();
  const item = f.items[0]!;
  const action = vi.fn();
  item.addEventListener("click", action);
  const hidden = target === "option" ? item : f.list;
  const style = document.createElement("style");
  style.textContent = ".caller-suppressed { display: none; }";
  f.host.prepend(style);
  const dispose = f.run("");
  item.click();
  expect(action).toHaveBeenCalledOnce();
  hidden.classList.add("caller-suppressed");
  item.click();
  expect(action).toHaveBeenCalledOnce();
  expect(hidden.getAttribute("style")).toBeNull();
  hidden.classList.remove("caller-suppressed");
  item.click();
  expect(action).toHaveBeenCalledTimes(2);
  dispose();
  f.host.remove();
});
