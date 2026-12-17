import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
export function surface(key = '', projectUrl, pageMode = false) {
  const entry = pageMode ? 'page' : 'editor';
  if (projectUrl && !/^http:\/\/127\.0\.0\.1:\d+$/.test(projectUrl))
    throw Error('Expected a loopback project');
  const nonce = randomBytes(20).toString('hex');
  const js = readFileSync(new URL('./dist/' + entry + '.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('./dist/' + entry + '.css', import.meta.url), 'utf8');
  const policy =
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" +
    nonce +
    "'; connect-src " +
    (key ? "'self'" : "'none'") +
    "; base-uri 'none'; form-action 'none'" +
    (pageMode ? '; img-src data:' : '') +
    (projectUrl ? '; frame-src ' + projectUrl : '');
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    policy +
    '"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="session" content="' +
    key +
    '"><title>Designer</title><style>' +
    css +
    '</style></head><body style="padding:0;margin:0"><div id="app"></div><script nonce="' +
    nonce +
    '">' +
    js.replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>'
  );
}
export function answer(dispatch, op) {
  try {
    return { state: dispatch(op) };
  } catch (error) {
    return { error: error.message };
  }
}
