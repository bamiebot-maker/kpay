## Summary

<!-- Describe what this Pull Request changes and why. -->

Closes #

## Type of Change

- [ ] Bug fix (`fix`)
- [ ] New feature (`feat`)
- [ ] Soroban smart contract change (`contracts/soroban_kpay`)
- [ ] Documentation / DX (`docs`, `chore`)
- [ ] Tests / QA (`test`)

## Verification & Test Checklist

- [ ] `node test/stellar-qa-audit.cjs` passes with 0 failures
- [ ] `node backend/test-stellar.js` passes
- [ ] `npm run build --prefix frontend` completes cleanly
- [ ] `cargo test --manifest-path contracts/soroban_kpay/Cargo.toml` passes (required for Soroban contract changes)
- [ ] Verified no secrets, private keys, or `.env` files are committed

## Screenshots / Recordings

<!-- Add before/after screenshots or short recordings for UI/mobile changes. Leave N/A for non-visual PRs. -->
N/A
