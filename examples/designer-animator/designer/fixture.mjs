// The fixture has a single self-contained JS chunk and a stylesheet. Preserve the
// built app for offline replay and fail if the consumer starts splitting assets.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import config from './vite.config.mjs';
import { check } from '../graph.mjs';

export async function compileFixture(root, destination) {
  await build({ ...config, configFile: false, root });
  const dist = join(root, 'dist');
  const assets = readdirSync(join(dist, 'assets'));
  check(assets.length === 2, 'Expected an empty fixture dist before building');
  const input = (name) => readFileSync(join(dist, name), 'utf8');
  let html = input('index.html');
  for (const asset of assets) {
    const file = 'assets/' + asset;
    const content = input(file);
    if (asset.endsWith('.js')) {
      const tag = '<script type="module" crossorigin src="./' + file + '"></script>';
      check(html.includes(tag), 'Unexpected module entry');
      html = html.replace(
        tag,
        () => '<script type="module">' + content.replace(/<\/script/gi, '<\\/script') + '</script>',
      );
    } else {
      const tag = '<link rel="stylesheet" crossorigin href="./' + file + '">';
      check(asset.endsWith('.css') && html.includes(tag), 'Unexpected CSS entry');
      html = html.replace(tag, () => '<style>' + content + '</style>');
    }
  }
  writeFileSync(destination, html, { flag: 'wx' });
  return pathToFileURL(destination).href;
}
