// Launch a separate extension host and profile for a disposable fixture only.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
export async function workbench(out, folder, selector, run, file = '') {
  const profile = join(out, 'profile');
  mkdirSync(join(profile, 'User'), { recursive: true });
  writeFileSync(
    join(profile, 'User', 'settings.json'),
    JSON.stringify({
      'workbench.startupEditor': 'none',
      // Fixtures live inside a checkout. Don't prompt to open the enclosing
      // repository over the webview's controls in this disposable profile.
      'git.openRepositoryInParentFolders': 'never',
      'telemetry.telemetryLevel': 'off',
      'update.mode': 'none',
      'chat.disableAIFeatures': true,
      'workbench.tips.enabled': false,
      'window.restoreWindows': 'none',
      'extensions.autoUpdate': false,
    }),
  );
  const cli = process.env.DESIGNER_CODE || '/Applications/Visual Studio Code.app/Contents/MacOS/Code';
  const proc = spawn(
    cli,
    [
      '--user-data-dir=' + profile,
      '--extensions-dir=' + join(out, 'extensions'),
      '--disable-updates',
      '--skip-welcome',
      '--skip-release-notes',
      '--new-window',
      '--remote-debugging-port=0',
      '--extensionDevelopmentPath=' + join(import.meta.dirname, 'extension'),
      '--extensionTestsPath=' + join(import.meta.dirname, 'extension', 'smoke.cjs'),
      folder,
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, DESIGNER_SMOKE_DIR: folder, DESIGNER_SMOKE_OUT: out, DESIGNER_SMOKE_PAGE: file },
    },
  );
  let endpoint;
  proc.stdout.on('data', (d) => process.stdout.write(d));
  proc.stderr.on('data', (d) => {
    process.stderr.write(d);
    endpoint ??= String(d).match(
      /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\w-]+)/,
    )?.[1];
  });
  let browser, window;
  try {
    const portFile = join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !endpoint && proc.exitCode === null; i++) {
      if (existsSync(portFile)) {
        const [port, path] = readFileSync(portFile, 'utf8').split('\n');
        if (port && path) endpoint = 'ws://127.0.0.1:' + port + path;
      }
      await delay(150);
    }
    assert(endpoint, 'No debugging endpoint on the disposable Code window');
    browser = await chromium.connectOverCDP(endpoint);
    let designer;
    for (let i = 0; i < 160 && !designer && proc.exitCode === null; i++) {
      window = browser
        .contexts()[0]
        ?.pages()
        .find((p) => p.url().includes('workbench'));
      if (window) {
        const manage = window.getByText('Manage', { exact: true }).first();
        if (
          (await manage.isVisible()) &&
          (await window.getByText(/Restricted Mode is intended/).isVisible()) &&
          !(await window.getByText('Trust', { exact: true }).first().isVisible())
        ) {
          await manage.click({ timeout: 1500 });
          await delay(400);
        }
        const trust = window.getByRole('button', { name: /^(Yes, I trust the authors|Trust)$/i }).first();
        if ((await trust.isVisible()) && existsSync(join(out, 'workspace-ok'))) {
          const text = await window.locator('body').innerText();
          assert(existsSync(join(out, 'workspace-ok')), 'Unexpected trust prompt');
          console.log('Trust UI', text.slice(0, 700));
          await trust.click({ timeout: 2000 });
        }
        for (const f of window.frames()) {
          if (f.url().startsWith('vscode-webview:') && (await f.locator(selector).count())) {
            designer = f;
            break;
          }
        }
      }
      await delay(150);
    }
    assert(designer, 'Missing Designer webview');
    window.setDefaultTimeout(5000);
    await run(designer, window);
  } catch (error) {
    if (window && !window.isClosed()) {
      console.error((await window.locator('body').innerText()).slice(0, 1100));
      console.error(window.frames().map((f) => f.url().slice(0, 75)));
      await window.screenshot({ path: join(out, 'failure.png') });
    }
    throw error;
  } finally {
    await browser?.close();
    writeFileSync(join(out, 'end'), 'stop');
    // Electron can keep the disposable process alive after the extension
    // host exits, especially when the conflict check leaves a dirty buffer.
    // Only signal the exact child we launched with this isolated profile.
    const alive = () => proc.exitCode === null && proc.signalCode === null;
    for (let i = 0; i < 40 && alive(); i++) await delay(125);
    if (alive()) {
      proc.kill('SIGTERM');
      for (let i = 0; i < 40 && alive(); i++) await delay(125);
    }
    if (alive()) {
      console.warn('Closing unresponsive Designer test profile', profile);
      proc.kill('SIGKILL');
      for (let i = 0; i < 40 && alive(); i++) await delay(125);
    }
    assert(!alive(), 'The isolated Designer workbench did not exit');
  }
}
