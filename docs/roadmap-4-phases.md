# KPay 4-Phase Engineering & Beta Launch Roadmap (200 Issues)

> **North Star Goal:** After completing **4 sprint phases of 50 scoped open-source issues each (200 total issues)**, KPay launches into **Public Beta** as Stellar's non-custodial, swarm-automated intent payment protocol — supporting Freighter, Albedo, xBull, and Passkey smart wallets, 24/7 autonomous Soroban execution, yield-bearing escrows, SDEX cross-asset routing, and verifiable on-chain proofs.

---

## High-Level Phase Overview

| Phase | Milestone Focus | Issue Quota | Exit Gate |
| :--- | :--- | :---: | :--- |
| **Phase 1** | Core Foundation, Multi-Wallet & UI-to-Soroban Wiring | **50 issues** (`#1–#50`) | 100% real Testnet Soroban contract + wallet flows, full E2E coverage |
| **Phase 2** | Autonomous Keeper Network, Streams & Webhooks | **50 issues** (`#51–#100`) | 24/7 unattended intent execution, recurring streams, live alerts |
| **Phase 3** | Stellar DeFi Yield, Passkeys, Anchors & Merchant SDK | **50 issues** (`#101–#150`) | Yield escrow (Blend/DeFindex), WebAuthn Passkeys, SEP-24/38, `@kpay/sdk` |
| **Phase 4** | Security Audit Prep, Scale, Mainnet Pilot & Beta Launch | **50 issues** (`#151–#200`) | Security hardening, Lighthouse 95+, Public Beta Launch & `stellar-ecosystem-db` listing |
| **TOTAL** | **Public Beta Release** | **200 issues** | **Production-ready Beta across Stellar Testnet & Mainnet Pilot** |

---

## Phase 1: Core Foundation, Multi-Wallet & UI-to-Soroban Wiring (Issues #1–#50)

**What We Are Building:**
Harden the core KPay foundation so every user action runs deterministically on real Stellar Testnet & Soroban (`CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC`), expand wallet authentication, wire UI transactions directly to `invokeContractFunction`, and establish automated E2E + CI quality gates.

### Workstream Breakdown (50 Issues)
- **A. Multi-Wallet Connectors & Cryptographic Auth (10 issues)**
  1. Freighter network auto-detection (`TESTNET` vs `PUBLIC` mismatch guard)
  2. Albedo transaction error & popup-blocker handling
  3. xBull mobile & browser signature verification hardening
  4. LOBSTR / WalletConnect v2 adapter (`@walletconnect/stellar`)
  5. Rabet browser extension connector
  6. SEP-10 challenge-response session authentication
  7. Wallet switching without full page reload
  8. Multi-account trustline status scanner (`XLM`, `USDC`, `EURC`)
  9. Automatic Testnet asset trustline (`changeTrust`) modal helper
  10. Disconnect cleanup & multi-tab wallet session sync
- **B. UI-to-Soroban Contract Invocation (10 issues)**
  11. Wire `createIntent` UI option to `Operation.invokeContractFunction` (`create_intent` SAC escrow)
  12. Wire `executeIntent` UI option to Soroban `execute_intent` release
  13. Wire `cancelIntent` UI option to Soroban `cancel_intent` refund
  14. Pre-submission Soroban simulation (`simulateTransaction`) gas & footprint estimator
  15. Protocol 24/25 `TransactionMetaV4` safe XDR decoder for frontend receipts
  16. Contract state reader (`get_intent` & `get_intent_count`) live view
  17. SAC wrapper helper (`StellarAssetContract`) for native XLM & USDC tokens
  18. Soroban error code parser mapping contract panics to readable UI messages
  19. Admin / executor key configuration screen for contract management
  20. Contract deployment verification script for CI/CD (`scripts/deploy-soroban.mjs` tests)
- **C. Swarm Telemetry & Horizon Reliability (10 issues)**
  21. Historical 10-ledger Horizon fee percentile analyzer (`p10`, `p50`, `p90`)
  22. Horizon endpoint failover (`horizon-testnet.stellar.org` + dedicated RPC mirror)
  23. Live SDEX orderbook spread & slippage calculator (`paths/strict-receive`)
  24. Deterministic bot voting log breakdown exposed in `/api/swarm/status`
  25. Dynamic confidence threshold slider in `CreateIntent`
  26. Real-time Horizon SSE ledger stream (`ledgers?cursor=now`) replacing 15s polling
  27. CoinGecko market feed rate-limit cache & Horizon SDEX implied-price fallback
  28. Intent lifecycle validation middleware on Express routes
  29. Clean PostgreSQL/Firestore backend adapter toggle alongside JSON dev store
  30. OpenAPI / Swagger interactive docs (`/api/docs`)
- **D. Dual Desktop/Mobile UI Polish & Accessibility (12 issues)**
  31. Inline toast notification system replacing browser `alert()` / `confirm()` dialogs
  32. Mobile Paxful-style asset detail drawer (`XLM`, `USDC`, `EURC` sparklines & txs)
  33. Cryptfy-style portfolio historical chart backed by actual intent/ledger timestamps
  34. Loading skeletons on Dashboard, Active Intents, History, and Analytics
  35. Form validation highlights & live address checksum verification (`StrKey`)
  36. Active Intent filter tabs (Fee-Gated, Time-Locked, SDEX Swap, Claimable Escrow)
  37. Dynamic cryptographic Receipt Modal with QR code & Stellar.Expert deep link
  38. Global React Error Boundary & offline network banner
  39. Keyboard navigation & ARIA accessibility pass on `BottomNav`, `Sidebar`, `WalletModal`
  40. Search & CSV export on Execution History page
  41. Responsive table improvements on narrow viewports (360px)
  42. Copy-to-clipboard feedback animations across addresses and contract IDs
- **E. Testing & QA Automation (8 issues)**
  43. Playwright E2E suite for Landing -> WalletModal -> Dashboard flow
  44. Playwright E2E suite for Mobile numeric keypad conversion flow
  45. Vitest unit tests for `stellarService.js` transaction builders
  46. Vitest unit tests for `AppContext.jsx` reducer & Firestore state sync
  47. Express supertest integration tests for `/api/intents/*` and `/api/swarm/*`
  48. Soroban unit test coverage for `StellarFee` and `Manual` auth rejection paths
  49. GitHub Actions workflow status badges & PR template
  50. Phase 1 integration & regression sign-off suite

**Phase 1 Exit Criteria:** Zero browser `alert()` popups, 100% real Soroban contract invocation optional toggle working on Testnet, SEP-10 wallet auth verified, and green Playwright + Vitest + Cargo CI checks.

---

## Phase 2: Autonomous Keeper Network, Recurring Streams & Webhooks (Issues #51–#100)

**What We Are Building:**
Make KPay genuinely **autonomous 24/7**. Even when the user closes their browser, a decentralized/hosted Keeper Worker + Soroban Contract V2 settles time-locked, fee-gated, and recurring intents automatically, streams Soroban events into Firestore, and fires signed webhooks & alerts.

### Workstream Breakdown (50 Issues)
- **A. 24/7 Autonomous Keeper Daemon & Relayer (14 issues)**
  51. Background Keeper Worker service (`backend/workers/keeperWorker.js`)
  52. Horizon ledger-close listener triggering condition checks every 5s
  53. Safe pre-flight simulation before submitting keeper transactions
  54. Automatic Soroban fee-bump (`FeeBumpTransaction`) when network fees shift
  55. Concurrency lock / distributed lease preventing double-execution across workers
  56. Dead-letter retry queue with exponential backoff on Horizon 5xx/timeouts
  57. Relayer gas budget monitor & automated Friendbot/treasury alerts
  58. Execution authorization model: pre-approved Soroban executor whitelist
  59. Support for `TimeBounds` & `minSeqLedgerGap` pre-signed XDR schedules
  60. Fee-ceiling trigger monitor (execute immediately when base fee drops <= target)
  61. Recurring interval scheduler (`daily`, `weekly`, `monthly` payroll/subscriptions)
  62. Pause / Resume controls for active recurring intents
  63. Automated sender reclaim reminder for expiring Claimable Balances
  64. Keeper health metrics endpoint & uptime heartbeat logs
- **B. Soroban Contract V2 Upgrades (12 issues)**
  65. Extend `KPayContract` with `RecurringIntent` struct & interval counter
  66. Batch multi-recipient payroll intent function (`create_batch_intent`)
  67. Optional relayer tip / keeper bounty (`bounty_bps`) paid upon valid execution
  68. On-chain slippage bounds parameter (`min_dest_amount`) for swap intents
  69. Soroban Protocol 21+ `extend_ttl` background keeper maintainer
  70. Contract upgradeability (`update_wasm`) gated strictly by multi-sig admin
  71. Emergency circuit breaker (`pause` / `unpause`) in `KPayContract`
  72. Partial-fill support for scheduled DCA intents
  73. Structured Soroban contract events (`Topics: create, exec, cancel, reclaim`)
  74. Cross-contract token allowance check before `create_intent`
  75. Gas-optimized storage key packing for lower ledger rent fees
  76. Re-deploy & publish `KPayContract v2` manifest to Stellar Testnet
- **C. Event Indexing & Notification Engine (10 issues)**
  77. Soroban RPC `getEvents` live indexer syncing contract state to Firestore
  78. Outbound signed HTTP Webhook dispatcher (`X-KPay-Signature` HMAC-SHA256)
  79. Webhook retry engine (3 attempts with exponential backoff)
  80. Discord webhook notification integration for settled/failed intents
  81. Telegram Bot instant alert integration (`/subscribe <G...>`)
  82. Email receipt delivery option (Resend / SendGrid adapter)
  83. In-app Notification Center bell drawer backed by real Firestore events
  84. Claimable Balance status tracker (check Horizon `/claimable_balances/:id`)
  85. One-click Claim & Reclaim Claimable Balance UI actions
  86. Webhook delivery logs table in user settings
- **D. Automation Console Frontend (8 issues)**
  87. Recurring Payroll & DCA Intent Wizard screen
  88. Batch CSV recipient upload for multi-payout intents
  89. Live Swarm Keeper Timeline view (Pending -> Simulating -> Submitted -> Confirmed)
  90. Edit / Top-up / Extend Deadline modal for pending intents
  91. Slippage tolerance selector (`0.1%`, `0.5%`, `1.0%`, custom) on SDEX swaps
  92. Live SDEX orderbook depth chart on Swap & Convert views
  93. Notification & Webhook configuration tab in Profile
  94. Mobile "Trades / Automation Queue" slide-up detail sheet
- **E. Contract Fuzzing & Keeper Resilience Tests (6 issues)**
  95. `proptest` fuzzing suite in `contracts/soroban_kpay` for overflow & auth boundaries
  96. Keeper simulated Horizon outage & recovery integration tests
  97. Duplicate execution / race condition stress test
  98. Signed HMAC webhook verification unit & integration tests
  99. Recurring stream multi-period ledger timestamp tests in `soroban-sdk`
  100. Phase 2 Chaos & Resilience Sign-off suite

**Phase 2 Exit Criteria:** A user can schedule a recurring or fee-gated Soroban intent, close their browser completely, and verify automatic on-chain settlement + webhook delivery within 10 seconds of the condition matching.

---

## Phase 3: Stellar Ecosystem Composability — Yield, Passkeys, Anchors & SDK (Issues #101–#150)

**What We Are Building:**
Differentiate KPay from every project in [`stellar-ecosystem-db`](https://github.com/lumenloop/stellar-ecosystem-db) by integrating Stellar's signature ecosystem pillars: **Passkey smart wallets**, **yield-bearing escrows while waiting**, **fiat on/off-ramp anchors**, and a **developer merchant SDK**.

### Workstream Breakdown (50 Issues)
- **A. Passkey Smart Wallets & Gasless UX (10 issues)**
  101. Soroban `secp256r1` WebAuthn Passkey verifier contract integration
  102. Biometric FaceID / TouchID / Windows Hello wallet creation flow
  103. Passkey transaction signing in browser (`navigator.credentials.get`)
  104. Fee-sponsorship relayer (`beginSponsoringFutureReserves` / fee-bump XDR) for new users
  105. Multi-device Passkey backup & guardian recovery flow
  106. Passkey account binding in `WalletModal`
  107. Spend-limit session policies for automated Passkey intents
  108. Zero-XLM onboarding flow (sponsored account creation on Testnet)
  109. Passkey key rotation on Soroban smart account
  110. Mobile Safari / Chrome Android Passkey compatibility test suite
- **B. Yield-Bearing Intent Escrows (10 issues)**
  111. Soroban yield-adapter trait connecting `KPayContract` to **Blend / DeFindex** pools
  112. "Earn Yield While Waiting" toggle on time-locked USDC escrows
  113. Live APY preview fetched from Testnet pool contracts
  114. Principal + accrued yield settlement calculation on `execute_intent`
  115. Configurable yield split (e.g., 100% to sender, 100% to receiver, or 50/50)
  116. Safe emergency instant-withdraw fallback if yield pool is paused
  117. Yield accrual live counter card in Active Intents
  118. Soroban unit tests mocking Blend/DeFindex deposit & withdraw calls
  119. Historical yield earned analytics metric
  120. DeFi risk disclosure modal & audit boundary docs
- **C. Stellar Anchor & Fiat Rails (10 issues)**
  121. SEP-0001 `stellar.toml` anchor discovery service
  122. SEP-0010 JWT authentication helper for anchor sessions
  123. SEP-0038 RFQ quote engine for fiat-to-USDC/XLM conversions
  124. SEP-0024 interactive deposit/withdraw anchor flow iframe/popup
  125. Local fiat equivalent switcher (`USD`, `EUR`, `NGN`, `BRL`, `KES`, `GBP`)
  126. Remittance quick-template presets (Freelancer Invoice, Monthly Rent, Family Payout)
  127. Recipient non-wallet email/claim-link notification for Claimable Balances
  128. Anchor transaction status webhook poller
  129. Multi-currency portfolio valuation card
  130. Anchor integration mock-server tests in CI
- **D. Developer Merchant SDK & Checkout Links (12 issues)**
  131. Publish `@kpay/sdk` TypeScript package (`packages/sdk/`)
  132. Declarative `kpay.createPaymentLink()` & `kpay.verifySettlement()` helpers
  133. Shareable Hosted Payment Request URL (`/pay/:intentId`)
  134. QR code generator (`SEP-0007` Stellar URI + KPay Intent URI)
  135. Embeddable `<KPayCheckoutButton />` React component
  136. Merchant API Key generation & scoped dashboard
  137. Live Sandbox Webhook Tester UI
  138. Merchant Invoice PDF receipt export
  139. Rate-limited REST v2 API with typed validation (`zod`)
  140. SDK Quickstart guide & TypeDoc reference
  141. Sample Next.js / Express merchant integration example repo folder
  142. SDK automated unit & build workflow in GitHub Actions
- **E. Portfolio & Cost-Savings Analytics (8 issues)**
  143. Real Horizon account transaction history ingestion in History tab
  144. Stroops & Surge Fee Saved calculator (actual paid vs peak ledger P90)
  145. Asset allocation & volume breakdown charts (Recharts / SVG)
  146. Swarm Bot Accuracy telemetry (predicted optimal vs actual confirmation time)
  147. Multi-format Export (`CSV` & `JSON`) for accounting/taxes
  148. Public Protocol Metrics page (`/stats` showing TVL, settled volume, total intents)
  149. Dark/High-Contrast accessibility theme option
  150. Phase 3 Ecosystem Integration End-to-End validation

**Phase 3 Exit Criteria:** Users can onboard with Passkeys, lock USDC in yield-bearing time-locked intents, pay via hosted QR checkout links, and interact with SEP-24/38 anchors.

---

## Phase 4: Security Hardening, Performance, Mainnet Pilot & Beta Launch (Issues #151–#200)

**What We Are Building:**
Prepare KPay for **Public Beta Testing** with audit-grade smart contract & Firestore security, sub-second frontend performance, dedicated RPC resilience, observability, and structured Beta Tester onboarding.

### Workstream Breakdown (50 Issues)
- **A. Security & Access Control Hardening (12 issues)**
  151. Lock down `firestore.rules` with Firebase Custom Auth / SEP-10 signed ownership
  152. Strict backend rate-limiting, Helmet headers, & input sanitization audit
  153. Content Security Policy (CSP) headers in `firebase.json`
  154. Soroban static analysis & Clippy strict lint (`-D warnings`) in CI
  155. Reentrancy, integer overflow, and authorization invariance audit suite
  156. Formal verification checklist for `KPayContract` state transitions
  157. Contract pause/guardian multisig setup (`2-of-3` signers on Mainnet)
  158. Secret scanning & dependency vulnerability gates (`npm audit`, `cargo audit`)
  159. SSRF protection on user-supplied Webhook URLs (block private IP ranges)
  160. Client-side transaction XDR preview & human-readable operation decoder before signing
  161. Bug Bounty / Responsible Disclosure `SECURITY.md` policy
  162. Independent peer review / SCF Audit Bank application package
- **B. Performance & Bundle Optimization (10 issues)**
  163. Route-based `React.lazy()` code-splitting reducing main JS chunk under `350 kB`
  164. Lazy-load `@stellar/stellar-sdk` heavy XDR modules only when needed
  165. Tree-shake unused icons & CSS assets
  166. Dedicated Stellar RPC / Horizon load-balancer configuration
  167. Service Worker & PWA manifest for instant mobile home-screen install
  168. Offline-ready cached shell & graceful reconnect indicator
  169. Optimistic UI updates with instant rollback on failed wallet signature
  170. Lighthouse performance, SEO, and accessibility score >= `95`
  171. Image & font preloading optimization
  172. Load testing Express Keeper & API at `500 req/sec` (`k6` / `autocannon`)
- **C. Observability & Incident Recovery (10 issues)**
  173. Frontend & Backend error monitoring integration (Sentry / Cloud Logging)
  174. Structured JSON logging with correlation IDs (`intentId`, `txHash`)
  175. Real-time `/api/health` deep check (Horizon, Soroban RPC, Firestore latency)
  176. Automated alerting on Keeper worker stall or elevated tx failure rate
  177. Admin Status Banner system for Stellar network upgrades / maintenance
  178. Automated database backup export schedule for Firestore
  179. Incident runbook (`docs/runbook.md`) for stuck escrows or RPC downtime
  180. Graceful handling of Soroban state archival expiration (`restoreFootprint` helper)
  181. Automated Mainnet vs Testnet safety guard preventing cross-network tx signing
  182. Continuous Synthetic Canary monitor executing 1 heartbeat Testnet check/hour
- **D. Beta Testing Ops & Community Onboarding (10 issues)**
  183. Global **Testnet / Mainnet Pilot** network switcher in Header
  184. Interactive 4-step Guided Product Tour for first-time Beta testers
  185. In-app **"Report Beta Bug / Feedback"** widget linked to GitHub Issues
  186. Beta Tester cohort allowlist & Mainnet volume cap guardrails
  187. On-chain Beta Tester Proof-of-Usage badge tracker
  188. Beta Tester Quickstart & Test Script (`docs/beta-testing-guide.md`)
  189. Demo walkthrough video & annotated screenshots in `README.md`
  190. Community Localization support (`en`, `es`, `fr`, `pt`) for core UI labels
  191. Public Changelog & Release Notes page
  192. Discord / Telegram community support triage templates
- **E. Final QA Sign-off & Public Beta Launch (8 issues)**
  193. Full 15-category QA regression run (Migration, Functional, Load, Security, A11y)
  194. Mainnet Soroban `KPayContract` deployment checklist & verification script
  195. Deploy production Backend Keeper to Cloud Run (`kpay-api`)
  196. Custom domain & SSL verification (`kpay.stellar` / Firebase custom domain)
  197. Submit official PR adding KPay to [`lumenloop/stellar-ecosystem-db`](https://github.com/lumenloop/stellar-ecosystem-db)
  198. Finalize Stellar Community Fund (SCF) Build Award application package
  199. Verify zero open P0/P1 bugs across mobile (iOS/Android) and desktop browsers
  200. **Public Beta Launch Tag (`v1.0.0-beta.1`) & Announcement**

---

## Current Position & Immediate Next Step

- **Completed Foundation (Pre-Sprint):**
  - Dual Desktop (Cryptfy) + Mobile (Paxful) UI deployed live at `https://kpay-stellar.web.app`
  - Real cryptographic wallets integrated (`Freighter`, `Albedo`, `xBull`) with wallet-gated Console
  - Live `KPayContract` deployed & initialized on Stellar Testnet: `CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC`
  - Cloud Firestore wallet-scoped intent storage & 25-bot Horizon Swarm Engine
  - 4 initial Drips Wave issues live on GitHub (`#1`–`#4`)
- **Immediate Action:** Use Phase 1 (`#1–#50`) as the active Drips Wave sprint backlog, shipping 50 scoped issues per wave across Phases 1 $\rightarrow$ 4 until Beta Launch at Issue `#200`.
