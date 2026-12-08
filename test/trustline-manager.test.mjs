import test from 'node:test';
import assert from 'node:assert/strict';
import * as StellarSdk from '../frontend/node_modules/@stellar/stellar-sdk/lib/index.js';
import {
  TESTNET_TRUSTLINE_ASSETS,
  scanAccountTrustlines,
  buildChangeTrustTransaction
} from '../frontend/src/services/trustlineManager.js';

const TEST_PUBKEY = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';

test('scanAccountTrustlines classifies missing trustlines when only native XLM exists', () => {
  const status = scanAccountTrustlines([{ asset_type: 'native', balance: '10000.0000000' }]);
  assert.deepEqual(status, { USDC: 'missing', EURC: 'missing' });
});

test('scanAccountTrustlines marks USDC and EURC active only when both code and issuer match', () => {
  const status = scanAccountTrustlines([
    { asset_type: 'native', balance: '1000.0000000' },
    {
      asset_type: 'credit_alphanum4',
      asset_code: 'USDC',
      asset_issuer: TESTNET_TRUSTLINE_ASSETS.USDC.issuer,
      balance: '0.0000000'
    },
    {
      asset_type: 'credit_alphanum4',
      asset_code: 'EURC',
      asset_issuer: 'GDIFFERENTISSUERAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      balance: '50.0000000'
    }
  ]);
  assert.deepEqual(status, { USDC: 'active', EURC: 'missing' });
});

test('buildChangeTrustTransaction builds a valid Operation.changeTrust transaction for USDC and EURC', () => {
  const sourceAccount = new StellarSdk.Account(TEST_PUBKEY, '100');

  for (const code of ['USDC', 'EURC']) {
    const tx = buildChangeTrustTransaction({
      sourceAccount,
      assetCode: code,
      networkPassphrase: StellarSdk.Networks.TESTNET,
      baseFee: '100',
      sdk: StellarSdk
    });
    assert.equal(tx.operations.length, 1);
    assert.equal(tx.operations[0].type, 'changeTrust');
    assert.equal(tx.operations[0].line.code, code);
    assert.equal(tx.operations[0].line.issuer, TESTNET_TRUSTLINE_ASSETS[code].issuer);
    assert.ok(tx.toXDR().length > 20);
  }
});

test('buildChangeTrustTransaction rejects unsupported asset codes', () => {
  const sourceAccount = new StellarSdk.Account(TEST_PUBKEY, '100');
  assert.throws(
    () => buildChangeTrustTransaction({ sourceAccount, assetCode: 'DOGE', sdk: StellarSdk }),
    /Unsupported trustline asset/
  );
});
