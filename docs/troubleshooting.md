# Contributor Troubleshooting Guide

Common setup and runtime pitfalls when developing locally on **KPay** with Stellar Testnet, Freighter, and Soroban.

## 1. Switching Freighter to Stellar Testnet & Funding via Friendbot

### Freighter Network Toggle
1. Open the **Freighter** browser extension.
2. Click the network selector pill at the top (defaults to **Mainnet**).
3. Select **Testnet** (`Test SDF Network ; September 2015`).
4. Refresh the KPay frontend (`http://localhost:5173`) so `stellarService` re-detects the Testnet network passphrase.

### Friendbot Rate Limits (`429 Too Many Requests`)
- Stellar's Testnet Friendbot (`https://stellar.org`) enforces IP-based rate limits when funding multiple test accounts rapidly.
- **Workaround 1:** Use KPay's built-in **1-Click Instant Testnet Keypair Sandbox** in the UI to reuse an already funded ephemeral keypair.
- **Workaround 2:** Wait 60 seconds between requests or fund a single master Testnet account via `curl "https://stellar.org<YOUR_G_ADDRESS>"` and distribute XLM locally via Horizon payments.

## 2. Windows `ed25519-dalek` Cargo Lock & Rust Build Issues

When building the Soroban smart contract on Windows (MSVC toolchain), Cargo may fail with `failed to select a version for ed25519-dalek` or lockfile/linker errors.

### Resolution
1. Ensure the WebAssembly target is installed:
   ```bash
   rustup target add wasm32-unknown-unknown
   ```
2. Update or regenerate the contract lockfile inside `contracts/soroban_kpay`:
   ```bash
   cd contracts/soroban_kpay
   cargo update -p ed25519-dalek
   cargo build --target wasm32-unknown-unknown --release
   ```
3. If building on a machine with limited RAM, cap parallel jobs:
   ```bash
   CARGO_BUILD_JOBS=4 cargo build --target wasm32-unknown-unknown --release
   ```

## 3. Compiling & Deploying the Soroban Contract (`deploy-soroban.mjs`)

The deployment script expects the compiled `.wasm` artifact to exist before execution; otherwise it throws `Compiled WASM not found`.

### Step-by-Step Deployment
1. Compile the release WASM binary:
   ```bash
   cd contracts/soroban_kpay
   cargo build --target wasm32-unknown-unknown --release
   cd ../..
   ```
2. Run the automated deployment script (automatically generates/funds a deployer account via Friendbot, uploads the WASM, and instantiates the contract on Soroban Testnet):
   ```bash
   node scripts/deploy-soroban.mjs
   ```
3. Copy the printed `SOROBAN_CONTRACT_ID` into your environment configuration (`backend/.env` and `frontend/.env`).
