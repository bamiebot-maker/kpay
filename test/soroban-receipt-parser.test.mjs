import test from 'node:test';
import assert from 'node:assert/strict';
import * as StellarSdk from '../frontend/node_modules/@stellar/stellar-sdk/lib/index.js';
import {
  rawSorobanRpcCall,
  decodeScValSafely,
  extractReturnValueSafely,
  pollSorobanTransaction
} from '../frontend/src/services/sorobanRpcReceipt.js';

// Base64 encoding of a Protocol 24/25 TransactionMetaV4 header (union discriminant = 4)
// In @stellar/stellar-sdk v13, xdr.TransactionMeta.fromXDR throws "Bad union switch: 4".
const PROTOCOL_24_META_V4_XDR = Buffer.from([0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0x00]).toString('base64');

test('decodeScValSafely decodes native ScVal objects and base64 XDR strings cleanly', () => {
  const numScVal = StellarSdk.nativeToScVal(42n, { type: 'u64' });
  const resObj = decodeScValSafely(numScVal, StellarSdk);
  assert.equal(resObj.ok, true);
  assert.equal(resObj.value, 42n);

  const symScVal = StellarSdk.nativeToScVal('executed', { type: 'symbol' });
  const resXdr = decodeScValSafely(symScVal.toXDR('base64'), StellarSdk);
  assert.equal(resXdr.ok, true);
  assert.equal(resXdr.value, 'executed');
});

test('decodeScValSafely catches malformed XDR without throwing', () => {
  const res = decodeScValSafely('NOT_VALID_XDR!!!', StellarSdk);
  assert.equal(res.ok, false);
  assert.equal(res.value, null);
  assert.ok(res.error);
});

test('extractReturnValueSafely handles Protocol 24/25 TransactionMetaV4 without Bad union switch crash', () => {
  // Verify the SDK itself actually throws Bad union switch: 4 on this payload
  assert.throws(
    () => StellarSdk.xdr.TransactionMeta.fromXDR(PROTOCOL_24_META_V4_XDR, 'base64'),
    /Bad union switch: 4/
  );

  const simulatedRetval = StellarSdk.nativeToScVal(7n, { type: 'u64' });
  const extracted = extractReturnValueSafely(
    {
      status: 'SUCCESS',
      ledger: 1234567,
      resultMetaXdr: PROTOCOL_24_META_V4_XDR
    },
    { simulatedRetval, sdk: StellarSdk }
  );

  assert.equal(extracted.returnValue, 7n);
  assert.equal(extracted.returnValueSource, 'simulated_retval');
  assert.equal(extracted.protocolMetaFallback, true);
  assert.match(extracted.warning, /Bad union switch: 4/);
});

test('pollSorobanTransaction polls raw JSON-RPC getTransaction across NOT_FOUND -> SUCCESS with Protocol 24/25 meta', async () => {
  const calls = [];
  const simulatedRetval = StellarSdk.nativeToScVal('ok', { type: 'symbol' });
  const mockFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.method);
    const result =
      calls.length === 1
        ? { status: 'NOT_FOUND', latestLedger: 9001 }
        : {
            status: 'SUCCESS',
            ledger: 9002,
            createdAt: '1796751720',
            resultMetaXdr: PROTOCOL_24_META_V4_XDR
          };
    return {
      ok: true,
      status: 200,
      json: async () => ({ jsonrpc: '2.0', id: body.id, result })
    };
  };

  const receipt = await pollSorobanTransaction('abc123def456', {
    fetchImpl: mockFetch,
    maxAttempts: 3,
    intervalMs: 1,
    simulatedRetval,
    sdk: StellarSdk
  });

  assert.deepEqual(calls, ['getTransaction', 'getTransaction']);
  assert.equal(receipt.status, 'SUCCESS');
  assert.equal(receipt.txHash, 'abc123def456');
  assert.equal(receipt.ledger, 9002);
  assert.equal(receipt.returnValue, 'ok');
  assert.equal(receipt.returnValueSource, 'simulated_retval');
  assert.equal(receipt.protocolMetaFallback, true);
});

test('pollSorobanTransaction throws descriptive error on FAILED status and timeout', async () => {
  const failFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ jsonrpc: '2.0', id: 1, result: { status: 'FAILED', ledger: 555 } })
  });

  await assert.rejects(
    () => pollSorobanTransaction('deadbeef', { fetchImpl: failFetch, maxAttempts: 2, intervalMs: 1 }),
    /failed on-chain/
  );

  const pendingFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ jsonrpc: '2.0', id: 1, result: { status: 'NOT_FOUND' } })
  });

  await assert.rejects(
    () => pollSorobanTransaction('pendinghash', { fetchImpl: pendingFetch, maxAttempts: 2, intervalMs: 1 }),
    /Timed out waiting for Soroban transaction/
  );
});

test('rawSorobanRpcCall surfaces JSON-RPC error payloads clearly', async () => {
  const errFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid hash' } })
  });

  await assert.rejects(
    () => rawSorobanRpcCall('getTransaction', { hash: 'bad' }, { fetchImpl: errFetch }),
    /Invalid hash/
  );
});
