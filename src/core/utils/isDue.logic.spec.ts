import { isDue } from './isDue.logic';
import { buildState, buildTarget } from './testFixtures';

describe('isDue', () => {
  const NOW = new Date('2024-01-01T00:02:00.000Z'); // 120s after epoch-ish base

  it('is never due when the target is disabled', () => {
    const target = buildTarget({ enabled: false, interval: 60 });
    const state = buildState({ lastCheckedAt: null });

    expect(isDue(target, state, NOW)).toBe(false);
  });

  it('is due when there is no state yet', () => {
    const target = buildTarget({ enabled: true, interval: 60 });

    expect(isDue(target, null, NOW)).toBe(true);
  });

  it('is due when the state has never been checked', () => {
    const target = buildTarget({ enabled: true, interval: 60 });
    const state = buildState({ lastCheckedAt: null });

    expect(isDue(target, state, NOW)).toBe(true);
  });

  it('is not due before the interval has elapsed', () => {
    const target = buildTarget({ enabled: true, interval: 60 });
    const state = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 59_000),
    });

    expect(isDue(target, state, NOW)).toBe(false);
  });

  it('is due exactly at the interval boundary', () => {
    const target = buildTarget({ enabled: true, interval: 60 });
    const state = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 60_000),
    });

    expect(isDue(target, state, NOW)).toBe(true);
  });

  it('is due once the interval has elapsed', () => {
    const target = buildTarget({ enabled: true, interval: 60 });
    const state = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 61_000),
    });

    expect(isDue(target, state, NOW)).toBe(true);
  });

  it('clamps very small intervals up to a 15s floor', () => {
    const target = buildTarget({ enabled: true, interval: 5 });
    const state = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 10_000),
    });

    expect(isDue(target, state, NOW)).toBe(false);

    const stateAtFloor = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 15_000),
    });
    expect(isDue(target, stateAtFloor, NOW)).toBe(true);
  });

  it('defaults to a 60s interval when none/falsy is configured', () => {
    const target = buildTarget({ enabled: true, interval: 0 });
    const justUnder = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 59_000),
    });
    const atInterval = buildState({
      lastCheckedAt: new Date(NOW.getTime() - 60_000),
    });

    expect(isDue(target, justUnder, NOW)).toBe(false);
    expect(isDue(target, atInterval, NOW)).toBe(true);
  });
});
