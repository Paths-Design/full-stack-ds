import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { buildComponentIR } from '../../../packages/ds-codegen/dist/ir.js';
import { mergeBoxModelDefaults } from '../../../packages/ds-codegen/dist/box-model.js';
import { createVueEmitter } from '../../../packages/ds-codegen/dist/frameworks/vue/factory.js';
import { digest } from '../store.mjs';
import { read } from '../schema.mjs';
import { root } from '../project.mjs';

const contractsRoot = resolve(root, 'packages/ds-contracts');
const componentsRoot = resolve(root, 'packages/ds-vue/src/components');
const source = (name) => read(join(contractsRoot, 'components', name, name + '.contract.json'));
const sidecar = (kind) => join(contractsRoot, 'components/Button/Button.' + kind + '.json');

export function emitRadius(directory) {
  const path = join(directory, 'Button.tokens.json');
  const original = readFileSync(sidecar('tokens'), 'utf8');
  const tokens = JSON.parse(original);
  assert.equal(tokens['button.size.radius'].resolvesTo, 'semantic.shape.control.radius.pill');
  tokens['button.size.radius'].resolvesTo = 'semantic.shape.control.radius.default';
  writeFileSync(path, JSON.stringify(tokens, null, 2) + '\n', { flag: 'wx' });
  function generate() {
    const button = source('Button');
    button.tokens = mergeBoxModelDefaults(read(path), undefined, button.morphology);
    button.styles = read(sidecar('styles'));
    const corpus = new Map([
      ['Button', button],
      ['Spinner', source('Spinner')],
    ]);
    const ir = buildComponentIR(button, { allContracts: corpus });
    return createVueEmitter().emitComponent(ir, { contractsRoot, componentsRoot });
  }
  const first = generate();
  const second = generate();
  assert.deepEqual(second, first);
  assert.equal(readFileSync(sidecar('tokens'), 'utf8'), original);
  const css = second.find((f) => f.relativePath === 'Button/Button.tokens.css').contents;
  assert.match(css, /--fsds-button-size-radius:\s*var\(--fsds-semantic-shape-control-radius-default,/);
  // Preserve the emitted relative import chain Button.css → Button.tokens.css.
  const destination = join(directory, 'components', 'Button');
  mkdirSync(destination, { recursive: true });
  mkdirSync(join(directory, 'primitives'));
  writeFileSync(
    join(directory, 'primitives/box-model.css'),
    readFileSync(join(root, 'packages/ds-vue/src/primitives/box-model.css')),
    { flag: 'wx' },
  );
  const file = join(destination, 'Button.css');
  for (const item of second.filter((f) => f.relativePath.endsWith('.css')))
    writeFileSync(join(directory, 'components', item.relativePath), item.contents, { flag: 'wx' });
  return { file, digest: digest(css), source: digest(readFileSync(path)), identical: true };
}

import { createRequire } from 'node:module';
const require = createRequire(join(root, 'packages/ds-tokens/package.json'));
require('tsx/cjs');
const { walkComponentBrandSubtree, generateBrandLayerCSS } = require('./build/generators/global.ts');

// The active brand publishes the design slot above the component fallback.
// Re-read its own saved source on each generation, including after a cold rebuild.
export function editBrand(folder) {
  const sourcePath = join(root, 'packages/ds-tokens/src/brands/default.tokens.json');
  const brand = read(sourcePath);
  const radius = brand.components.Button.design.root.shape.radius;
  assert.equal(radius.$value, '8px');
  radius.$value = '13px';
  const saved = join(folder, 'default.tokens.json');
  writeFileSync(saved, JSON.stringify(brand, null, 2) + '\n', { flag: 'wx' });
  const generate = () => {
    const brand = read(saved);
    const light = {},
      dark = {};
    walkComponentBrandSubtree(
      brand.components.Button,
      ['button'],
      { definedVars: new Set(), referencedVars: new Set() },
      light,
      dark,
    );
    return generateBrandLayerCSS(
      new Map([
        [
          'default',
          {
            metadata: brand.$brand,
            lightVars: {},
            darkVars: {},
            componentVars: new Map([['button', { light, dark }]]),
          },
        ],
      ]),
    );
  };
  const css = generate();
  assert.equal(generate(), css);
  assert.match(css, /--fsds-button-design-root-shape-radius: 13px/);
  assert.equal(read(sourcePath).components.Button.design.root.shape.radius.$value, '8px');
  writeFileSync(join(folder, 'brand.css'), css, { flag: 'wx' });
  return css;
}
