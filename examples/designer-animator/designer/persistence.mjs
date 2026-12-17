// Explicit local recovery; no component or document code is executed as a command.
import { resolve } from 'node:path';
import { inspectRecovery, recover } from './host.mjs';
const [folder, choice] = process.argv.slice(2);
if (!folder || (choice && !['previous', 'next'].includes(choice)))
  throw Error('Usage: node persistence.mjs PROJECT [previous|next]');
console.log(
  JSON.stringify(choice ? recover(resolve(folder), choice) : inspectRecovery(resolve(folder)), null, 2),
);
