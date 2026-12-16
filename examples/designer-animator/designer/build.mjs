import { build } from 'vite';
import config from './vite.config.mjs';
import { resolve } from 'node:path';
await build({
  ...config,
  configFile: false,
  root: import.meta.dirname,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    lib: {
      formats: ['iife'],
      entry: resolve(import.meta.dirname, 'editor.mjs'),
      name: 'Designer',
      fileName: () => 'editor.js',
      cssFileName: 'editor',
    },
  },
});
