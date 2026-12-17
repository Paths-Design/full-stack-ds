// This opt-in entrypoint is only for a trusted project using the local runtime adapter.
import { resolve } from 'node:path';
import { session } from '../host.mjs';
import { serve } from '../serve.mjs';
import { startProject, attachProject } from './project.mjs';

const [, , dir, url] = process.argv;
if (!dir) throw Error('Pass a project directory and optionally its running adapter URL.');
const folder = resolve(dir);
const view = session(folder)({ kind: 'read' });
if (!view.target) throw Error('Save a package-backed project first.');
const project = url ? await attachProject(url, folder) : await startProject(folder);
try {
  const editor = await serve(folder, project);
  console.log('Designer', editor.url, 'Project', project.url, project.ownership);
  const stop = async () => {
    editor.close();
    await project.close();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
} catch (error) {
  await project.close();
  throw error;
}
