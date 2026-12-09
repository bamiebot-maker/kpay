# Contributor Troubleshooting Guide (Freighter, Friendbot & Soroban)

This guide covers common local development issues when running KPay on Stellar Testnet and building Soroban smart contracts.

## 1. Freighter Wallet Not Showing Testnet Balance or Failing to Sign

1. Open the **Freighter** browser extension and click the **Settings** (gear) icon.
2. Select **Network** and switch from `Mainnet` to **`Testnet`**.
3. Ensure **Experimental Mode** is enabled if interacting with custom Soroban RPC endpoints.
4. Refresh the KPay frontend (`http://localhost:5173`) and reconnect your wallet.
5. **No browser extension?** Use KPay's built-in **1-Click Sandbox** mode to generate a funded ephemeral Testnet keypair without installing Freighter.

## 2. Friendbot Funding Failures & Rate Limits

KPay uses Stellar's Testnet Friendbot (`https://friendbot.stellar.org`) to fund new Testnet accounts with 10,000 test XLM.

- **HTTP 429 (Too Many Requests):** Friendbot enforces per-IP rate limits. Wait 60 seconds and retry, or fund manually via curl:
  ```bash
  curl "https://friendbot.stellar.org/?addr=YOUR_STELLAR_PUBLIC_KEY"
  ```
- **HTTP 400 (`createAccountAlreadyExist`):** The account is already funded on Testnet—no action needed.
- **Testnet Reset:** Stellar Testnet resets periodically (quarterly). If an old local keypair suddenly reports `404 Not Found` on Horizon, re-fund it via Friendbot.

## 3. Soroban Rust Build & `wasm32-unknown-unknown` Target Setup

To compile and test `contracts/soroban_kpay`:

```bash
# Install the WebAssembly target
rustup target add wasm32-unknown-unknown

# Run contract unit tests
cargo test --manifest-path contracts/soroban_kpay/Cargo.toml

# Build optimized release WASM
cargo build --manifest-path contracts/soroban_kpay/Cargo.toml --target wasm32-unknown-unknown --release
```

### Windows `ed25519-dalek` / `Cargo.lock` & Linker Pitfalls

- **`ed25519-dalek` or `curve25519-dalek` build errors on Windows:** Ensure you are using a recent stable Rust toolchain (`rustup update stable`) and have **Visual Studio Build Tools** (Desktop development with C++ / MSVC linker) installed.
- **Locked dependency mismatch:** If `Cargo.lock` fails to resolve across toolchains, run:
  ```bash
  cargo update --manifest-path contracts/soroban_kpay/Cargo.toml
  ```
- **Long path errors on Windows:** Enable Git and OS long paths (`git config --system core.longpaths true`) or clone the repository closer to `C:\kpay`.

## 4. Deploying the Soroban Contract with `scripts/deploy-soroban.mjs`

Use the included deployment helper to upload and instantiate `soroban_kpay` on Stellar Testnet:

```bash
# 1. Build the release WASM artifact first
cargo build --manifest-path contracts/soroban_kpay/Cargo.toml --target wasm32-unknown-unknown --release

# 2. Deploy to Stellar Testnet (auto-funds a fresh deployer keypair via Friendbot if DEPLOYER_SECRET is omitted)
node scripts/deploy-soroban.mjs

# Optional: supply an existing funded Testnet secret key
DEPLOYER_SECRET=S... node scripts/deploy-soroban.mjs
```

On success, the script writes the deployed Contract ID and metadata to `contracts/soroban_kpay/deployed.testnet.json`.
