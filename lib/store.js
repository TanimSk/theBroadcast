import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { logEvent } from './logger.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(root, '..', 'data.json');
const tempPath = path.join(root, '..', 'data.json.tmp');
let writeQueue = Promise.resolve();

export const ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function readEntries(now = Date.now()) {
  await mkdir(path.dirname(dataPath), { recursive: true });
  let entries;
  try {
    entries = JSON.parse(await readFile(dataPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    entries = [];
  }
  const activeEntries = entries.filter((entry) => new Date(entry.expiresAt).getTime() > now);
  const expiredCount = entries.length - activeEntries.length;
  if (expiredCount > 0) await logEvent('entries_expired', { count: expiredCount });
  return activeEntries;
}

export async function addEntry(entry) {
  writeQueue = writeQueue.then(async () => {
    const entries = await readEntries();
    await writeFile(tempPath, JSON.stringify([...entries, entry], null, 2));
    await rename(tempPath, dataPath);
    await logEvent('entry_stored', { id: entry.id, type: entry.type });
  });
  return writeQueue;
}

export async function deleteEntry(id) {
  let deleted = false;
  writeQueue = writeQueue.then(async () => {
    const entries = await readEntries();
    const remaining = entries.filter((entry) => {
      const keep = entry.id !== id;
      if (!keep) deleted = true;
      return keep;
    });
    await writeFile(tempPath, JSON.stringify(remaining, null, 2));
    await rename(tempPath, dataPath);
  });
  await writeQueue;
  await logEvent(deleted ? 'entry_deleted' : 'entry_delete_missed', { id });
  return deleted;
}
