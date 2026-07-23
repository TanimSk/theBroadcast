import { getLoremWordCount, makeLorem } from './lorem.js';

const board = document.querySelector('#board');
const reveal = document.querySelector('#reveal');
const status = document.querySelector('#status');
const passwordDialog = document.querySelector('#passwordDialog');
const passwordForm = document.querySelector('#passwordForm');
const passwordInput = document.querySelector('#passwordInput');
const passwordCancel = document.querySelector('#passwordCancel');
let pendingAction;

function localUrl(path) {
  return new URL(path, window.location.href).toString();
}

function logClientEvent(event, details = {}) {
  void fetch(localUrl('api/log'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, details }),
    keepalive: true,
  }).catch(() => {});
}

const loremWordCount = getLoremWordCount(window.location.search);
document.querySelector('#loremText').textContent = makeLorem(loremWordCount);
logClientEvent('lorem_rendered', { wordCount: loremWordCount });

document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && document.activeElement !== passwordInput) {
    document.querySelector('#textInput').focus();
  }
});

function setStatus(message = '') { status.textContent = message; }

function askForPassword(action) {
  logClientEvent('password_prompt_opened');
  pendingAction = action;
  passwordInput.value = '';
  passwordDialog.showModal();
  passwordInput.focus();
}

passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  logClientEvent('password_submitted', {
    passwordLength: passwordInput.value.length,
  });
  const action = pendingAction;
  passwordDialog.close();
  pendingAction = null;
  if (action) await action(passwordInput.value);
});

passwordCancel.addEventListener('click', () => {
  logClientEvent('password_prompt_cancelled');
  pendingAction = null;
  passwordDialog.close();
});

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const body = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(body?.error || 'Request failed.');
  return body;
}

function showEntry(entry) {
  reveal.replaceChildren();
  if (entry.type === 'file') {
    const link = document.createElement('a');
    link.className = 'download'; link.href = entry.content; link.download = ''; link.textContent = 'Download file';
    reveal.append(link);
  } else {
    reveal.textContent = entry.content;
  }
}

function render(entries) {
  const textForm = document.querySelector('#textForm');
  const loremText = document.querySelector('#loremText');
  board.replaceChildren();
  board.append(loremText, document.createTextNode(' '));
  for (const entry of entries) {
    const button = document.createElement('button');
    button.className = `entry ${entry.type}`;
    button.textContent = entry.word;
    const createdAt = new Date(entry.createdAt);
    button.title = Number.isNaN(createdAt.getTime()) ? 'Creation time unavailable' : `Created: ${createdAt.toLocaleString()}`;
    button.addEventListener('click', () => showEntry(entry));
    board.append(button, document.createTextNode(' '));
  }
  board.append(textForm);
}

async function loadEntries() {
  try {
    const entries = await request(localUrl('api/entries'));
    logClientEvent('entries_rendered', { count: entries.length });
    render(entries);
  } catch (error) {
    logClientEvent('entries_load_failed', { message: error.message });
    setStatus(error.message);
  }
}

document.querySelector('#textForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.querySelector('#textInput');
  const content = input.value.trim();
  if (!content) return;
  logClientEvent('text_submission_started', { contentLength: content.length });
  askForPassword(async (password) => {
    try {
      const word = randomWord();
      await request(localUrl('api/entries/text'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word, content, password }) });
      logClientEvent('text_submission_succeeded', { wordLength: word.length });
      input.value = '';
      input.style.width = '5ch';
      setStatus('');
      await loadEntries();
    } catch (error) {
      logClientEvent('text_submission_failed', { message: error.message });
      setStatus(error.message);
    }
  });
});

document.querySelector('#textInput').addEventListener('input', (event) => {
  event.currentTarget.style.width = `${Math.max(5, event.currentTarget.value.length + 1)}ch`;
});

document.addEventListener('drop', (event) => {
  if (event.target.closest('.entry')) return;
  event.preventDefault();
  chooseFile(event.dataTransfer.files[0]);
});

document.addEventListener('dragover', (event) => event.preventDefault());

const dropzone = document.querySelector('#dropzone');
const fileInput = document.querySelector('#fileInput');
dropzone.addEventListener('dragover', (event) => { event.preventDefault(); dropzone.classList.add('active'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('active'));
dropzone.addEventListener('drop', (event) => { event.preventDefault(); dropzone.classList.remove('active'); chooseFile(event.dataTransfer.files[0]); });
fileInput.addEventListener('change', () => chooseFile(fileInput.files[0]));

function chooseFile(file) {
  if (!file) return;
  logClientEvent('file_selected', { fileName: file.name, fileSize: file.size, mimeType: file.type });
  askForPassword(async (password) => {
    const word = randomWord();
    logClientEvent('file_word_generated', { fileName: file.name, wordLength: word.length });
    logClientEvent('file_upload_started', { fileName: file.name, fileSize: file.size, mimeType: file.type, wordLength: word.length });
    const form = new FormData(); form.append('file', file); form.append('word', word); form.append('password', password);
    try {
      await request(localUrl('api/entries/file'), { method: 'POST', body: form });
      logClientEvent('file_upload_succeeded', { fileName: file.name, fileSize: file.size });
      setStatus(''); fileInput.value = ''; await loadEntries();
    } catch (error) {
      logClientEvent('file_upload_failed', { fileName: file.name, fileSize: file.size, message: error.message });
      setStatus(error.message);
    }
  });
}

function randomWord() {
  const starts = ['ba', 'ca', 'da', 'fa', 'ka', 'la', 'ma', 'na', 'ra', 'sa', 'ta', 'va', 'ze'];
  const middles = ['lo', 'mi', 'ne', 'ra', 'ri', 'so', 'ta', 've', 'xo', 'zu'];
  const ends = ['den', 'lis', 'mon', 'ra', 'ren', 'ris', 'ta', 'ton', 'va', 'zen'];
  const randomIndex = (length) => crypto.getRandomValues(new Uint32Array(1))[0] % length;
  return `${starts[randomIndex(starts.length)]}${middles[randomIndex(middles.length)]}${ends[randomIndex(ends.length)]}`;
}

loadEntries();
