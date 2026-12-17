import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { chromium } from '@playwright/test';
import config from './vite.config.mjs';

// This consumer imports generated Vue components. Application callbacks own removal.
const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'dismiss-'));
console.log(out);
const source = `
import {createApp,h} from 'vue';
import Stack from '@fsds/Stack.vue';
import Notice from '@fsds/controls/AlertNotice/AlertNotice.vue';
import Title from '@fsds/controls/AlertNotice/AlertNoticeTitle.vue';
import Body from '@fsds/controls/AlertNotice/AlertNoticeBody.vue';
import {FsdsMessagesProvider} from '@fsds/messages';
import '@fsds/tokens.css';
import '@fsds/controls/AlertNotice/AlertNotice.css';
window.dismissCalls=[];
const notice=(i,title,props={})=>h(Notice,{status:i?'warning':'success',level:'section',dismissible:true,dismissLabel:'Fermer',onDismiss:()=>window.dismissCalls.push(i),...props},()=>[
  h(Title,null,()=>title),h(Body,null,()=> 'Your changes are visible.')
]);
createApp({render:()=>h(FsdsMessagesProvider,{messages:{AlertNotice:{dismiss:'Conflict'}}},()=>h(Stack,{as:'article',variant:'vertical',style:{boxSizing:'border-box',width:'480px',padding:'16px',gap:'12px',alignItems:'stretch',fontFamily:'system-ui'}},()=>[
  notice(0,'Saved'),notice(1,'Second title',{dismissLabel:'Cerrar'}),notice(2,'Permanent',{dismissible:false})
]))}).mount('#app');
`;
const built = await build({
  ...config,
  configFile: false,
  logLevel: 'error',
  resolve: {
    ...config.resolve,
    alias: {
      ...config.resolve.alias,
      '@fsds/messages': resolve(import.meta.dirname, '../../../packages/ds-vue/src/primitives/messages.ts'),
    },
  },
  plugins: [
    ...config.plugins,
    {
      name: 'dismiss-consumer',
      resolveId(id) {
        if (id === 'dismiss-consumer') return '\0dismiss-consumer';
      },
      load(id) {
        if (id === '\0dismiss-consumer') return source;
      },
    },
  ],
  build: { write: false, cssCodeSplit: false, rollupOptions: { input: 'dismiss-consumer' } },
});
const css = built.output
  .filter((o) => o.type === 'asset' && o.fileName.endsWith('.css'))
  .map((o) => o.source)
  .join('\n');
const js = built.output
  .filter((o) => o.type === 'chunk')
  .map((o) => o.code)
  .join('\n');
writeFileSync(
  join(out, 'app.html'),
  '<!doctype html><meta charset="utf-8"><title>Notice dismissal consumer</title><style>' +
    css +
    '</style><div id="app"></div><script type="module">' +
    js +
    '</script>',
);
const browser = await chromium.launch();
const report = { errors: [], widths: [] };
try {
  const page = await browser.newPage({ viewport: { width: 560, height: 620 } });
  page.setDefaultTimeout(3000);
  page.on('pageerror', (e) => report.errors.push(e.message));
  await page.setContent('<div id="app"></div>');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: js, type: 'module' });
  await page.locator('article').waitFor();
  const notices = page.getByRole('alert');
  assert.equal(await notices.count(), 3);
  assert.equal(await notices.nth(2).getByRole('button').count(), 0);
  for (const width of [480, 320]) {
    report.widths.push(
      await page.evaluate((width) => {
        const article = document.querySelector('article');
        article.style.width = width + 'px';
        return {
          width,
          notices: [...article.querySelectorAll('[role=alert]')].map((n) => ({
            width: n.getBoundingClientRect().width,
            buttons: [...n.querySelectorAll('button')].map((b) => ({
              text: b.textContent,
              name: b.getAttribute('aria-label'),
              width: b.offsetWidth,
              height: b.offsetHeight,
            })),
          })),
        };
      }, width),
    );
    await page.screenshot({ path: join(out, width + '.png') });
  }
  report.tree = await page.locator('article').ariaSnapshot();
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  for (const measured of report.widths) {
    for (const n of measured.notices) assert.equal(n.width, measured.width - 32);
    for (const b of measured.notices.flatMap((n) => n.buttons)) {
      assert.equal(b.text, b.name);
      assert(b.width >= 24 && b.height >= 24, 'Dismiss must have a visible hit area at both widths');
    }
  }
  const first = notices.nth(0).getByRole('button', { name: 'Fermer', exact: true });
  const second = notices.nth(1).getByRole('button', { name: 'Cerrar', exact: true });
  await first.click();
  assert.deepEqual(await page.evaluate(() => window.dismissCalls), [0]);
  await page.keyboard.press('Tab');
  assert(await second.evaluate((el) => el === document.activeElement));
  assert(await second.evaluate((el) => el.matches(':focus-visible')));
  report.focus = await second.evaluate((el) => ({
    width: getComputedStyle(el).outlineWidth,
    style: getComputedStyle(el).outlineStyle,
  }));
  assert.notEqual(report.focus.style, 'none');
  assert(parseFloat(report.focus.width) > 0);
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => window.dismissCalls), [0, 1]);
  await page.keyboard.press('Space');
  report.calls = await page.evaluate(() => window.dismissCalls);
  assert.deepEqual(report.calls, [0, 1, 1]);
  assert.equal(await notices.count(), 3, 'The application owns removing notices');
  assert.equal(await notices.nth(1).getByRole('heading').innerText(), 'Second title');
  assert.deepEqual(report.errors, []);
  await page.screenshot({ path: join(out, 'focus.png') });
  console.log(JSON.stringify(report, null, 2));
} finally {
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  await browser.close();
}
