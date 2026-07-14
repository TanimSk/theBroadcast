import test from 'node:test';
import assert from 'node:assert/strict';
import { getLoremWordCount, makeLorem } from '../public/lorem.js';

test('uses 50 lorem words by default', () => {
  assert.equal(getLoremWordCount(''), 50);
  assert.equal(makeLorem(50).split(/\s+/).length, 50);
});

test('uses the words query parameter and caps it at 500', () => {
  assert.equal(getLoremWordCount('?words=100'), 100);
  assert.equal(makeLorem(100).split(/\s+/).length, 100);
  assert.equal(getLoremWordCount('?words=900'), 500);
  assert.equal(makeLorem(500).split(/\s+/).length, 500);
});

test('falls back to 50 for invalid word counts', () => {
  assert.equal(getLoremWordCount('?words=0'), 50);
  assert.equal(getLoremWordCount('?words=-10'), 50);
  assert.equal(getLoremWordCount('?words=hello'), 50);
});
