/**
 * Tests for the per-bot telemetry in getSwarmStatus (issue #26).
 *
 * The endpoint is what the Analytics screen reads, so the shape is the contract:
 * one row per micro-bot before any analysis has run (lastVote null), the vote
 * details after one, and a distribution that adds up to the roster.
 */

const SwarmEngine = require('../services/swarmEngine');

describe('getSwarmStatus bot telemetry (#26)', () => {
  let engine;

  beforeEach(() => {
    engine = new SwarmEngine();
  });

  it('returns one row per micro-bot', () => {
    const status = engine.getSwarmStatus();

    expect(status.activeBots).toBe(25);
    expect(status.bots).toHaveLength(25);
    for (const bot of status.bots) {
      expect(bot).toEqual({
        id: expect.anything(),
        specialization: expect.any(String),
        weight: expect.any(Number),
        lastVote: null,
      });
    }
  });

  it('never repeats a bot id', () => {
    const ids = engine.getSwarmStatus().bots.map((bot) => bot.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('summarises the roster per specialization with a share', () => {
    const status = engine.getSwarmStatus();
    const bySpec = Object.fromEntries(
      status.distribution.map((row) => [row.specialization, row.count]),
    );

    expect(bySpec).toEqual(status.botSpecializations);
    expect(status.distribution.reduce((sum, row) => sum + row.count, 0)).toBe(25);
    for (const row of status.distribution) {
      expect(row.share).toBe(Math.round((row.count / 25) * 100));
    }
  });

  it('exposes each bot vote after an analysis run', () => {
    engine.microbots[0].lastVote = { recommend: true, confidence: 0.88, reason: 'fee is low' };
    engine.microbots[1].lastVote = { recommend: false, confidence: 0.4, reason: 'surge pricing' };

    const status = engine.getSwarmStatus();

    expect(status.bots[0].lastVote).toEqual({
      recommend: true,
      confidence: 0.88,
      reason: 'fee is low',
    });
    expect(status.bots[1].lastVote.recommend).toBe(false);
    expect(status.bots[2].lastVote).toBeNull();
  });

  it('survives JSON serialisation, which is how the route ships it', () => {
    engine.microbots[0].lastVote = { recommend: true, confidence: 0.5, reason: 'x' };
    const wire = JSON.parse(JSON.stringify(engine.getSwarmStatus()));

    expect(wire.bots).toHaveLength(25);
    expect(wire.bots[0].lastVote.confidence).toBe(0.5);
    expect(wire.distribution[0]).toEqual({
      specialization: expect.any(String),
      count: expect.any(Number),
      share: expect.any(Number),
    });
  });
});
