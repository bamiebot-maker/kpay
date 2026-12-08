import test from 'node:test';
import assert from 'node:assert/strict';
import { formatStellarError } from './stellarErrorDecoder.js';

test('decodes Horizon op_underfunded from structured response.data.extras.result_codes', () => {
  const err = {
    message: 'Request failed with status code 400',
    response: {
      data: {
        extras: {
          result_codes: {
            transaction: 'tx_failed',
            operations: ['op_underfunded'],
          },
        },
      },
    },
  };
  const msg = formatStellarError(err);
  assert.match(msg, /Insufficient balance/i);
});

test('decodes Horizon op_no_destination from structured result_codes', () => {
  const err = {
    response: {
      data: {
        extras: {
          result_codes: {
            transaction: 'tx_failed',
            operations: ['op_no_destination'],
          },
        },
      },
    },
  };
  const msg = formatStellarError(err);
  assert.match(msg, /does not exist yet/i);
});

test('decodes Horizon tx_bad_seq from structured result_codes', () => {
  const err = {
    extras: {
      result_codes: {
        transaction: 'tx_bad_seq',
      },
    },
  };
  const msg = formatStellarError(err);
  assert.match(msg, /sequence number is out of date/i);
});

test('decodes Horizon tx_insufficient_fee and op_no_trust', () => {
  assert.match(
    formatStellarError(new Error('Transaction failed: tx_insufficient_fee')),
    /Network fee is too low/i,
  );
  assert.match(
    formatStellarError({
      result_codes: { transaction: 'tx_failed', operations: ['op_no_trust'] },
    }),
    /trustline/i,
  );
});

test('decodes Soroban Time condition not yet satisfied panic', () => {
  const err = new Error(
    'HostError: Error(Contract, #4) Event log: "Time condition not yet satisfied"',
  );
  const msg = formatStellarError(err);
  assert.match(msg, /Time lock condition has not been reached/i);
});

test('decodes Soroban Auth InvalidAction and Budget ExceededLimit traps', () => {
  assert.match(
    formatStellarError(new Error('HostError: Error(Auth, InvalidAction)')),
    /Authorization failed/i,
  );
  assert.match(
    formatStellarError(new Error('HostError: Error(Budget, ExceededLimit)')),
    /resource budget/i,
  );
});

test('decodes Soroban generic Contract Error #N and UnreachableCodeReached', () => {
  assert.match(
    formatStellarError(new Error('HostError: Error(Contract, #12)')),
    /Contract Error #12/,
  );
  assert.match(
    formatStellarError(new Error('HostError: Error(WasmVm, UnreachableCodeReached)')),
    /panicked during execution/i,
  );
});

test('falls back cleanly on plain Error messages and null/empty inputs', () => {
  assert.equal(formatStellarError(new Error('Custom wallet rejection')), 'Custom wallet rejection');
  assert.match(formatStellarError(null), /unexpected Stellar network error/i);
});
