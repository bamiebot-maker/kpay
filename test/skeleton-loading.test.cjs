const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('SkeletonCard component defines dark-theme shimmer variants with accessible status role', () => {
  const src = read('frontend/src/components/SkeletonCard.jsx');
  assert.match(src, /variant\s*=\s*['"]intent['"]/);
  assert.match(src, /variant\s*===\s*['"]stat['"]/);
  assert.match(src, /variant\s*===\s*['"]row['"]/);
  assert.match(src, /role="status"/);
  assert.match(src, /aria-busy="true"/);
  assert.match(src, /skeleton-shimmer/);
});

test('App.css defines kpay-shimmer keyframes and reduced-motion support', () => {
  const css = read('frontend/src/App.css');
  assert.match(css, /@keyframes kpay-shimmer/);
  assert.match(css, /\.skeleton-shimmer/);
  assert.match(css, /prefers-reduced-motion/);
});

test('Dashboard, ActiveIntents, History, and Analytics render SkeletonCard during loading', () => {
  for (const screen of [
    'frontend/src/screens/Dashboard.jsx',
    'frontend/src/screens/ActiveIntents.jsx',
    'frontend/src/screens/History.jsx',
    'frontend/src/screens/Analytics.jsx',
  ]) {
    const src = read(screen);
    assert.match(src, /import SkeletonCard from '\.\.\/components\/SkeletonCard'/, `${screen} missing SkeletonCard import`);
    assert.match(src, /<SkeletonCard\b/, `${screen} missing <SkeletonCard> usage`);
    assert.match(src, /state\.loading\?\.(userIntents|networkStats)/, `${screen} missing state.loading check`);
  }
});
