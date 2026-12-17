import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { banner } from './visual/project.mjs';
import { study, root } from './project.mjs';
import { digest } from './store.mjs';
import { projectSequence } from './projection.mjs';

export async function compile(project, adapter, styleFile, brandCss = '') {
  return bundleModel(projectSequence(project, adapter), styleFile, brandCss);
}

export async function compileBanner(input, adapter) {
  return bundleModel(banner(input, adapter));
}

async function bundleModel(model, styleFile, brandCss = '') {
  const [bundle] = await build({
    root,
    configFile: false,
    plugins: [vue()],
    resolve: {
      alias: {
        'designer-button.css': styleFile ?? resolve(root, 'packages/ds-vue/src/components/Button/Button.css'),
      },
    },
    logLevel: 'error',
    define: {
      'import.meta.env.DESIGNER_PROTOTYPE': JSON.stringify(model),
      'process.env.NODE_ENV': '"production"',
    },
    build: {
      write: false,
      lib: { entry: resolve(import.meta.dirname, 'prototype.mjs'), name: 'Prototype', formats: ['iife'] },
    },
  });
  const script = bundle.output.find((f) => f.type === 'chunk');
  const style = bundle.output.find((f) => f.fileName.endsWith('.css'));
  if (bundle.output.length !== 2 || !script || !style) throw Error('Incomplete standalone build');
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Sequence preview</title><meta name="projection" content="' +
    digest(JSON.stringify(model)) +
    '"><style>' +
    style.source +
    brandCss +
    '</style></head><body><main id="app"></main><script>' +
    script.code.replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>'
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const project = study();
  const file = process.argv[2];
  if (!file) throw Error('Provide a new standalone HTML destination');
  const html = process.argv[3] === 'banner' ? await compileBanner() : await compile(project);
  writeFileSync(file, html, { flag: 'wx' });
  console.log(file, digest(html));
}
