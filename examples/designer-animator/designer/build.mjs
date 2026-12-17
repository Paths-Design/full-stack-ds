import { build } from 'vite';
import config from './vite.config.mjs';
import { resolve } from 'node:path';
for (const entry of ['editor', 'page'])
  await build({
    ...config,
    configFile: false,
    root: import.meta.dirname,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      emptyOutDir: entry === 'editor',
      lib: {
        formats: ['iife'],
        entry: resolve(import.meta.dirname, entry + '.mjs'),
        name: 'Designer',
        fileName: () => entry + '.js',
        cssFileName: entry,
      },
    },
  });
