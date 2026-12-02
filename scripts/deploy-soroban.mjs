/**
 * KPay Soroban Contract Testnet Deployer
 * Deploys compiled kpay_intent.wasm directly to Stellar Testnet via Soroban RPC
 * (with raw JSON-RPC polling compatible with Protocol 24/25 TransactionMetaV4).
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import * as StellarSdk from '../frontend/node_modules/@stellar/stellar-sdk/lib/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const SOROBAN_RPC_URL = 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;
const WASM_PATH = path.join(
  rootDir,
  'contracts',
  'soroban_kpay',
  'target',
  'wasm32-unknown-unknown',
  'release',
  'kpay_intent.wasm'
);
const DEPLOYMENT_OUT_PATH = path.join(rootDir, 'contracts', 'soroban_kpay', 'deployed.testnet.json');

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

async function prepareSignAndSend(server, sourceAccount, signerKeypair, operation) {
  const tx = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE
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

async function main() {
  if (!fs.existsSync(WASM_PATH)) {
    throw new Error(`Compiled WASM not found at ${WASM_PATH}. Run cargo build --target wasm32-unknown-unknown --release first.`);
  }

  const wasmBuffer = fs.readFileSync(WASM_PATH);
  const wasmHash = crypto.createHash('sha256').update(wasmBuffer).digest();
  const wasmHashHex = wasmHash.toString('hex');

  console.log(`Found WASM (${wasmBuffer.length} bytes), SHA-256: ${wasmHashHex}`);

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

  fs.writeFileSync(DEPLOYMENT_OUT_PATH, JSON.stringify(deploymentInfo, null, 2) + '\n');
  console.log('\n✅ KPay Soroban Contract LIVE on Stellar Testnet:');
  console.log(JSON.stringify(deploymentInfo, null, 2));
}

main().catch((err) => {
  console.error('Deployment failed:', err);
  process.exit(1);
});
