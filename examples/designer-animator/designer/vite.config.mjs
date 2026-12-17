import { catalogPlugin } from './catalog-build.mjs';
import { starterPlugin } from '../../declarative-app/starters.mjs';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
const packages = resolve(import.meta.dirname, '../../../packages');
const button = resolve(packages, 'ds-vue/src/components/Button');
export default {
  base: './',
  plugins: [vue(), catalogPlugin, starterPlugin],
  resolve: {
    alias: {
      '@fsds/vue/styles.css': resolve(packages, 'ds-vue/dist/vue.css'),
      '@fsds/vue': resolve(packages, 'ds-vue/dist/index.js'),
      '@fsds/Stack.vue': resolve(packages, 'ds-vue/src/primitives/Stack.vue'),
      '@fsds/controls': resolve(packages, 'ds-vue/src/components'),
      '@fsds/Button.vue': resolve(button, 'Button.vue'),
      '@fsds/Button.css': resolve(button, 'Button.css'),
      '@fsds/tokens/tokens.css': resolve(packages, 'ds-tokens/generated/tokens.css'),
      '@fsds/tokens.css': resolve(packages, 'ds-tokens/generated/tokens.css'),
      vue: resolve(packages, '../node_modules/vue/dist/vue.runtime.esm-bundler.js'),
    },
  },
  build: { emptyOutDir: false },
};
