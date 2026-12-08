/**
 * KPay Soroban Contract Testnet Deployer
 * Deploys compiled kpay_intent.wasm directly to Stellar Testnet via Soroban RPC
 * (with raw JSON-RPC polling compatible with Protocol 24/25 TransactionMetaV4).
 *
 * Usage:
 *   node scripts/deploy-soroban.mjs [--dry-run] [--wasm <path>] [--deployment <path>]
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

export const SOROBAN_RPC_URL = 'https://soroban-testnet.stellar.org';
export const DEFAULT_WASM_PATH = path.join(
  rootDir,
  'contracts',
  'soroban_kpay',
  'target',
  'wasm32-unknown-unknown',
  'release',
  'kpay_intent.wasm'
);
export const DEFAULT_DEPLOYMENT_OUT_PATH = path.join(
  rootDir,
  'contracts',
  'soroban_kpay',
  'deployed.testnet.json'
);

const CONTRACT_ID_REGEX = /^C[A-Z2-7]{55}$/;
const STELLAR_PUBKEY_REGEX = /^G[A-Z2-7]{55}$/;
const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/;

/**
 * Parse and validate CLI arguments for deploy-soroban.mjs.
 * @param {string[]} argv
 * @returns {{ dryRun: boolean, wasmPath: string, deploymentPath: string }}
 */
export function parseDeployArgs(argv = []) {
  const options = {
    dryRun: false,
    wasmPath: DEFAULT_WASM_PATH,
    deploymentPath: DEFAULT_DEPLOYMENT_OUT_PATH
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--wasm') {
      const next = argv[++i];
      if (!next || next.startsWith('--')) {
        throw new Error('Missing value for --wasm option.');
      }
      options.wasmPath = path.resolve(next);
    } else if (arg.startsWith('--wasm=')) {
      const val = arg.slice('--wasm='.length);
      if (!val) {
        throw new Error('Missing value for --wasm option.');
      }
      options.wasmPath = path.resolve(val);
    } else if (arg === '--deployment') {
      const next = argv[++i];
      if (!next || next.startsWith('--')) {
        throw new Error('Missing value for --deployment option.');
      }
      options.deploymentPath = path.resolve(next);
    } else if (arg.startsWith('--deployment=')) {
      const val = arg.slice('--deployment='.length);
      if (!val) {
        throw new Error('Missing value for --deployment option.');
      }
      options.deploymentPath = path.resolve(val);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}. Supported flags: --dry-run, --wasm <path>, --deployment <path>`);
    }
  }

  return options;
}

/**
 * Verify that a compiled WASM file exists, is non-empty, and compute its SHA-256 digest.
 * @param {string} wasmPath
 * @returns {{ wasmPath: string, wasmBuffer: Buffer, wasmBytes: number, wasmHash: Buffer, wasmHashHex: string }}
 */
export function inspectWasmArtifact(wasmPath = DEFAULT_WASM_PATH) {
  if (!fs.existsSync(wasmPath)) {
    throw new Error(
      `Compiled WASM not found at ${wasmPath}. Run cargo build --target wasm32-unknown-unknown --release first.`
    );
  }

  const stat = fs.statSync(wasmPath);
  if (!stat.isFile() || stat.size === 0) {
    throw new Error(`WASM artifact at ${wasmPath} is empty or not a regular file.`);
  }

  const wasmBuffer = fs.readFileSync(wasmPath);
  const wasmHash = crypto.createHash('sha256').update(wasmBuffer).digest();
  const wasmHashHex = wasmHash.toString('hex');

  return {
    wasmPath,
    wasmBuffer,
    wasmBytes: wasmBuffer.length,
    wasmHash,
    wasmHashHex
  };
}

/**
 * Validate the schema of contracts/soroban_kpay/deployed.testnet.json.
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateDeploymentMetadata(data) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: ['Deployment metadata must be a JSON object.'] };
  }

  if (typeof data.network !== 'string' || !data.network.trim()) {
    errors.push('Missing or invalid "network" string.');
  }
  if (typeof data.rpcUrl !== 'string' || !data.rpcUrl.startsWith('https://')) {
    errors.push('Missing or invalid "rpcUrl" (must start with https://).');
  }
  if (typeof data.contractId !== 'string' || !CONTRACT_ID_REGEX.test(data.contractId)) {
    errors.push('Invalid "contractId" (must be a 56-char Soroban C... contract ID).');
  }
  if (typeof data.wasmHash !== 'string' || !SHA256_HEX_REGEX.test(data.wasmHash)) {
    errors.push('Invalid "wasmHash" (must be a 64-char lowercase hex SHA-256 digest).');
  }
  if (typeof data.wasmBytes !== 'number' || !Number.isInteger(data.wasmBytes) || data.wasmBytes <= 0) {
    errors.push('Invalid "wasmBytes" (must be a positive integer).');
  }
  if (typeof data.adminAddress !== 'string' || !STELLAR_PUBKEY_REGEX.test(data.adminAddress)) {
    errors.push('Invalid "adminAddress" (must be a 56-char Stellar G... public key).');
  }
  for (const field of ['uploadTxHash', 'deployTxHash', 'initTxHash']) {
    if (typeof data[field] !== 'string' || !SHA256_HEX_REGEX.test(data[field])) {
      errors.push(`Invalid "${field}" (must be a 64-char lowercase hex transaction hash).`);
    }
  }
  if (typeof data.verifiedIntentCount !== 'number' || data.verifiedIntentCount < 0) {
    errors.push('Invalid "verifiedIntentCount" (must be a non-negative number).');
  }
  if (typeof data.explorerUrl !== 'string' || !data.explorerUrl.startsWith('https://')) {
    errors.push('Invalid "explorerUrl" (must be an https:// URL).');
  }
  if (typeof data.deployedAt !== 'string' || Number.isNaN(Date.parse(data.deployedAt))) {
    errors.push('Invalid "deployedAt" (must be a valid ISO-8601 timestamp).');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Execute offline dry-run verification without spending Testnet fees or making RPC calls.
 * @param {{ wasmPath: string, deploymentPath: string }} options
 */
export function runDryRun(options) {
  const artifact = inspectWasmArtifact(options.wasmPath);

  let deploymentValidation = null;
  if (options.deploymentPath && fs.existsSync(options.deploymentPath)) {
    const raw = fs.readFileSync(options.deploymentPath, 'utf8');
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error(`Invalid JSON in deployment metadata at ${options.deploymentPath}: ${err.message}`);
    }
    deploymentValidation = validateDeploymentMetadata(parsed);
    if (!deploymentValidation.valid) {
      throw new Error(
        `Deployment metadata validation failed (${options.deploymentPath}): ${deploymentValidation.errors.join('; ')}`
      );
    }
  }

  const summary = {
    dryRun: true,
    wasmPath: artifact.wasmPath,
    wasmBytes: artifact.wasmBytes,
    wasmHash: artifact.wasmHashHex,
    deploymentMetadataChecked: deploymentValidation !== null,
    deploymentPath: deploymentValidation !== null ? options.deploymentPath : null
  };

  console.log(`✅ [DRY-RUN] Verified WASM (${artifact.wasmBytes} bytes), SHA-256: ${artifact.wasmHashHex}`);
  if (deploymentValidation) {
    console.log(`✅ [DRY-RUN] Verified deployment metadata schema: ${options.deploymentPath}`);
  }
  return summary;
}

async function rawRpcCall(method, params) {
  const res = await fetch(SOROBAN_RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params })
  });
  const json = await res.json();
  if (json.error) {
    throw new Error(`RPC ${method} error: ${JSON.stringify(json.error)}`);
  }
  return json.result;
}

async function waitForTx(hash) {
  for (let i = 0; i < 30; i++) {
    const res = await rawRpcCall('getTransaction', { hash });
    if (res.status === 'SUCCESS') {
      return { ...res, txHash: hash };
    }
    if (res.status === 'FAILED') {
      throw new Error(`Transaction ${hash} failed on Soroban RPC`);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Timed out waiting for Soroban transaction ${hash}`);
}

async function prepareSignAndSend(StellarSdk, networkPassphrase, server, sourceAccount, signerKeypair, operation) {
  const tx = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase
  })
    .addOperation(operation)
    .setTimeout(60)
    .build();

  // Simulate first to capture returnValue cleanly (avoids client-side TransactionMetaV4 parsing issue)
  const sim = await server.simulateTransaction(tx);
  if (StellarSdk.rpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation failed: ${sim.error}`);
  }

  const assembled = StellarSdk.rpc.assembleTransaction(tx, sim).build();
  assembled.sign(signerKeypair);

  const sendRes = await rawRpcCall('sendTransaction', { transaction: assembled.toXDR() });
  if (sendRes.status === 'ERROR') {
    throw new Error(`sendTransaction error: ${JSON.stringify(sendRes)}`);
  }

  const confirmed = await waitForTx(sendRes.hash);
  return {
    ...confirmed,
    simulatedReturnVal: sim.result?.retval || null
  };
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseDeployArgs(argv);

  if (options.dryRun) {
    return runDryRun(options);
  }

  const { wasmBuffer, wasmHash, wasmHashHex } = inspectWasmArtifact(options.wasmPath);
  console.log(`Found WASM (${wasmBuffer.length} bytes), SHA-256: ${wasmHashHex}`);

  const StellarSdk = await import('../frontend/node_modules/@stellar/stellar-sdk/lib/index.js');
  const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

  const server = new StellarSdk.rpc.Server(SOROBAN_RPC_URL);
  const deployer = process.env.KPAY_DEPLOYER_SECRET
    ? StellarSdk.Keypair.fromSecret(process.env.KPAY_DEPLOYER_SECRET)
    : StellarSdk.Keypair.random();

  console.log(`Deployer public key: ${deployer.publicKey()}`);

  // Fund via Friendbot if needed
  try {
    await server.getAccount(deployer.publicKey());
  } catch (e) {
    console.log('Funding deployer via Stellar Friendbot...');
    const fb = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(deployer.publicKey())}`);
    if (!fb.ok) {
      throw new Error(`Friendbot funding failed (${fb.status})`);
    }
  }

  // 1. Upload Contract WASM
  console.log('1/3 Uploading KPay Soroban WASM to Stellar Testnet...');
  let account = await server.getAccount(deployer.publicKey());
  const uploadResult = await prepareSignAndSend(
    StellarSdk,
    NETWORK_PASSPHRASE,
    server,
    account,
    deployer,
    StellarSdk.Operation.uploadContractWasm({ wasm: wasmBuffer })
  );
  console.log(`WASM uploaded! Tx: ${uploadResult.txHash}`);

  // 2. Deploy Custom Contract Instance
  console.log('2/3 Instantiating KPayContract on Stellar Testnet...');
  account = await server.getAccount(deployer.publicKey());
  const salt = crypto.randomBytes(32);
  const deployResult = await prepareSignAndSend(
    StellarSdk,
    NETWORK_PASSPHRASE,
    server,
    account,
    deployer,
    StellarSdk.Operation.createCustomContract({
      address: new StellarSdk.Address(deployer.publicKey()),
      wasmHash,
      salt
    })
  );

  const contractId = StellarSdk.StrKey.encodeContract(
    deployResult.simulatedReturnVal.address().contractId()
  );
  console.log(`Contract deployed! Contract ID: ${contractId}`);

  // 3. Initialize Contract with deployer as ADMIN
  console.log('3/3 Calling KPayContract::init(admin)...');
  const contract = new StellarSdk.Contract(contractId);
  account = await server.getAccount(deployer.publicKey());
  const initResult = await prepareSignAndSend(
    StellarSdk,
    NETWORK_PASSPHRASE,
    server,
    account,
    deployer,
    contract.call('init', new StellarSdk.Address(deployer.publicKey()).toScVal())
  );
  console.log(`Contract initialized! Tx: ${initResult.txHash}`);

  // 4. Verify read via RPC simulation
  account = await server.getAccount(deployer.publicKey());
  const checkTx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE
  })
    .addOperation(contract.call('get_intent_count'))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(checkTx);
  const intentCount = StellarSdk.scValToNative(sim.result.retval);

  const deploymentInfo = {
    network: 'Stellar Testnet',
    rpcUrl: SOROBAN_RPC_URL,
    contractId,
    wasmHash: wasmHashHex,
    wasmBytes: wasmBuffer.length,
    adminAddress: deployer.publicKey(),
    uploadTxHash: uploadResult.txHash,
    deployTxHash: deployResult.txHash,
    initTxHash: initResult.txHash,
    verifiedIntentCount: Number(intentCount),
    explorerUrl: `https://stellar.expert/explorer/testnet/contract/${contractId}`,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(options.deploymentPath, JSON.stringify(deploymentInfo, null, 2) + '\n');
  console.log('\n✅ KPay Soroban Contract LIVE on Stellar Testnet:');
  console.log(JSON.stringify(deploymentInfo, null, 2));
  return deploymentInfo;
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  main().catch((err) => {
    console.error('Deployment failed:', err.message || err);
    process.exit(1);
  });
}
