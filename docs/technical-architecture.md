# KPay Technical Architecture & Ecosystem Positioning

> Structured in alignment with the [Stellar Community Fund Technical Architecture Guidelines](https://github.com/lumenloop/awesome-stellar-community-fund/blob/main/docs/technical-architecture.md) and benchmarked against projects tracked in the [Stellar Ecosystem Database](https://github.com/lumenloop/stellar-ecosystem-db).

---

## 1. System Overview

KPay is a non-custodial, intent-driven payment automation protocol built natively for the **Stellar Network** and **Soroban Smart Contract Platform**. Users express payment conditions declaratively—such as fee ceilings in stroops, time-locked releases, self-reclaim Claimable Balance escrows, or cross-asset SDEX path swaps—while a 25-bot telemetry swarm monitors live Stellar Horizon state and triggers execution at optimal ledger windows.

```mermaid
flowchart LR
    User["User (Freighter Wallet or 1-Click Testnet Sandbox)"] -->|"Sign Intent / Tx XDR"| Client["KPay Web & Mobile Client (React + Stellar SDK v13)"]
    Client -->|"Submit Signed Tx (Payment / SDEX Path / Claimable Balance)"| Horizon["Stellar Horizon & Soroban RPC (Testnet)"]
    Client <-->|"Real-time Intent State Sync"| Firestore["Cloud Firestore (Off-Chain Index)"]
    Client <-->|"Analyze Conditions & Intent Queue"| Swarm["KPay Backend & 25-Bot Swarm Engine (Node.js)"]
    Swarm -->|"Poll /fee_stats, /ledgers, /paths"| Horizon
    Horizon <-->|"Escrow & State Enforcement"| Soroban["Soroban KPayContract (Rust/WASM)"]
```

---

## 2. Why Stellar Is Core (Not Interchangeable)

KPay relies directly on Stellar-native primitives that cannot be replicated identically on EVM or Web2 payment rails without custom workarounds:

1. **Deterministic 5-Second Finality & Sub-Penny Base Fees (100 Stroops):**
   Micro-bot fee gating targets Stellar's base fee auction (`last_ledger_base_fee` in stroops) rather than probabilistic EVM gas auctions.
2. **Native Claimable Balances (`Operation.createClaimableBalance`):**
   KPay automatically uses Stellar-native Claimable Balances with `Claimant` predicates (`predicateUnconditional` for recipient + `predicateNot(predicateBeforeRelativeTime)` for sender self-reclaim after `N` days). Even if a recipient account is not yet created or has zero XLM, escrowed funds settle safely on-chain with built-in expiry protection.
3. **Built-In Decentralized Orderbook (`Operation.pathPaymentStrictReceive`):**
   Cross-asset intents query Horizon `/paths/strict-receive` directly against Stellar's native SDEX orderbooks rather than relying on fragmented third-party AMM routers.
4. **Soroban Protocol 21 SAC Escrow (`contracts/soroban_kpay/src/lib.rs`):**
   Uses `soroban_sdk::token::Client` (Stellar Asset Contract interface) to escrow funds inside the contract upon `create_intent`, enforce time-lock/authorization rules in Rust/WASM, manage Protocol 21 state archival TTL (`extend_ttl`), and release or refund balances deterministically.

---

## 3. On-Chain vs. Off-Chain Data Split

| Data / Responsibility | Storage Layer | Rationale |
| :--- | :--- | :--- |
| **Escrowed Token Balances** | On-Chain (Stellar Ledger / Soroban SAC & Claimable Balances) | Trustless custody; contract or Stellar Consensus enforces release and sender refund. |
| **Intent Authorization & Signatures** | On-Chain (`Address::require_auth()` / Ed25519 XDR signatures) | Non-custodial signing via Freighter or local Testnet Sandbox keypair. |
| **Settlement Proof & Audit Trail** | On-Chain (Stellar Horizon Transaction Hash & Ledger Sequence) | Publicly verifiable on Stellar.Expert (`https://stellar.expert/explorer/testnet/tx/<hash>`). |
| **25-Bot Telemetry & Confidence Scores** | Off-Chain (Node.js `SwarmEngine` + Horizon Polling) | Heavy multi-metric heuristic evaluation without wasting on-chain compute or ledger storage fees. |
| **UI Intent Queue & Cross-Device Sync** | Off-Chain (Cloud Firestore + Local JSON fallback) | Instant sub-second dashboard updates and mobile/desktop UI reactivity. |

---

## 4. End-to-End Execution Data Flow

1. **Wallet Authentication:** User connects **Freighter Wallet** (`@stellar/freighter-api` v6 via `requestAccess`) or creates a real **1-Click Testnet Sandbox** keypair funded automatically via Stellar Friendbot.
2. **Intent Declaration:** User defines receiver (`G...`), asset (`XLM` / `USDC` / `EURC`), condition (`Time-Lock`, `Stellar Base Fee <= N Stroops`, or `Manual`), optional SDEX cross-asset routing, and optional Claimable Balance self-reclaim window.
3. **Swarm Evaluation:** `SwarmEngine` polls live Stellar Horizon endpoints (`/fee_stats`, `/ledgers?order=desc&limit=1`, `/paths/strict-receive`) across 25 specialized micro-bots (`stellar_fee_stats`, `ledger_congestion`, `sdex_liquidity_flow`, `stellar_mempool_density`, `soroban_compute_meter`, `temporal_patterns`) and returns a weighted confidence score.
4. **On-Chain Settlement:** When triggered:
   - `frontend/src/services/stellarService.js` builds a live `TransactionBuilder` transaction with the appropriate Stellar operation (`payment`, `pathPaymentStrictReceive`, or `createClaimableBalance`).
   - Transaction XDR is signed non-custodially by Freighter or the Sandbox keypair and submitted directly to `https://horizon-testnet.stellar.org`.
   - The confirmed Stellar transaction hash and ledger sequence are persisted to the backend and Cloud Firestore and linked directly to Stellar.Expert.

---

## 5. Security & Threat Model

- **Non-Custodial Production Signing:** Mainnet/Freighter users never expose private keys to KPay servers; all transaction XDR signing happens inside the Freighter browser extension.
- **Testnet Sandbox Separation:** The 1-Click Sandbox stores an ephemeral Testnet-only keypair in browser `localStorage` exclusively for frictionless Friendbot testing (clearly labeled Testnet Sandbox, never valid for Mainnet funds).
- **Soroban Access Control:**
  - `create_intent` calls `sender.require_auth()` before transferring tokens via `token::Client`.
  - `execute_intent` enforces `executor.require_auth()`, validates ledger timestamp bounds for `ConditionType::Time`, restricts `ConditionType::StellarFee` attestation to `sender` or `ADMIN`, and restricts `ConditionType::Manual` strictly to `sender`.
  - `cancel_intent` enforces `sender.require_auth()` and `intent.sender == sender` before refunding escrowed tokens.
- **Deployed Soroban Contract (Stellar Testnet):**
  - **Contract ID:** [`CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC`](https://stellar.expert/explorer/testnet/contract/CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC)
  - **WASM SHA-256:** `d01fc9828a8ecae1c6638edf133af8267a5f8b73b6cb8bea40e5882f2774441f` (5,847 bytes)
  - **Deploy Metadata:** [`contracts/soroban_kpay/deployed.testnet.json`](../contracts/soroban_kpay/deployed.testnet.json)
- **Known Limitations / Roadmap:**
  - **UI-to-Soroban Routing:** While `KPayContract` is deployed and initialized on Testnet (see Contract ID above), the client currently submits direct Horizon operations (`payment`, `createClaimableBalance`, `pathPaymentStrictReceive`) for zero-friction XLM settlements and will add a toggle for `invokeContractFunction` SAC token escrow invocations against `CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC`.
  - **Automation Keeper:** Autonomous scheduling currently executes when the Swarm Engine + client session are active; a dedicated hosted keeper worker is planned for unattended background execution.

---

## 6. Ecosystem Positioning (`stellar-ecosystem-db` Comparison)

Compared with related Payments, Escrow, and Automation projects indexed in [`lumenloop/stellar-ecosystem-db`](https://github.com/lumenloop/stellar-ecosystem-db):

| Project | Primary Focus in Stellar Ecosystem | How KPay Differs / Complements |
| :--- | :--- | :--- |
| **Refractor** | Pending transaction XDR storage & multisig signature aggregation | KPay focuses on single-user **declarative payment intents** (fee-gated & time-locked triggers, auto-claimable balances, SDEX routing) rather than M-of-N multisig coordination. |
| **Blink** | Yield-bearing USDC escrow (via Blend/DeFindex) with fiat/claim-link off-ramps | KPay targets **programmable network-condition automation** (stroop fee gating, swarm ledger telemetry, native Claimable Balance reclaim predicates) across XLM & SDEX assets. |
| **Axal** | Cross-ecosystem AI autopilot indices & agent onboarding | KPay is **Stellar-first** across both desktop (Cryptfy-style analytics) and mobile (Paxful-style keypad) with native Horizon `/paths` and Soroban SAC escrow. |
| **Eascrow / Pakana** | Milestone & B2B/freelance contract escrows with Web2 billing | KPay emphasizes **real-time micro-bot swarm execution telemetry** and zero-friction 1-Click Friendbot onboarding for conditional transfers. |

---

## 7. Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend (Desktop + Mobile UI)** | React 18, Vite 4, Tailwind CSS, `@stellar/stellar-sdk` v13, `@stellar/freighter-api` v6 |
| **Smart Contracts** | Rust, `soroban-sdk` v21.0.0 (`wasm32-unknown-unknown`) |
| **Backend & Swarm Engine** | Node.js, Express, Horizon REST telemetry |
| **Database & Hosting** | Cloud Firestore (real-time sync), Firebase Hosting (`kpay-stellar.web.app`), Local JSON store |
