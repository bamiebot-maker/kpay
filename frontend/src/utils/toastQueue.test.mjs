import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_VISIBLE_TOASTS,
  DEFAULT_TOAST_DURATION_MS,
  createToastItem,
  toastQueueReducer
} from './toastQueue.js';

describe('toastQueue & native dialog audit', () => {
  it('normalizes toast variants and duration defaults', () => {
    const t1 = createToastItem({ id: 't1', message: 'Saved', variant: 'success' });
    assert.equal(t1.variant, 'success');
    assert.equal(t1.durationMs, DEFAULT_TOAST_DURATION_MS);

    const t2 = createToastItem({ id: 't2', message: 'Unknown', variant: 'invalid', durationMs: -5 });
    assert.equal(t2.variant, 'info');
    assert.equal(t2.durationMs, DEFAULT_TOAST_DURATION_MS);
  });

  it('caps visible toasts to MAX_VISIBLE_TOASTS FIFO', () => {
    let queue = [];
    for (let i = 1; i <= MAX_VISIBLE_TOASTS + 2; i++) {
      queue = toastQueueReducer(queue, {
        type: 'ADD',
        payload: createToastItem({ id: `t-${i}`, message: `Msg ${i}` })
      });
    }
    assert.equal(queue.length, MAX_VISIBLE_TOASTS);
    assert.equal(queue[0].id, 't-3');
    assert.equal(queue[queue.length - 1].id, `t-${MAX_VISIBLE_TOASTS + 2}`);
  });

  it('dismisses a single toast by id and clears all toasts', () => {
    let queue = [
      createToastItem({ id: 'a', message: 'A' }),
      createToastItem({ id: 'b', message: 'B' })
    ];
    queue = toastQueueReducer(queue, { type: 'DISMISS', id: 'a' });
    assert.equal(queue.length, 1);
    assert.equal(queue[0].id, 'b');

    queue = toastQueueReducer(queue, { type: 'CLEAR' });
    assert.equal(queue.length, 0);
  });

  it('confirms zero native alert() or window.confirm() calls remain in frontend/src', () => {
    const srcRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
    const violations = [];

    function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf8');
          if (/(^|[^.\w])(window\.)?(alert|confirm)\s*\(/.test(content)) {
            violations.push(path.relative(srcRoot, full));
          }
        }
      }
    }

    walk(srcRoot);
    assert.deepEqual(violations, [], `Found native browser dialogs in: ${violations.join(', ')}`);
  });
});
