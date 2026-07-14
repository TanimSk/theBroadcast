import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidPassword, passwordForDate } from '../lib/password.js';

test('creates the minute_sum-hour_sum password', () => {
  assert.equal(passwordForDate(new Date(2026, 6, 14, 8, 37)), '10_8');
  assert.equal(passwordForDate(new Date(2026, 6, 14, 23, 59)), '14_5');
});

test('accepts current and immediately previous minute', () => {
  const now = new Date(2026, 6, 14, 8, 37, 30);
  assert.equal(isValidPassword('10_8', now), true);
  assert.equal(isValidPassword('9_8', now), true);
  assert.equal(isValidPassword('wrong', now), false);
});
