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

## 💬 Community & Help

If you have questions, need guidance on Stellar SDK / Soroban interactions, or want feedback on an implementation approach before writing code, feel free to open a Discussion or leave a comment on the respective issue. Maintainers review and respond within 24 hours.

---

## 🛠️ FAQ & Troubleshooting

For detailed solutions to common local development issues, see [docs/troubleshooting.md](docs/troubleshooting.md):

- **Freighter Testnet Toggle:** Switch Freighter from **Mainnet** to **Testnet** in the extension header and reload `http://localhost:5173`.
- **Friendbot Rate Limits (`429`):** Reuse an existing Testnet keypair via the UI's **1-Click Instant Testnet Keypair Sandbox** or wait 60 seconds between Friendbot requests.
- **Windows `ed25519-dalek` Cargo Lock:** Run `rustup target add wasm32-unknown-unknown` and `cargo update -p ed25519-dalek` inside `contracts/soroban_kpay`.
- **Soroban WASM Build & Deploy:** Always compile first (`cargo build --target wasm32-unknown-unknown --release` inside `contracts/soroban_kpay`) before running `node scripts/deploy-soroban.mjs`.
