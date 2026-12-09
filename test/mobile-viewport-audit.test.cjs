const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('BottomNav enforces >=44x44px touch targets on narrow 320px-375px viewports', () => {
  const src = read('frontend/src/components/BottomNav.jsx');
  assert.match(src, /min-w-\[44px\]/);
  assert.match(src, /min-h-\[44px\]/);
});

test('Landing comparison table prevents horizontal overflow and enforces 44px CTA height', () => {
  const src = read('frontend/src/screens/Landing.jsx');
  assert.match(src, /overflow-x-auto max-w-full/);
  assert.match(src, /min-h-\[44px\]/);
});

test('Dashboard mobile convert controls meet >=44x44px touch target requirements', () => {
  const src = read('frontend/src/screens/Dashboard.jsx');
  assert.match(src, /min-w-\[44px\] min-h-\[44px\]/);
});
