import { mkdirSync, copyFileSync, constants } from 'node:fs';
import { resolve, join } from 'node:path';
import { initialize } from './host.mjs';
const folder = resolve(process.argv[2] || 'tmp/designer-screen');
mkdirSync(folder, { recursive: true });
for (const name of ['index.html', 'main.mjs'])
  copyFileSync(new URL('project/' + name, import.meta.url), join(folder, name), constants.COPYFILE_EXCL);
initialize(folder);
console.log(folder);
