import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('stellarService exposes getAssetPayments querying Horizon /accounts/:id/payments', () => {
  const svc = fs.readFileSync('frontend/src/services/stellarService.js', 'utf8');
  assert.match(svc, /async getAssetPayments\(publicKey, assetCode = 'XLM', limit = 15\)/);
  assert.match(svc, /\/accounts\/\$\{encodeURIComponent\(publicKey\)\}\/payments/);
});

test('AssetDetailDrawer implements Paxful #090C0B mobile sheet with Send and Convert shortcuts', () => {
  const drawer = fs.readFileSync('frontend/src/components/AssetDetailDrawer.jsx', 'utf8');
  assert.match(drawer, /bg-\[#090C0B\]/);
  assert.match(drawer, /role="dialog"/);
  assert.match(drawer, /getAssetPayments/);
  assert.match(drawer, /Send \{asset\.code\}/);
  assert.match(drawer, /Convert \{asset\.code\}/);
});

test('Dashboard wires XLM, USDC, and EURC asset rows to open AssetDetailDrawer', () => {
  const dash = fs.readFileSync('frontend/src/screens/Dashboard.jsx', 'utf8');
  assert.match(dash, /import AssetDetailDrawer from '\.\.\/components\/AssetDetailDrawer'/);
  assert.match(dash, /const \[selectedAsset, setSelectedAsset\] = useState\(null\)/);
  assert.match(dash, /<AssetDetailDrawer/);
  assert.match(dash, /handleOpenAssetDrawer\('XLM'\)/);
  assert.match(dash, /handleOpenAssetDrawer\('USDC'\)/);
  assert.match(dash, /handleOpenAssetDrawer\('EURC'\)/);
});
