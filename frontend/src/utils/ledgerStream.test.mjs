import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLedgerRecord, subscribeLedgerStream } from './ledgerStream.js';

describe('ledgerStream utilities', () => {
  it('normalizes Horizon ledger records into AppContext networkStats shape', () => {
    const res = normalizeLedgerRecord({
      sequence: 543210,
      base_fee_in_stroops: 150,
      successful_transaction_count: 14,
      operation_count: 29,
      closed_at: '2026-12-08T17:00:00Z'
    });
    assert.equal(res.lastBlock, 543210);
    assert.equal(res.gasPrice.current, 150);
    assert.equal(res.pendingTransactions, 14);
    assert.equal(res.operationCount, 29);
    assert.equal(normalizeLedgerRecord(null), null);
    assert.equal(normalizeLedgerRecord({ sequence: 0 }), null);
  });

  it('delivers live SSE ledger updates without starting fallback polling', () => {
    let emitMessage = null;
    let pollStarts = 0;
    const received = [];

    const unsubscribe = subscribeLedgerStream({
      streamFactory: (onMessage) => {
        emitMessage = onMessage;
        return () => {};
      },
      onLedger: (ledger) => received.push(ledger),
      pollFn: () => { pollStarts++; },
      setIntervalImpl: (fn) => {
        pollStarts++;
        return { fn };
      },
      clearIntervalImpl: () => {}
    });

    emitMessage({ sequence: 100001, base_fee_in_stroops: 100, successful_transaction_count: 3 });
    assert.equal(received.length, 1);
    assert.equal(received[0].lastBlock, 100001);
    assert.equal(pollStarts, 0);
    unsubscribe();
  });

  it('falls back to 15s polling when EventSource errors and stops polling on SSE recovery', () => {
    let emitMessage = null;
    let emitError = null;
    let activeTimer = null;
    let clearedCount = 0;
    let pollInvocations = 0;
    const statuses = [];

    const unsubscribe = subscribeLedgerStream({
      streamFactory: (onMessage, onError) => {
        emitMessage = onMessage;
        emitError = onError;
        return () => {};
      },
      onLedger: () => {},
      onStatusChange: (s) => statuses.push(s),
      pollFn: () => { pollInvocations++; },
      pollIntervalMs: 15000,
      setIntervalImpl: (fn, ms) => {
        assert.equal(ms, 15000);
        activeTimer = { fn };
        return activeTimer;
      },
      clearIntervalImpl: () => {
        clearedCount++;
        activeTimer = null;
      }
    });

    emitError(new Error('EventSource disconnected'));
    assert.ok(activeTimer !== null);
    assert.equal(statuses.at(-1), 'polling-fallback');

    activeTimer.fn();
    assert.equal(pollInvocations, 1);

    // SSE recovers -> fallback polling stops
    emitMessage({ sequence: 100002, base_fee_in_stroops: 120 });
    assert.equal(activeTimer, null);
    assert.equal(clearedCount, 1);
    assert.equal(statuses.at(-1), 'sse-live');
    unsubscribe();
  });

  it('falls back cleanly when streamFactory throws', () => {
    let timerCreated = false;
    const unsubscribe = subscribeLedgerStream({
      streamFactory: () => {
        throw new Error('EventSource unsupported');
      },
      onLedger: () => {},
      pollFn: () => {},
      setIntervalImpl: () => {
        timerCreated = true;
        return 1;
      },
      clearIntervalImpl: () => {}
    });

    assert.equal(timerCreated, true);
    unsubscribe();
  });

  it('cleans up stream listener and fallback timer on unmount without leaks', () => {
    let emitMessage = null;
    let emitError = null;
    let streamClosed = 0;
    let timerCleared = 0;
    let ledgerCalls = 0;

    const unsubscribe = subscribeLedgerStream({
      streamFactory: (onMessage, onError) => {
        emitMessage = onMessage;
        emitError = onError;
        return () => {
          streamClosed++;
        };
      },
      onLedger: () => { ledgerCalls++; },
      pollFn: () => {},
      setIntervalImpl: () => 42,
      clearIntervalImpl: (id) => {
        assert.equal(id, 42);
        timerCleared++;
      }
    });

    emitError(new Error('disconnect'));
    unsubscribe();
    unsubscribe(); // idempotent

    // Late messages after unmount are ignored
    emitMessage({ sequence: 999999, base_fee_in_stroops: 100 });
    assert.equal(streamClosed, 1);
    assert.equal(timerCleared, 1);
    assert.equal(ledgerCalls, 0);
  });
});
