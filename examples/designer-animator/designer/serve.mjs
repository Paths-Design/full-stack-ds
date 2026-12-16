import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { session } from './host.mjs';
import { surface, answer } from './surface.mjs';

export async function serve(folder) {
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
      if (req.method === 'GET' && req.url === '/') {
        const key = randomUUID();
        const html = surface(key);
        const dispatch = session(folder);
        if (sessions.size >= 16) sessions.delete(sessions.keys().next().value);
        sessions.set(key, dispatch);
        res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
        return res.end(html);
      }
      if (req.url === '/favicon.ico') return refuse(204);
      const dispatch = sessions.get(req.headers['x-designer']);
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
      const response = answer(dispatch, JSON.parse(body));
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
  const folder = resolve(process.argv[2] || 'tmp/designer-screen');
  console.log('Designer', folder, (await serve(folder)).url);
}
