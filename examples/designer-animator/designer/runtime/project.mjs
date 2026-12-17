// Explicit local adapter. Project commands and Vite configs are never discovered or executed.
import { createServer } from 'vite';
import { observe } from './observe.mjs';
import { project } from '../model.mjs';
import { emit } from '../emit.mjs';
import vue from '@vitejs/plugin-vue';
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

const digest = (text) => createHash('sha256').update(text).digest('hex');
const workspaceId = (folder) => createHash('sha256').update(realpathSync(folder)).digest('hex');
export async function startProject(folder, { port = 0 } = {}) {
  const root = realpathSync(folder);
  const key = randomUUID();
  let renderedRevision = null,
    lastError = null,
    checks = 0;
  const plugin = {
    name: 'designer-project-observer',
    enforce: 'pre',
    // Fingerprint the actual input before Vue compiles it. The saved SFC stays untouched.
    transform(code, id) {
      if (id !== join(root, 'Design.vue')) return;
      return {
        code: code.replace(
          'data-design-revision="',
          'data-design-source="' + digest(code) + '" data-design-revision="',
        ),
        map: null,
      };
    },
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: { type: 'module' },
          children: '(' + observe.toString() + ')(' + JSON.stringify(key) + ')',
        },
      ];
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/__designer/')) return next();
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json');
        const origin = 'http://' + req.headers.host;
        if (req.headers.origin && req.headers.origin !== origin) {
          res.statusCode = 403;
          return res.end('{}');
        }
        if (req.url === '/__designer/rendered' && req.method === 'POST') {
          if (req.headers['x-designer-observer'] !== key) {
            res.statusCode = 403;
            return res.end('{}');
          }
          let body = '';
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 100) {
              res.statusCode = 413;
              return res.end('{}');
            }
          }
          try {
            const { revision } = JSON.parse(body);
            if (!Number.isSafeInteger(revision) || revision < 0) throw Error();
            renderedRevision = revision;
          } catch {
            res.statusCode = 400;
          }
          return res.end('{}');
        }
        if (req.url !== '/__designer/runtime' || req.method !== 'GET') {
          res.statusCode = 404;
          return res.end('{}');
        }
        let sourceHash = null,
          savedRevision = null,
          matches = false;
        try {
          const source = JSON.parse(readFileSync(join(root, 'design.json'), 'utf8'));
          savedRevision = source.document.revision;
          const code = readFileSync(join(root, 'Design.vue'), 'utf8');
          sourceHash = digest(code);
          matches = code === emit(project(source));
          await server.transformRequest('/Design.vue');
          await server.transformRequest('/main.mjs');
          lastError = null;
        } catch (error) {
          lastError = String(error.message);
        }
        checks++;
        res.end(
          JSON.stringify({
            workspace: workspaceId(root),
            matches,
            sourceHash,
            savedRevision,
            renderedRevision,
            error: lastError,
            checks,
          }),
        );
      });
    },
  };
  const server = await createServer({
    configFile: false,
    root,
    plugins: [vue(), plugin],
    server: {
      hmr: { overlay: false },
      host: '127.0.0.1',
      port,
      strictPort: !!port,
      fs: { strict: true, allow: [root] },
    },
    logLevel: 'error',
  });
  await server.listen();
  const url = 'http://127.0.0.1:' + server.httpServer.address().port;
  return {
    url,
    ownership: 'started',
    status: async () => (await fetch(url + '/__designer/runtime')).json(),
    close: () => server.close(),
  };
}
export async function attachProject(url, folder) {
  const parsed = new URL(url);
  if (
    parsed.username ||
    parsed.password ||
    parsed.protocol !== 'http:' ||
    parsed.hostname !== '127.0.0.1' ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  )
    throw Error('Expected an explicit local project URL');
  const response = await fetch(new URL('/__designer/runtime', parsed), { redirect: 'error' });
  if (!response.ok) throw Error('Project observer unavailable');
  const state = await response.json();
  if (state.workspace !== workspaceId(folder)) throw Error('Different project folder');
  if (!Object.hasOwn(state, 'savedRevision')) throw Error('Project observer unavailable');
  return {
    url: parsed.origin,
    ownership: 'attached',
    status: async () => (await fetch(new URL('/__designer/runtime', parsed), { redirect: 'error' })).json(),
    close: async () => {},
  };
}
