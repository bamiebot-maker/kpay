import test from 'node:test';
import assert from 'node:assert/strict';
import * as StellarSdk from '../frontend/node_modules/@stellar/stellar-sdk/lib/index.js';
import {
  KPAY_SOROBAN_CONTRACT_ID,
  inspectSorobanContractState,
  inspectSorobanIntent
} from '../frontend/src/services/sorobanContractInspector.js';

test('inspectSorobanContractState simulates get_intent_count() and returns parsed count', async () => {
  const mockServer = {
    simulateTransaction: async () => ({
      latestLedger: 245001,
      result: { retval: StellarSdk.nativeToScVal(14n, { type: 'u64' }) }
    })
  };

  const telemetry = await inspectSorobanContractState({
    contractId: KPAY_SOROBAN_CONTRACT_ID,
    sdk: StellarSdk,
    server: mockServer
  });

  assert.equal(telemetry.ok, true);
  assert.equal(telemetry.status, 'online');
  assert.equal(telemetry.intentCount, 14);
  assert.equal(telemetry.latestLedger, 245001);
  assert.ok(telemetry.explorerUrl.includes(KPAY_SOROBAN_CONTRACT_ID));
});

test('inspectSorobanContractState handles RPC network downtime gracefully', async () => {
  const failingServer = {
    simulateTransaction: async () => {
      throw new Error('ECONNREFUSED soroban-testnet.stellar.org');
    }
  };

  const telemetry = await inspectSorobanContractState({
    sdk: StellarSdk,
    server: failingServer
  });

  assert.equal(telemetry.ok, false);
  assert.equal(telemetry.status, 'offline');
  assert.equal(telemetry.intentCount, null);
  assert.match(telemetry.error, /ECONNREFUSED/);
});

test('inspectSorobanContractState handles simulation error payloads gracefully', async () => {
  const simErrorServer = {
    simulateTransaction: async () => ({
      error: 'HostError: contract not found',
      latestLedger: 245002
    })
  };

  const telemetry = await inspectSorobanContractState({
    sdk: StellarSdk,
    server: simErrorServer
  });

  assert.equal(telemetry.ok, false);
  assert.equal(telemetry.status, 'offline');
  assert.equal(telemetry.intentCount, null);
  assert.match(telemetry.error, /contract not found/);
});

test('inspectSorobanIntent simulates get_intent(id) and decodes return value', async () => {
  const mockServer = {
    simulateTransaction: async () => ({
      latestLedger: 245010,
      result: { retval: StellarSdk.nativeToScVal('pending', { type: 'symbol' }) }
    })
  };

  const res = await inspectSorobanIntent(3, { sdk: StellarSdk, server: mockServer });
  assert.equal(res.ok, true);
  assert.equal(res.intentId, 3);
  assert.equal(res.intent, 'pending');
  assert.equal(res.latestLedger, 245010);
});

test('inspectSorobanIntent rejects invalid or negative intent IDs without RPC call', async () => {
  const res = await inspectSorobanIntent(-1, { sdk: StellarSdk });
  assert.equal(res.ok, false);
  assert.match(res.error, /non-negative integer/);
});
