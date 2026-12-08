import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONTRACT_METADATA,
  formatMiddleEllipsis,
  buildContractExplorerUrl
} from '../frontend/src/constants/contractMetadata.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('CONTRACT_METADATA stays in sync with contracts/soroban_kpay/deployed.testnet.json', () => {
  const deployedPath = path.join(rootDir, 'contracts', 'soroban_kpay', 'deployed.testnet.json');
  const deployed = JSON.parse(fs.readFileSync(deployedPath, 'utf8'));

  assert.equal(CONTRACT_METADATA.contractId, deployed.contractId);
  assert.equal(CONTRACT_METADATA.wasmHash, deployed.wasmHash);
  assert.equal(CONTRACT_METADATA.wasmBytes, deployed.wasmBytes);
  assert.equal(CONTRACT_METADATA.adminAddress, deployed.adminAddress);
  assert.equal(CONTRACT_METADATA.network, deployed.network);
  assert.equal(CONTRACT_METADATA.explorerUrl, deployed.explorerUrl);
});

test('formatMiddleEllipsis truncates long contract IDs and preserves short strings', () => {
  assert.equal(
    formatMiddleEllipsis(CONTRACT_METADATA.contractId, 6, 4),
    'CDNA7D...HFDC'
  );
  assert.equal(formatMiddleEllipsis('SHORT', 6, 4), 'SHORT');
  assert.equal(formatMiddleEllipsis('', 6, 4), '');
});

test('buildContractExplorerUrl builds valid Stellar.Expert URLs for testnet and public', () => {
  assert.equal(
    buildContractExplorerUrl(CONTRACT_METADATA.contractId),
    `https://stellar.expert/explorer/testnet/contract/${CONTRACT_METADATA.contractId}`
  );
  assert.equal(
    buildContractExplorerUrl(CONTRACT_METADATA.contractId, 'public'),
    `https://stellar.expert/explorer/public/contract/${CONTRACT_METADATA.contractId}`
  );
});
