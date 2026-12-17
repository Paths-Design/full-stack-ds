// Explicit local admission check. Run from the CLI, never from a webview message.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { session } from './host.mjs';
import { root } from '../project.mjs';
import config from './vite.config.mjs';

const workspace = resolve(process.argv[2] || 'tmp/designer-screen');
const { revision, layers, target } = session(workspace)({ kind: 'read' });
const vue = join(root, 'packages/ds-vue');
const dir = mkdtempSync(join(tmpdir(), 'designer-check-'));
const tsconfig = join(dir, 'tsconfig.json');
const files = [
  join(workspace, 'Design.vue'),
  join(workspace, 'main.mjs'),
  join(root, 'node_modules/vite/client.d.ts'),
];
const stack = config.resolve.alias['@fsds/Stack.vue'];
const component = config.resolve.alias['@fsds/Button.vue'];
writeFileSync(
  tsconfig,
  JSON.stringify(
    {
      extends: join(vue, 'tsconfig.json'),
      compilerOptions: {
        allowJs: true,
        checkJs: true,
        noEmit: true,
        paths: {
          vue: [join(root, 'node_modules/vue')],
          '@fsds/Button.vue': [component],
          '@fsds/vue': [join(vue, 'dist/types/index.d.ts')],
          '@fsds/tokens/tokens.css': [join(root, 'packages/ds-tokens/types/styles-css.d.ts')],
          '@fsds/vue/styles.css': [join(vue, 'dist/types/styles-css.d.ts')],
          '@fsds/Stack.vue': [stack],
        },
      },
      files,
      include: [],
    },
    null,
    2,
  ),
);
console.log('Checking revision', revision, 'with', tsconfig);
const result = spawnSync(
  join(vue, 'node_modules/.bin/vue-tsc'),
  ['--project', tsconfig, '--pretty', 'false', '--listFiles'],
  { encoding: 'utf8' },
);
if (result.error) throw result.error;
const lines = result.stdout.split(/\r?\n/);
if (result.status !== 0) {
  console.error(result.stderr, lines.filter((l) => !l.startsWith('/') || l.includes('error TS')).join('\n'));
  throw Error('Vue consumer type check failed');
}
for (const file of [
  ...files.slice(0, 2),
  ...(target ? [join(vue, 'dist/types/index.d.ts')] : [component]),
  ...(!target && layers.some((l) => l.direction && l.direction !== 'freeform') ? [stack] : []),
]) {
  if (!lines.includes(file)) throw Error('Missing type-check input ' + file);
  console.log('Checked', file);
}
