import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  parseDeployArgs,
  inspectWasmArtifact,
  validateDeploymentMetadata,
  runDryRun,
  DEFAULT_DEPLOYMENT_OUT_PATH
} from '../scripts/deploy-soroban.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const deployScriptPath = path.join(rootDir, 'scripts', 'deploy-soroban.mjs');

test('parseDeployArgs parses --dry-run, --wasm, and --deployment flags', () => {
  const opts = parseDeployArgs(['--dry-run', '--wasm', '/tmp/a.wasm', '--deployment=/tmp/d.json']);
  assert.equal(opts.dryRun, true);
  assert.equal(opts.wasmPath, path.resolve('/tmp/a.wasm'));
  assert.equal(opts.deploymentPath, path.resolve('/tmp/d.json'));
});

test('parseDeployArgs rejects unknown flags and missing option values', () => {
  assert.throws(() => parseDeployArgs(['--unknown-flag']), /Unknown CLI argument/);
  assert.throws(() => parseDeployArgs(['--wasm']), /Missing value for --wasm/);
  assert.throws(() => parseDeployArgs(['--deployment', '--dry-run']), /Missing value for --deployment/);
});

test('inspectWasmArtifact computes exact SHA-256 hash and byte size for a WASM file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-wasm-test-'));
  const fakeWasm = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
  const wasmPath = path.join(tmpDir, 'kpay_intent.wasm');
  fs.writeFileSync(wasmPath, fakeWasm);

  const info = inspectWasmArtifact(wasmPath);
  const expectedHash = crypto.createHash('sha256').update(fakeWasm).digest('hex');

  assert.equal(info.wasmBytes, fakeWasm.length);
  assert.equal(info.wasmHashHex, expectedHash);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('inspectWasmArtifact throws clear error when WASM file is missing or empty', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-wasm-empty-'));
  assert.throws(() => inspectWasmArtifact(path.join(tmpDir, 'missing.wasm')), /Compiled WASM not found/);

  const emptyPath = path.join(tmpDir, 'empty.wasm');
  fs.writeFileSync(emptyPath, Buffer.alloc(0));
  assert.throws(() => inspectWasmArtifact(emptyPath), /empty or not a regular file/);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('validateDeploymentMetadata passes on repository deployed.testnet.json', () => {
  const deployed = JSON.parse(fs.readFileSync(DEFAULT_DEPLOYMENT_OUT_PATH, 'utf8'));
  const result = validateDeploymentMetadata(deployed);
  assert.equal(result.valid, true, `Expected valid schema, got errors: ${result.errors.join(', ')}`);
  assert.equal(result.errors.length, 0);
});

test('validateDeploymentMetadata rejects malformed deployment metadata', () => {
  const bad = {
    network: '',
    rpcUrl: 'http://insecure.local',
    contractId: 'NOT_A_CONTRACT_ID',
    wasmHash: 'short',
    wasmBytes: -1,
    adminAddress: 'INVALID_ADDR',
    uploadTxHash: 'bad',
    deployTxHash: 'bad',
    initTxHash: 'bad',
    verifiedIntentCount: -5,
    explorerUrl: 'not-a-url',
    deployedAt: 'invalid-date'
  };
  const result = validateDeploymentMetadata(bad);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 10);
});

test('CLI --dry-run verifies WASM and deployment metadata offline without spending fees', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-cli-dryrun-'));
  const fakeWasm = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x42]);
  const wasmPath = path.join(tmpDir, 'kpay_intent.wasm');
  fs.writeFileSync(wasmPath, fakeWasm);
  const expectedHash = crypto.createHash('sha256').update(fakeWasm).digest('hex');

  const stdout = execFileSync(
    process.execPath,
    [deployScriptPath, '--dry-run', '--wasm', wasmPath, '--deployment', DEFAULT_DEPLOYMENT_OUT_PATH],
    { encoding: 'utf8' }
  );

  assert.match(stdout, /\[DRY-RUN\] Verified WASM \(9 bytes\)/);
  assert.ok(stdout.includes(expectedHash));
  assert.match(stdout, /\[DRY-RUN\] Verified deployment metadata schema/);

  const summary = runDryRun({ wasmPath, deploymentPath: DEFAULT_DEPLOYMENT_OUT_PATH });
  assert.equal(summary.dryRun, true);
  assert.equal(summary.wasmHash, expectedHash);
  assert.equal(summary.deploymentMetadataChecked, true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
