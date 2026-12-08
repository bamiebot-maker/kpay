import test from 'node:test';
import assert from 'node:assert/strict';
import * as StellarSdk from '@stellar/stellar-sdk';
import { getAssetContractId, resolveNetworkPassphrase } from './sacResolver.js';

const EXPECTED_TESTNET_XLM_SAC =
  'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
const EXPECTED_TESTNET_USDC_SAC =
  'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
const EXPECTED_PUBLIC_XLM_SAC =
  'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA';
const EXPECTED_PUBLIC_USDC_SAC =
  'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75';

test('derives canonical Testnet native XLM SAC address', () => {
  assert.equal(getAssetContractId('XLM', 'TESTNET'), EXPECTED_TESTNET_XLM_SAC);
  assert.equal(getAssetContractId('native', 'testnet'), EXPECTED_TESTNET_XLM_SAC);
  assert.equal(getAssetContractId('xlm'), EXPECTED_TESTNET_XLM_SAC);
});

test('derives canonical Testnet USDC SAC address', () => {
  assert.equal(getAssetContractId('USDC', 'TESTNET'), EXPECTED_TESTNET_USDC_SAC);
  assert.equal(getAssetContractId('usdc', 'testnet'), EXPECTED_TESTNET_USDC_SAC);
});

test('derives valid C... SAC address for Testnet EURC', () => {
  const eurcSac = getAssetContractId('EURC', 'TESTNET');
  assert.equal(StellarSdk.StrKey.isValidContract(eurcSac), true);
  assert.notEqual(eurcSac, EXPECTED_TESTNET_USDC_SAC);
});

test('derives canonical Public/Mainnet XLM and USDC SAC addresses', () => {
  assert.equal(getAssetContractId('XLM', 'PUBLIC'), EXPECTED_PUBLIC_XLM_SAC);
  assert.equal(getAssetContractId('XLM', 'MAINNET'), EXPECTED_PUBLIC_XLM_SAC);
  assert.equal(getAssetContractId('USDC', 'PUBLIC'), EXPECTED_PUBLIC_USDC_SAC);
});

test('supports explicit CODE:ISSUER and customIssuer overrides', () => {
  const issuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
  assert.equal(
    getAssetContractId(`USDC:${issuer}`, 'TESTNET'),
    EXPECTED_TESTNET_USDC_SAC,
  );
  assert.equal(
    getAssetContractId('USDC', 'TESTNET', issuer),
    EXPECTED_TESTNET_USDC_SAC,
  );
});

test('resolves network passphrases and rejects invalid inputs', () => {
  assert.equal(resolveNetworkPassphrase('TESTNET'), StellarSdk.Networks.TESTNET);
  assert.equal(resolveNetworkPassphrase('MAINNET'), StellarSdk.Networks.PUBLIC);
  assert.throws(() => getAssetContractId('UNKNOWN_TOKEN', 'TESTNET'), /Unknown asset/i);
  assert.throws(() => getAssetContractId('USDC', 'TESTNET', 'BAD_ISSUER'), /Invalid Stellar issuer/i);
  assert.throws(() => getAssetContractId('XLM', 'MARSNET'), /Unsupported Stellar network/i);
  assert.throws(() => getAssetContractId('', 'TESTNET'), /Asset code is required/i);
});
