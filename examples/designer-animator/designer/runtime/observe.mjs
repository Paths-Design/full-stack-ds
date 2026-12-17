// Runs in the application frame, independent of the editor's draft and history.
export function observe(key) {
  const badge = document.createElement('output');
  badge.id = 'designer-runtime';
  badge.setAttribute('aria-live', 'polite');
  badge.style.cssText =
    'position:fixed;bottom:8px;left:8px;padding:8px 12px;background:#111;color:white;z-index:2147483647;font:12px system-ui;border:1px solid #666;border-radius:6px';
  document.body.append(badge);
  async function tick() {
    try {
      const state = await (await fetch('/__designer/runtime')).json();
      const instance = document.querySelector('#app [data-design-revision]')?.dataset;
      const mounted = Number(instance?.designRevision);
      const current =
        !state.error &&
        state.matches &&
        instance?.designSource === state.sourceHash &&
        Number.isSafeInteger(mounted) &&
        mounted === state.savedRevision;
      if (current && mounted !== state.renderedRevision) {
        const result = await fetch('/__designer/rendered', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Designer-Observer': key },
          body: JSON.stringify({ revision: mounted }),
        });
        if (!result.ok) throw Error('Observation failed');
      }
      badge.dataset.revision = String(mounted);
      badge.dataset.state = state.error ? 'failed' : current ? 'current' : 'stale';
      const message =
        'Saved ' +
        state.savedRevision +
        ' · Rendered ' +
        (Number.isSafeInteger(mounted) ? mounted : '—') +
        ' · ' +
        (state.error ? 'Build failed · Preview stale' : badge.dataset.state);
      if (badge.textContent !== message) badge.textContent = message;
      badge.title = state.error || '';
    } catch {
      badge.dataset.state = 'disconnected';
      badge.textContent = 'Project disconnected';
    }
    setTimeout(tick, 250);
  }
  tick();
}
