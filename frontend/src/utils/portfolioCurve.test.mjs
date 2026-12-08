import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPortfolioSeries, buildSvgCurvePaths } from './portfolioCurve.js';

const NOW = Date.parse('2026-12-08T18:00:00.000Z');

const SAMPLE_INTENTS = [
  {
    id: 'kpay-1',
    amount: '100',
    status: 'executed',
    createdAt: '2026-12-08T17:15:00.000Z'
  },
  {
    id: 'kpay-2',
    amount: '250',
    status: 'executed',
    createdAt: '2026-12-08T17:45:00.000Z'
  },
  {
    id: 'kpay-3',
    amount: '500',
    status: 'executed',
    createdAt: '2026-12-05T12:00:00.000Z' // 3 days ago
  },
  {
    id: 'kpay-4',
    amount: '999',
    status: 'cancelled',
    createdAt: '2026-12-08T17:50:00.000Z'
  }
];

describe('portfolioCurve utilities', () => {
  it('returns a clean 2-point flat baseline when there are zero intents', () => {
    const series = buildPortfolioSeries([], 10000, '1d', NOW);
    assert.equal(series.length, 2);
    assert.equal(series[0].isBaseline, true);
    assert.equal(series[0].value, 10000);
    assert.equal(series[1].value, 10000);

    const svg = buildSvgCurvePaths(series, 260, 90, 12);
    assert.equal(svg.points.length, 2);
    assert.equal(svg.points[0].y, 45);
    assert.equal(svg.points[1].y, 45);
  });

  it('filters intents by timeframe (1h vs 1w vs All) and excludes cancelled intents', () => {
    const oneHour = buildPortfolioSeries(SAMPLE_INTENTS, 1000, '1h', NOW);
    // Baseline start + 2 executed intents within 1h
    assert.equal(oneHour.length, 3);
    assert.equal(oneHour[2].cumulativeVolume, 350);

    const oneWeek = buildPortfolioSeries(SAMPLE_INTENTS, 1000, '1w', NOW);
    // Baseline start + all 3 executed intents
    assert.equal(oneWeek.length, 4);
    assert.equal(oneWeek[3].cumulativeVolume, 850);

    const allTf = buildPortfolioSeries(SAMPLE_INTENTS, 1000, 'All', NOW);
    assert.equal(allTf.length, 4);
  });

  it('produces valid SVG linePath and closed areaPath within chart bounds', () => {
    const series = buildPortfolioSeries(SAMPLE_INTENTS, 1000, '1w', NOW);
    const svg = buildSvgCurvePaths(series, 260, 90, 10);
    assert.ok(svg.linePath.startsWith('M 0 '));
    assert.ok(svg.areaPath.endsWith('L 260 90 L 0 90 Z'));
    for (const pt of svg.points) {
      assert.ok(pt.x >= 0 && pt.x <= 260);
      assert.ok(pt.y >= 10 && pt.y <= 80);
    }
  });

  it('handles empty series array in buildSvgCurvePaths gracefully', () => {
    const svg = buildSvgCurvePaths([], 220, 40);
    assert.equal(svg.linePath, 'M 0 20 L 220 20');
    assert.equal(svg.points.length, 0);
  });
});
