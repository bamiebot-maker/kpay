# Contributing to KPay 🌌

Welcome to **KPay**, an autonomous intent-based payment network natively powered by **Stellar & Soroban**! We are thrilled to welcome open-source contributors, especially through the **Drips Wave Program** and the Stellar community.

Whether you're fixing a bug, adding a new Stellar wallet adapter, optimizing Soroban smart contracts, or improving documentation, your contributions are highly valued.

---

## 🎯 Drips Wave & Sprint Cycles

KPay participates in open-source sprint programs (including Drips Wave). During active sprint cycles:
1. Browse open issues labeled [`drips-wave`](https://github.com/bamiebot-maker/kpay/issues?q=is%3Aissue+is%3Aopen+label%3Adrips-wave) or [`good first issue`](https://github.com/bamiebot-maker/kpay/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
2. Comment on the issue you would like to tackle to be assigned.
3. Each issue includes:
   - **Scope & Context**: Clear problem definition.
   - **Acceptance Criteria**: Concrete checklist required for merge.
   - **Testing Steps**: Commands to verify changes locally.

---

## 🛠️ Development Setup

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Rust & Cargo**: (Only if compiling Soroban contracts: `rustup target add wasm32-unknown-unknown`)
- **Stellar CLI**: (Optional, for Soroban contract testing)
- **Freighter Wallet Extension**: (Optional; built-in 1-Click Sandbox keypairs with 10k XLM are also available in dev mode)

### Getting Started

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/bamiebot-maker/kpay.git
   cd kpay
   ```

2. **Install dependencies:**
   ```bash
   # Root / backend dependencies
   cd backend && npm install

   # Frontend dependencies
   cd ../frontend && npm install
   ```

3. **Start local development servers:**
   ```bash
   # From root directory:
   npm run dev
   ```
   - Frontend runs at: `http://localhost:5173`
   - Backend API runs at: `http://localhost:3005`

4. **Run test suites:**
   ```bash
   # Stellar integration tests
   node backend/test-stellar.js

   # Automated Migration & QA Audit
   node test/stellar-qa-audit.cjs
   ```

---

## 🌿 Git Workflow

1. Create a descriptive feature branch:
   ```bash
   git checkout -b feat/issue-12-albedo-wallet
   # or
   git checkout -b fix/issue-15-mobile-slider
   ```
2. Make atomic, well-formatted commits following [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat(wallet): add albedo wallet connector`
   - `fix(ui): adjust safe-area padding on mobile dock`
   - `test(soroban): add fuzz test for cancel_intent`
   - `docs(api): update webhook notification payload schema`
3. Push branch and open a Pull Request against `main`.

---

## 📋 Pull Request Guidelines

- Reference the related issue: `Closes #<issue_number>`.
- Provide a brief summary of changes and screenshots/GIFs for visual changes.
- Ensure all tests pass: `node test/stellar-qa-audit.cjs`.
- Maintain clean, readable code following project conventions (Tailwind CSS, React hooks, modular services).

---

## 🛟 FAQ & Troubleshooting

Running into issues with Freighter, Friendbot, or Soroban builds? See the full [Contributor Troubleshooting Guide](docs/troubleshooting.md) for detailed fixes. Quick checks:

- **Freighter Testnet toggle:** Open Freighter → **Settings → Network → Testnet**, then refresh `http://localhost:5173`. You can also use KPay's **1-Click Sandbox** wallet for instant Testnet testing.
- **Friendbot funding & rate limits:** Fund any Testnet public key with `curl "https://friendbot.stellar.org/?addr=<PUBLIC_KEY>"`. If you hit HTTP `429`, wait ~60s and retry; HTTP `400` (`createAccountAlreadyExist`) means the account is already funded.
- **Soroban WASM target:** Install the target once with `rustup target add wasm32-unknown-unknown`, then verify with `cargo test --manifest-path contracts/soroban_kpay/Cargo.toml`.
- **Windows `ed25519-dalek` / `Cargo.lock` errors:** Run `rustup update stable`, verify MSVC C++ Build Tools are installed, and avoid deeply nested directory paths.
- **Deploying to Testnet:** After compiling the release WASM, run `node scripts/deploy-soroban.mjs` (optionally setting `DEPLOYER_SECRET`) to deploy and update `contracts/soroban_kpay/deployed.testnet.json`.

---

## 💬 Community & Help

If you have questions, need guidance on Stellar SDK / Soroban interactions, or want feedback on an implementation approach before writing code, feel free to open a Discussion or leave a comment on the respective issue. Maintainers review and respond within 24 hours.
