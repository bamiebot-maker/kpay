# 🌌 KPay Soroban Smart Contract

The core decentralized intent settlement engine for **KPay** on the Stellar Network, implemented with Soroban SDK.

## Features
- **Deterministic Settlement**: Non-custodial intent lifecycle (Pending -> Executed / Cancelled).
- **Condition Triggers**:
  - `Time`: Execution deferred until Stellar ledger timestamp >= trigger.
  - `StroopFee`: Settled only when Stellar base fee matches or is below threshold.
  - `Manual`: Controlled execution by user or verified agent executor.
- **Native Auth Integration**: Stellar `Address::require_auth()` guarantees sender signature validity.

## Build & Deployment on Stellar Testnet

### Prerequisites
- Rust & `wasm32-unknown-unknown` target:
  ```bash
  rustup target add wasm32-unknown-unknown
  ```
- Soroban CLI:
  ```bash
  cargo install --locked soroban-cli
  ```

### Build Wasm
```bash
soroban contract build
```

### Deploy to Stellar Testnet
```bash
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/kpay_soroban.wasm \
  --source-account <YOUR_STELLAR_SECRET_KEY> \
  --network testnet
```
