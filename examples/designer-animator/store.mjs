import {
  openSync,
  readFileSync,
  writeFileSync,
  closeSync,
  fsyncSync,
  renameSync,
  unlinkSync,
  existsSync,
} from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { parsePage, replay } from './document.mjs';
import { check } from './graph.mjs';
import { isDeepStrictEqual } from 'node:util';

export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const serialize = (records) => records.map((r) => JSON.stringify(r) + '\n').join('');

function durable(path, bytes) {
  const fd = openSync(path, 'wx', 0o600);
  try {
    writeFileSync(fd, bytes);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function syncDirectory(path) {
  const fd = openSync(dirname(path), 'r');
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function openPage(path, context) {
  const bytes = readFileSync(path, 'utf8');
  const records = parsePage(bytes);
  return { hash: digest(bytes), records, document: replay(records, context) };
}

// Single local writer. A prepared journal owns the write until publication or explicit recovery.
// A crash leaves the original or entire replacement page readable. Never auto-promote a journal.
export function savePage(path, context, expectedHash, records, afterPrepare = () => {}) {
  const current = openPage(path, context);
  check(current.hash === expectedHash, 'source conflict');
  check(
    records.length > current.records.length &&
      isDeepStrictEqual(records.slice(0, current.records.length), current.records),
    'history rewrite',
  );
  replay(records, context);
  const journal = path + '.pending';
  const next = path + '.next';
  const bytes = serialize(records);
  durable(journal, JSON.stringify({ expectedHash, hash: digest(bytes), bytes }));
  syncDirectory(path);
  durable(next, bytes);
  afterPrepare();
  check(digest(readFileSync(path)) === expectedHash, 'source conflict');
  renameSync(next, path);
  syncDirectory(path);
  unlinkSync(journal);
  syncDirectory(path);
  return openPage(path, context);
}

export function recovery(path, context) {
  const current = openPage(path, context);
  const journal = path + '.pending';
  if (!existsSync(journal)) return { status: 'clean', current };
  try {
    const { expectedHash, hash, bytes } = JSON.parse(readFileSync(journal, 'utf8'));
    check(digest(bytes) === hash, 'journal checksum');
    const records = parsePage(bytes);
    const document = replay(records, context);
    const status =
      hash === current.hash
        ? 'published'
        : expectedHash === current.hash &&
            records.length > current.records.length &&
            isDeepStrictEqual(records.slice(0, current.records.length), current.records)
          ? 'pending'
          : 'conflict';
    return { current, status, records, document };
  } catch (error) {
    return { current, status: 'damaged', message: error.message };
  }
}

// Called only after reviewing the pending revision. Never promote a stale or damaged journal.
export function finishRecovery(path, context, expectedHash, pendingHash) {
  const result = recovery(path, context);
  check(
    result.current.hash === expectedHash && ['pending', 'published'].includes(result.status),
    'recovery conflict',
  );
  const bytes = serialize(result.records);
  check(digest(bytes) === pendingHash, 'different pending revision');
  if (result.status === 'pending') {
    const next = path + '.next';
    if (!existsSync(next)) durable(next, bytes);
    check(digest(readFileSync(next)) === pendingHash, 'different prepared page');
    check(digest(readFileSync(path)) === expectedHash, 'source conflict');
    renameSync(next, path);
    syncDirectory(path);
  }
  check(digest(readFileSync(path)) === pendingHash, 'recovery conflict');
  unlinkSync(path + '.pending');
  syncDirectory(path);
  return openPage(path, context);
}
