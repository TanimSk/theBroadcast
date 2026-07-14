import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const logDirectory = path.join(root, '..', 'logs');
const logPath = path.join(logDirectory, 'events.jsonl');
let logQueue = Promise.resolve();

export async function logEvent(event, details = {}) {
  const record = {
      timestamp: new Date().toISOString(),
      event,
      ...details,
  };
  console.log(`[event] ${record.timestamp} ${event}`, details);
  logQueue = logQueue.then(async () => {
    await mkdir(logDirectory, { recursive: true });
    await appendFile(logPath, `${JSON.stringify(record)}\n`);
  }).catch((error) => console.error('Unable to write event log:', error.message));
  return logQueue;
}
