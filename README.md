# 🌌 KPay: Autonomous Intent-Based Payment Network for Stellar & Soroban

> **Declare your intent. Let the 25-bot Swarm execute on Stellar with 5-second finality and sub-penny fees.**

[![KPay CI Pipeline](https://github.com/bamiebot-maker/kpay/actions/workflows/ci.yml/badge.svg)](https://github.com/bamiebot-maker/kpay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Ecosystem: Stellar](https://img.shields.io/badge/Ecosystem-Stellar%20%26%20Soroban-blue.svg)](https://stellar.org)
[![Network: Testnet](https://img.shields.io/badge/Network-Stellar%20Testnet-green.svg)](https://stellar.expert/explorer/testnet)
[![Node: >=18](https://img.shields.io/badge/Node-%3E%3D18-brightgreen.svg)](https://nodejs.org)

---

## 💡 Overview

**KPay** is an intent-based payment automation protocol designed natively for the **Stellar Network** and **Soroban smart contract platform**. 

Traditional blockchain payments require active user oversight: monitoring gas spikes, watching confirmation delays, and manually clicking execute. **KPay** eliminates this friction. Users declare a declarative intent (e.g., *"Pay Bob 100 XLM when Stellar base fee is <= 100 stroops"* or *"Release 250 USDC to merchant on Dec 1st"*), and a decentralized **25-bot Swarm Intelligence Engine** continuously monitors the Stellar ledger to execute the transaction at the mathematically optimal instant.

---

## 🚀 Why Stellar & Soroban?

| Metric / Feature | Traditional Legacy Chains | KPay on Stellar |
| :--- | :--- | :--- |
| **Settlement Speed** | 15s – 15+ minutes | **~5.0 seconds deterministic finality** |
| **Transaction Fees** | $0.50 – $25+ | **100 Stroops (~0.00001 XLM / $0.000001)** |
| **Smart Contract VM** | EVM (Solidity) | **Soroban (Rust / WebAssembly)** |
| **DEX / Liquidity** | Fragmented Uniswap pools | **Native Stellar SDEX & Path Payments** |
| **Wallet Integration** | MetaMask | **Freighter Wallet + 1-Click Sandbox** |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       KPay Client                           │
│  (React 18 + Vite + Tailwind + Mobile LiquidFlow UI)        │
└──────────────┬───────────────────────────────┬──────────────┘
               │                               │
               ▼                               ▼
┌──────────────────────────────┐ ┌─────────────────────────────┐
│     Stellar RPC / Horizon    │ │      KPay Backend &         │
│  - Freighter Wallet Connect  │ │  Swarm Intelligence Engine │
│  - Stellar SDK (Testnet)     │ │  - 25 Micro-Bots            │
│  - Friendbot Testnet Faucet  │ │  - Stroop Fee Monitor       │
│  - Stellar.Expert Explorer   │ │  - SDEX Liquidity Analyzer  │
└──────────────┬───────────────┘ └─────────────┬───────────────┘
               │                               │
               ▼                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Stellar Consensus Ledger                    │
│      Soroban Smart Contract: KPayIntentContract (WASM)       │
└─────────────────────────────────────────────────────────────┘
```

---

## 🐝 Swarm Intelligence Engine (25 Micro-Bots)

KPay deploys 25 specialized micro-bots that monitor Stellar network health before settling any intent:
- **`stellar_fee_stats` (6 bots)**: Analyzes current base fees in stroops vs historical ledger averages to avoid surge pricing.
- **`ledger_congestion` (5 bots)**: Monitors ledger operation counts and capacity usage (<30% ensures instant 5s block inclusion).
- **`sdex_liquidity_flow` (5 bots)**: Checks Stellar DEX orderbooks to minimize slippage on cross-asset path payments (e.g. USDC -> XLM).
- **`soroban_compute_meter` (5 bots)**: Verifies WASM instruction consumption and storage footprint on Soroban.
- **`temporal_patterns` (4 bots)**: Tracks off-peak global time windows for maximum settlement reliability.

---

## 🛠️ Quick Start

### Prerequisites
- **Node.js >= 18** and **npm**
- (Optional) [Freighter Wallet browser extension](https://www.freighter.app/) (or use the built-in **1-Click Testnet Sandbox** with 10,000 free XLM!)

### 1. Installation
```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Run Locally
Run both backend and frontend concurrently:

```bash
# From root directory:
npm run dev

# Or in two separate terminals:
# Terminal 1: Backend (Port 3001)
cd backend && npm run dev

# Terminal 2: Frontend (Port 5173)
cd frontend && npm run dev
```

### 3. Open Application
Navigate to `http://localhost:5173`:
- Click **"1-Click Testnet Demo (10k XLM)"** to instantly generate a Stellar testnet keypair funded by Friendbot.
- Or click **"Connect Freighter"** to use your Freighter extension.
- Create an intent and watch the 25-bot swarm monitor and execute it!

---

## 📜 Soroban Smart Contract & Architecture

- **4-Phase Beta Roadmap (200 Issues):** See [`docs/roadmap-4-phases.md`](docs/roadmap-4-phases.md) for the complete 4-phase Drips Wave build plan (50 issues per phase leading to Public Beta launch).
- **Technical Architecture & Ecosystem Positioning:** See [`docs/technical-architecture.md`](docs/technical-architecture.md) for the full SCF-aligned system diagram, On-Chain vs. Off-Chain state breakdown, security threat model, and ecosystem differentiation.
- **Intent Flow Guide:** See [`docs/flow-outline.md`](docs/flow-outline.md) for the step-by-step intent lifecycle.
- **Soroban Smart Contract (`contracts/soroban_kpay/`):**
  - **Live Testnet Contract ID:** [`CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC`](https://stellar.expert/explorer/testnet/contract/CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC) ([Deployment Manifest](contracts/soroban_kpay/deployed.testnet.json))
  - **`src/lib.rs`**: Soroban Protocol 21 Rust contract with SAC token escrow (`token::Client`), Protocol 21 state archival TTL extension (`extend_ttl`), `create_intent`, `execute_intent`, `cancel_intent`, and `#[cfg(test)]` unit tests using `Address::require_auth()`.
  - **`Cargo.toml`**: Soroban SDK `21.0.0` configuration.
  - **`README.md`**: Build and deployment instructions (or run `node scripts/deploy-soroban.mjs`).

---

## 📱 Mobile Responsiveness

KPay features a **LiquidFlow Mobile-First UI**:
- Responsive layouts adapting smoothly from mobile (360px) to desktop (4K).
- Fixed glassmorphism bottom navigation (`BottomNav`) with iOS safe-area inset support.
- Touch-friendly action buttons (minimum 44px hit targets).
- Zero horizontal overflow.

---

## 📚 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & Stellar Horizon connection status |
| `POST` | `/api/intents/create` | Register new payment intent |
| `GET` | `/api/intents/user/:address` | Fetch user intents by Stellar Public Key |
| `POST` | `/api/intents/execute/:id` | Trigger execution on Stellar ledger |
| `POST` | `/api/intents/cancel/:id` | Cancel a pending intent |
| `GET` | `/api/intents/analytics/overview` | Fetch analytics & live Stellar fee statistics |
| `GET` | `/api/swarm/status` | Micro-bot roster & status breakdown |

---

## 🧪 Local Testing & Verification

Run the full local verification suite before opening a Pull Request:

```bash
# 1. Install backend & frontend dependencies
npm run install:all

# 2. Run Stellar QA & migration audit
node test/stellar-qa-audit.cjs

# 3. Run backend & 25-bot Swarm unit tests
npm test
# or directly:
node backend/test-stellar.js

# 4. Build the frontend bundle
npm run build --prefix frontend

# 5. Run Soroban smart contract unit tests & WASM build (requires Rust + wasm32-unknown-unknown)
cargo test --manifest-path contracts/soroban_kpay/Cargo.toml
cargo build --manifest-path contracts/soroban_kpay/Cargo.toml --target wasm32-unknown-unknown --release
```

---

## 📄 License
MIT License. Built for the Stellar Ecosystem Hackathon.
