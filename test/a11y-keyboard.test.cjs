const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('WalletModal implements dialog ARIA semantics, Escape close, and Tab focus trap', () => {
  const src = read('frontend/src/components/WalletModal.jsx');
  assert.match(src, /role="dialog"/);
  assert.match(src, /aria-modal="true"/);
  assert.match(src, /aria-labelledby="wallet-modal-title"/);
  assert.match(src, /e\.key === 'Escape'/);
  assert.match(src, /e\.key === 'Tab'/);
  assert.match(src, /aria-label="Close wallet modal"/);
});

test('Header icon-only buttons expose descriptive aria-label attributes', () => {
  const src = read('frontend/src/components/Header.jsx');
  assert.match(src, /aria-label="Copy Stellar public key"/);
  assert.match(src, /aria-label="Notifications"/);
  assert.match(src, /aria-label="Disconnect wallet"/);
});

test('Sidebar and BottomNav expose landmark labels, aria-current, and focus-visible rings', () => {
  for (const rel of ['frontend/src/components/Sidebar.jsx', 'frontend/src/components/BottomNav.jsx']) {
    const src = read(rel);
    assert.match(src, /aria-label="(Primary|Mobile) navigation"/);
    assert.match(src, /aria-current=\{isActive \? 'page' : undefined\}/);
    assert.match(src, /focus-visible:ring-2/);
  }
});

test('Dashboard Mobile Convert Modal supports Escape-to-close and dialog ARIA attributes', () => {
  const src = read('frontend/src/screens/Dashboard.jsx');
  assert.match(src, /role="dialog" aria-modal="true" aria-label="Convert assets"/);
  assert.match(src, /aria-label="Close convert modal"/);
  assert.match(src, /e\.key === 'Escape'/);
});
