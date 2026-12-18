import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { root as trailbook } from '../../declarative-app/routes.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { animator } from '../animator.mjs';
import { session } from './host.mjs';
import { surface, answer } from './surface.mjs';

export async function serve(folder = trailbook, project, file) {
  if (!file && existsSync(resolve(folder, 'app.json')) && !existsSync(resolve(folder, 'design.json')))
    file = 'index.json';
  const open = file ? (await import('./page-host.mjs')).pageSession : session;
  const sessions = new Map();
  let host;
  const app = createServer(async (req, res) => {
    const refuse = (status, message = '') => {
      res.writeHead(status, { 'Content-Type': 'text/plain' });
      res.end(message);
    };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    try {
      if (req.headers.host !== host) return refuse(403);
      if (!file && req.method === 'GET' && req.url.startsWith('/animator?')) {
        const html = animator(folder, new URL(req.url, 'http://' + host).searchParams);
        res.writeHead(200, {
          'Content-Type': 'text/html;charset=utf-8',
          'Content-Security-Policy':
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
        });
        return res.end(html);
      }
      if (req.method === 'GET' && req.url === '/') {
        const key = randomUUID();
        const html = surface(key, project?.url, !!file);
        const dispatch = open(folder, file);
        if (sessions.size >= 16) sessions.delete(sessions.keys().next().value);
        sessions.set(key, dispatch);
        res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
        return res.end(html);
      }
      if (req.url === '/favicon.ico') return refuse(204);
      const dispatch = sessions.get(req.headers['x-designer']);
      // The idle browser only needs a change bit. Keep stale-session checks
      // and replacement on the serialized editor command path.
      if (file && dispatch && req.method === 'GET' && req.url === '/changes') {
        const response = answer(dispatch, { kind: 'changed' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(response));
      }
      if (
        !dispatch ||
        req.url !== '/editor' ||
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        req.headers['content-type'] !== 'application/json'
      )
        return refuse(403);
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) return refuse(413);
      }
      const operation = JSON.parse(body);
      const response = answer(dispatch, operation);
      if (project && response.state) response.state.projectUrl = project.url;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(response));
    } catch (error) {
      refuse(400, error.message);
    }
  });
  await new Promise((done, reject) => app.once('error', reject).listen(0, '127.0.0.1', done));
  host = '127.0.0.1:' + app.address().port;
  return { url: 'http://' + host, close: () => app.close() };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const folder = resolve(process.argv[2] || trailbook);
  console.log('Designer', folder, (await serve(folder, undefined, process.argv[3])).url);
}
