import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import { ACTIVE_WINDOW_MS, addEntry, deleteEntry, readEntries } from './lib/store.js';
import { isValidPassword } from './lib/password.js';
import { logEvent } from './lib/logger.js';
import { getStoredFileUrl } from './lib/upload-response.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const root = path.dirname(fileURLToPath(import.meta.url));
const basePath = normalizeBasePath(process.env.BASE_PATH || '');
const maxFileSize = Number(process.env.MAX_FILE_SIZE_MB || 25) * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize },
});
const router = express.Router();

function normalizeBasePath(value) {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '/') return '';
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}`;
}

router.use(express.json({ limit: '100kb' }));
router.use((req, res, next) => {
  const startedAt = Date.now();
  res.on('finish', () => {
    void logEvent('http_request', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
      ip: req.ip,
    });
  });
  next();
});
router.use(express.static(path.join(root, 'public')));

function requirePassword(req, res, next) {
  const valid = isValidPassword(req.body?.password || req.headers['x-broadcast-password']);
  void logEvent(valid ? 'password_accepted' : 'password_rejected', {
    method: req.method,
    path: req.path,
    ip: req.ip,
  });
  if (!valid) {
    return res.status(401).json({ error: 'Invalid or expired password.' });
  }
  next();
}

function makeEntry({ type, word, content }) {
  const createdAt = new Date();
  return {
    id: crypto.randomUUID(),
    type,
    word: word.trim(),
    content,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + ACTIVE_WINDOW_MS).toISOString(),
  };
}

router.get('/api/entries', async (_req, res, next) => {
  try {
    const entries = await readEntries();
    void logEvent('entries_read', { count: entries.length });
    res.json(entries);
  } catch (error) {
    next(error);
  }
});

router.post('/api/log', async (req, res) => {
  const event = typeof req.body?.event === 'string' ? req.body.event.slice(0, 80) : 'client_event';
  const details = req.body?.details && typeof req.body.details === 'object' ? req.body.details : {};
  const safeDetails = Object.fromEntries(Object.entries(details).filter(([key]) => !/password|secret|key|token|content/i.test(key)));
  await logEvent(`client_${event}`, { ...safeDetails, ip: req.ip });
  res.status(204).end();
});

router.post('/api/entries/text', requirePassword, async (req, res, next) => {
  try {
    const word = typeof req.body.word === 'string' ? req.body.word : '';
    const content = typeof req.body.content === 'string' ? req.body.content : '';
    if (!word.trim() || !content.trim() || word.length > 120 || content.length > 10_000) {
      return res.status(400).json({ error: 'A valid word and text are required.' });
    }
    const entry = makeEntry({ type: 'text', word, content });
    await addEntry(entry);
    void logEvent('text_created', { id: entry.id, wordLength: word.length, contentLength: content.length });
    res.status(201).json(entry);
  } catch (error) {
    next(error);
  }
});

router.post('/api/entries/file', upload.single('file'), requirePassword, async (req, res, next) => {
  try {
    const word = typeof req.body.word === 'string' ? req.body.word : '';
    if (!req.file || !word.trim() || word.length > 120) {
      return res.status(400).json({ error: 'A file and display word are required.' });
    }
    if (!process.env.TRANSFER_API_KEY) {
      return res.status(503).json({ error: 'File uploads are not configured.' });
    }

    void logEvent('external_upload_started', {
      fileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
    });
    const form = new FormData();
    form.append('file', new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
    const transferUrl = new URL('https://transfer.raphysicsedu.com/upload/');
    transferUrl.searchParams.set('key', process.env.TRANSFER_API_KEY);
    transferUrl.searchParams.set('path', 'theBroadcast');
    const transferResponse = await fetch(transferUrl, { method: 'POST', body: form });
    const transferBody = await transferResponse.text();
    if (!transferResponse.ok) {
      void logEvent('external_upload_rejected', { status: transferResponse.status, fileName: req.file.originalname });
      return res.status(502).json({ error: 'The file service rejected the upload.' });
    }

    let result;
    try { result = JSON.parse(transferBody); } catch { result = { url: transferBody.trim() }; }
    const fileUrl = getStoredFileUrl(result);
    if (!fileUrl) {
      void logEvent('external_upload_missing_url', { fileName: req.file.originalname });
      return res.status(502).json({ error: 'The file service returned no download link.' });
    }

    const entry = makeEntry({ type: 'file', word, content: fileUrl });
    await addEntry(entry);
    void logEvent('file_created', { id: entry.id, wordLength: word.length, fileName: req.file.originalname, fileSize: req.file.size, mimeType: req.file.mimetype });
    res.status(201).json(entry);
  } catch (error) {
    void logEvent('external_upload_failed', { name: error.name, message: error.message });
    next(error);
  }
});

router.delete('/api/entries/:id', requirePassword, async (req, res, next) => {
  try {
    const deleted = await deleteEntry(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Entry not found.' });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.use((error, req, res, _next) => {
  void logEvent('server_error', { method: req.method, path: req.path, name: error.name, code: error.code, message: error.message });
  if (req.path === '/api/entries/file') {
    void logEvent('file_upload_failed', { code: error.code, message: error.message });
  }
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File is too large.' });
  console.error(error);
  res.status(500).json({ error: 'Something went wrong.' });
});

app.use((req, res, next) => {
  if (basePath && req.path === basePath) {
    return res.redirect(308, `${basePath}/`);
  }
  next();
});
app.use(basePath || '/', router);

app.listen(port, () => {
  console.log(`theBroadcast running at http://localhost:${port}${basePath || ''}`);
});
