import test from 'node:test';
import assert from 'node:assert/strict';
import * as StellarSdk from '../frontend/node_modules/@stellar/stellar-sdk/lib/index.js';
import {
  stroopsToXlm,
  parseSimulationResources,
  estimateSorobanFees
} from '../frontend/src/services/sorobanFeeEstimator.js';

test('stroopsToXlm converts stroops to 7-decimal XLM accurately', () => {
  assert.equal(stroopsToXlm(100), '0.0000100');
  assert.equal(stroopsToXlm(543210), '0.0543210');
  assert.equal(stroopsToXlm(10_000_000), '1.0000000');
  assert.equal(stroopsToXlm(-5), '0.0000000');
});

test('parseSimulationResources extracts CPU instructions, read/write bytes, and stroops/XLM fees', () => {
  const sim = {
    latestLedger: 300123,
    minResourceFee: '48200',
    cost: { cpuInsns: '1250000', memBytes: '4096', writeBytes: '512' }
  };

  const parsed = parseSimulationResources(sim, { baseFeeStroops: 100 });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.minResourceFeeStroops, 48200);
  assert.equal(parsed.totalFeeStroops, 48300);
  assert.equal(parsed.totalFeeXlm, '0.0048300');
  assert.equal(parsed.cpuInstructions, 1250000);
  assert.equal(parsed.readBytes, 4096);
  assert.equal(parsed.writeBytes, 512);
  assert.equal(parsed.warnings.length, 0);
});

test('parseSimulationResources surfaces restorePreamble and high-fee warnings before wallet signing', () => {
  const sim = {
    minResourceFee: '1500000',
    cost: { cpuInsns: '5000000', memBytes: '16384', writeBytes: '2048' },
    restorePreamble: { minResourceFee: '250000' }
  };

  const parsed = parseSimulationResources(sim, { baseFeeStroops: 100 });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.warnings.length, 2);
  assert.match(parsed.warnings[0], /Archived contract state/);
  assert.match(parsed.warnings[1], /exceeds 0\.1 XLM/);
});

test('estimateSorobanFees invokes simulateTransaction and returns structured fee metrics', async () => {
  const mockServer = {
    simulateTransaction: async () => ({
      latestLedger: 300500,
      minResourceFee: '31900',
      cost: { cpuInsns: '880000', memBytes: '2048', writeBytes: '256' },
      result: { retval: StellarSdk.nativeToScVal(0n, { type: 'u64' }) }
    })
  };

  const est = await estimateSorobanFees({
    sdk: StellarSdk,
    server: mockServer,
    baseFeeStroops: 100
  });

  assert.equal(est.ok, true);
  assert.equal(est.totalFeeStroops, 32000);
  assert.equal(est.totalFeeXlm, '0.0032000');
  assert.equal(est.cpuInstructions, 880000);
  assert.equal(est.readBytes, 2048);
  assert.equal(est.writeBytes, 256);
});

test('estimateSorobanFees surfaces simulation errors as pre-submission warnings without throwing', async () => {
  const errorServer = {
    simulateTransaction: async () => ({
      error: 'HostError: Error(Budget, ExceededLimit)',
      latestLedger: 300501
    })
  };

  const est = await estimateSorobanFees({ sdk: StellarSdk, server: errorServer });
  assert.equal(est.ok, false);
  assert.equal(est.warnings.length, 1);
  assert.match(est.warnings[0], /ExceededLimit/);
});
