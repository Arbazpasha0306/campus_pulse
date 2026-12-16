import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFixedWindow } from '../src/middleware/security.js';

test('evaluateFixedWindow initializes new window when no record exists', () => {
  const res = evaluateFixedWindow({
    existing: null,
    nowSeconds: 1000,
    maxRequests: 15,
    windowSeconds: 900,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.isReset, true);
  assert.equal(res.nextCount, 1);
  assert.equal(res.windowExpiresAt, 1900);
  assert.equal(res.remaining, 14);
});

test('evaluateFixedWindow resets expired window', () => {
  const res = evaluateFixedWindow({
    existing: { request_count: 15, window_expires_at: 1000 },
    nowSeconds: 1000,
    maxRequests: 15,
    windowSeconds: 900,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.isReset, true);
  assert.equal(res.nextCount, 1);
});

test('evaluateFixedWindow increments active window and blocks when limit reached', () => {
  const step = evaluateFixedWindow({
    existing: { request_count: 14, window_expires_at: 1500 },
    nowSeconds: 1200,
    maxRequests: 15,
    windowSeconds: 900,
  });
  assert.equal(step.allowed, true);
  assert.equal(step.nextCount, 15);
  assert.equal(step.remaining, 0);

  const blocked = evaluateFixedWindow({
    existing: { request_count: 15, window_expires_at: 1500 },
    nowSeconds: 1200,
    maxRequests: 15,
    windowSeconds: 900,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfter, 300);
});
