const inside = typeof window.acquireVsCodeApi === 'function';
const api = inside ? window.acquireVsCodeApi() : null;
const pending = new Map();
if (inside)
  window.addEventListener('message', ({ data }) => {
    if (!pending.has(data?.id)) return;
    pending.get(data.id)(data);
    pending.delete(data.id);
  });
export async function invoke(op) {
  let result;
  if (api) {
    const id = crypto.randomUUID();
    result = await new Promise((resolve) => {
      pending.set(id, resolve);
      api.postMessage({ id, op });
    });
  } else {
    const key = document.querySelector('meta[name=session]').content;
    if (op.kind === 'sync') {
      const probe = await fetch('/changes', { headers: { 'X-Designer': key } });
      if (!probe.ok) throw Error('Session unavailable. Reopen the editor.');
      const { state, error } = await probe.json();
      if (error) throw Error(error);
      if (state === false) return { unchanged: true };
    }
    const response = await fetch('/editor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Designer': key,
      },
      body: JSON.stringify(op),
    });
    if (!response.ok) throw Error('Session unavailable. Reopen the editor.');
    result = await response.json();
  }
  if (result.error) throw Error(result.error);
  return result.state;
}
