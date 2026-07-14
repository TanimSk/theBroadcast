import test from 'node:test';
import assert from 'node:assert/strict';
import { getStoredFileUrl } from '../lib/upload-response.js';

test('uses stored_path from the transfer upload response', () => {
  assert.equal(
    getStoredFileUrl({
      filename: 'phyman-logo.jpg',
      stored_path: 'https://transfer.raphysicsedu.com//uploads/test/example.jpg',
      compression_started: false,
    }),
    'https://transfer.raphysicsedu.com//uploads/test/example.jpg',
  );
});
