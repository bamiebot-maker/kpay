# KPay Intent Flow & Architecture Guide

This document outlines the lifecycle of a declarative payment intent within the KPay protocol on the Stellar network.

---

## 1. Intent Declaration Stage

1. **User Action:** A user connects via Freighter wallet or launches an ephemeral sandbox keypair.
2. **Intent Configuration:** The user specifies:
   - Recipient Public Key (`G...` 56-character Stellar address).
   - Asset type: Native `XLM` or anchored assets (`USDC`, `EURC`).
   - Transfer quantity.
   - Execution condition (e.g. Maximum acceptable base fee in stroops, target execution timestamp, or manual release).
3. **Storage & Dispatch:** The intent is registered off-chain in Firestore and on-chain via the Soroban `KPayIntentContract`.

---

## 2. Swarm Monitoring & Consensus Stage

The backend orchestrates a 25-bot micro-worker swarm divided into five operational clusters:

- **Fee Monitor Bots:** Poll the Horizon `/fee_stats` endpoint to track base fee fluctuations.
- **Congestion Bots:** Monitor recent ledger transaction volumes to anticipate fee spikes.
- **Liquidity Bots:** Evaluate Stellar Decentralized Exchange (SDEX) orderbook depth for path payments.
- **Compute Evaluators:** Measure Soroban CPU and RAM footprints.
- **Temporal Schedulers:** Ensure time-locked conditions match ledger close times.

When network conditions align with the user's intent parameters and the confidence score exceeds 80%, the swarm emits an execution signal.

---

## 3. On-Chain Settlement Stage

1. **Execution Request:** The swarm or user triggers `execute_intent`.
2. **Soroban Contract Verification:** The smart contract validates:
   - Cryptographic authorization via `Address::require_auth()`.
   - Matching condition criteria (fee bounds and time predicates).
3. **Consensus Settlement:** The Stellar Consensus Protocol finalizes the transaction in approximately 5 seconds.
4. **Receipt & Proof:** The transaction hash is linked directly to Stellar.Expert for auditable on-chain proof.
