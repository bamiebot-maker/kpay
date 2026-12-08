const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const TIMEFRAME_WINDOWS_MS = {
  '1h': HOUR_MS,
  '1d': DAY_MS,
  '1w': 7 * DAY_MS,
  '1m': 30 * DAY_MS,
  '1y': 365 * DAY_MS,
  all: null
};

/**
 * Build a chronologically ordered timestamped portfolio series from real user
 * intents and current balance, scoped to the selected timeframe.
 * Returns a clean 2-point flat baseline when there are no matching intents.
 */
export function buildPortfolioSeries(
  intents = [],
  currentBalance = 0,
  timeframe = '1d',
  nowMs = Date.now()
) {
  const safeBalance = Number.isFinite(Number(currentBalance)) ? Math.max(0, Number(currentBalance)) : 0;
  const tfKey = String(timeframe || '1d').toLowerCase();
  const windowMs = Object.prototype.hasOwnProperty.call(TIMEFRAME_WINDOWS_MS, tfKey)
    ? TIMEFRAME_WINDOWS_MS[tfKey]
    : DAY_MS;

  const cutoffMs = windowMs !== null ? nowMs - windowMs : -Infinity;

  const validIntents = (Array.isArray(intents) ? intents : [])
    .map((intent) => {
      const ts = Date.parse(intent?.executedAt || intent?.createdAt || '');
      const amt = parseFloat(intent?.amount);
      return {
        ts,
        amount: Number.isFinite(amt) && amt > 0 ? amt : 0,
        status: intent?.status || 'pending'
      };
    })
    .filter((item) => Number.isFinite(item.ts) && item.ts >= cutoffMs && item.status !== 'cancelled')
    .sort((a, b) => a.ts - b.ts);

  if (validIntents.length === 0) {
    const startTs = windowMs !== null ? nowMs - windowMs : nowMs - DAY_MS;
    return [
      {
        timestamp: new Date(startTs).toISOString(),
        value: safeBalance,
        cumulativeVolume: 0,
        isBaseline: true
      },
      {
        timestamp: new Date(nowMs).toISOString(),
        value: safeBalance,
        cumulativeVolume: 0,
        isBaseline: true
      }
    ];
  }

  const totalVolume = validIntents.reduce((sum, item) => sum + item.amount, 0);
  const startBalance = Math.max(0, safeBalance - totalVolume);

  const series = [
    {
      timestamp: new Date(Math.min(validIntents[0].ts - 1000, nowMs)).toISOString(),
      value: Number(startBalance.toFixed(4)),
      cumulativeVolume: 0,
      isBaseline: false
    }
  ];

  let runningVolume = 0;
  for (const item of validIntents) {
    runningVolume += item.amount;
    series.push({
      timestamp: new Date(item.ts).toISOString(),
      value: Number((startBalance + runningVolume).toFixed(4)),
      cumulativeVolume: Number(runningVolume.toFixed(4)),
      isBaseline: false
    });
  }

  return series;
}

/**
 * Convert a portfolio series into SVG polyline/area paths and plotted point
 * coordinates inside (width x height).
 */
export function buildSvgCurvePaths(series = [], width = 260, height = 90, paddingY = 12) {
  const safeWidth = Math.max(10, Number(width) || 260);
  const safeHeight = Math.max(10, Number(height) || 90);
  const pad = Math.min(safeHeight / 4, Math.max(2, Number(paddingY) || 8));

  if (!Array.isArray(series) || series.length === 0) {
    const midY = Number((safeHeight / 2).toFixed(2));
    return {
      linePath: `M 0 ${midY} L ${safeWidth} ${midY}`,
      areaPath: `M 0 ${midY} L ${safeWidth} ${midY} L ${safeWidth} ${safeHeight} L 0 ${safeHeight} Z`,
      points: []
    };
  }

  const values = series.map((pt) => Number(pt.value) || 0);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal;

  const usableHeight = safeHeight - pad * 2;
  const count = series.length;

  const points = series.map((pt, idx) => {
    const x = count === 1 ? safeWidth : (idx / (count - 1)) * safeWidth;
    const y =
      range === 0
        ? safeHeight / 2
        : safeHeight - pad - ((pt.value - minVal) / range) * usableHeight;

    return {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      value: pt.value,
      cumulativeVolume: pt.cumulativeVolume,
      timestamp: pt.timestamp,
      isBaseline: !!pt.isBaseline
    };
  });

  const lineSegments = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const last = points[points.length - 1];
  const first = points[0];
  const areaPath = `${lineSegments} L ${last.x} ${safeHeight} L ${first.x} ${safeHeight} Z`;

  return {
    linePath: lineSegments,
    areaPath,
    points
  };
}
