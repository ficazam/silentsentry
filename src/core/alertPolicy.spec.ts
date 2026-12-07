import {
  computeNextState,
  dateKeyInTz,
  evaluateOutcome,
  shouldNotify,
} from './utils';
import { MonitoredTarget, ProbeOutcome, TargetState } from './types';

/**
 * End-to-end test of the alert policy on pure functions only, mirroring how
 * `SentryService.runTargetCheck` wires them together:
 *
 *   outcome -> evaluateOutcome -> computeNextState -> shouldNotify
 *
 * No Firestore or Discord involved - we hold the "state" in a local
 * variable between steps instead of a storage layer, and apply the same
 * `lastDownAlertDate` bookkeeping the service does after a DOWN/DEGRADED
 * notification fires.
 */

const TZ = 'UTC';

const target: MonitoredTarget = {
  id: 'api',
  name: 'API',
  type: 'HTTP',
  url: 'https://example.com',
  interval: 60,
  expectedStatus: 200,
  enabled: true,
};

type Step = {
  outcome: ProbeOutcome;
  now: Date;
};

const outcomeUp = (): ProbeOutcome => ({
  ok: true,
  statusCode: 200,
  latencyMs: 20,
  error: null,
});

const outcomeDown = (): ProbeOutcome => ({
  ok: false,
  statusCode: 500,
  latencyMs: 20,
  error: 'server error',
});

/** Runs one check through the full pipeline, applying the same
 * lastDownAlertDate bookkeeping SentryService does after a notification. */
const runCheck = (prev: TargetState | null, step: Step) => {
  const result = evaluateOutcome(target, step.outcome);
  const next = computeNextState(prev, result);
  const decision = shouldNotify(target, prev, next, step.now, TZ);

  let state = next;
  if (
    decision.should &&
    (decision.kind === 'DOWN' || decision.kind === 'DEGRADED')
  ) {
    state = { ...next, lastDownAlertDate: dateKeyInTz(step.now, TZ) };
  }

  return { decision, state };
};

describe('alert policy (end to end)', () => {
  it('alerts UP->DOWN once a day, suppresses repeats, alerts recovery immediately, and resets the next day', () => {
    const day1 = new Date('2024-01-01T08:00:00.000Z');
    const day1Later = new Date('2024-01-01T09:00:00.000Z');
    const day2 = new Date('2024-01-02T08:00:00.000Z');

    // 1. First ever check: healthy, no alert.
    let { decision, state } = runCheck(null, {
      outcome: outcomeUp(),
      now: day1,
    });
    expect(decision).toEqual({ should: false });
    expect(state.lastStatus).toBe('UP');

    // 2. Goes down: alerts once, records today's alert date.
    ({ decision, state } = runCheck(state, {
      outcome: outcomeDown(),
      now: day1,
    }));
    expect(decision).toEqual({
      should: true,
      kind: 'DOWN',
      transition: 'UP → DOWN',
    });
    expect(state.lastDownAlertDate).toBe('2024-01-01');

    // 3. Still down later the same day: suppressed (no status change).
    ({ decision, state } = runCheck(state, {
      outcome: outcomeDown(),
      now: day1Later,
    }));
    expect(decision).toEqual({ should: false });

    // 4. Recovers: alerts immediately, regardless of today's DOWN alert.
    ({ decision, state } = runCheck(state, {
      outcome: outcomeUp(),
      now: day1Later,
    }));
    expect(decision).toEqual({
      should: true,
      kind: 'RECOVERY',
      transition: 'DOWN → UP',
    });

    // 5. Flaps back down the same day: suppressed, because a DOWN alert
    //    already fired today (the recovery blip doesn't reset it).
    ({ decision, state } = runCheck(state, {
      outcome: outcomeDown(),
      now: day1Later,
    }));
    expect(decision).toEqual({ should: false });
    expect(state.lastDownAlertDate).toBe('2024-01-01'); // unchanged, no new alert

    // 6. Next day: recovers first (alerts immediately as always).
    ({ decision, state } = runCheck(state, {
      outcome: outcomeUp(),
      now: day2,
    }));
    expect(decision).toEqual({
      should: true,
      kind: 'RECOVERY',
      transition: 'DOWN → UP',
    });

    // 7. Goes down again on day 2: alerts again, because yesterday's
    //    lastDownAlertDate no longer matches today's key - suppression
    //    resets with the new day.
    ({ decision, state } = runCheck(state, {
      outcome: outcomeDown(),
      now: day2,
    }));
    expect(decision).toEqual({
      should: true,
      kind: 'DOWN',
      transition: 'UP → DOWN',
    });
    expect(state.lastDownAlertDate).toBe('2024-01-02');

    // 8. Still down later on day 2: suppressed again for the new day.
    ({ decision } = runCheck(state, { outcome: outcomeDown(), now: day2 }));
    expect(decision).toEqual({ should: false });
  });

  it('respects latencyDegradedMs when deciding DEGRADED, and alerts it once a day like DOWN', () => {
    const degradedTarget: MonitoredTarget = {
      ...target,
      latencyDegradedMs: 100,
    };
    const day1 = new Date('2024-01-01T08:00:00.000Z');

    const outcomeSlow = (): ProbeOutcome => ({
      ok: true,
      statusCode: 200,
      latencyMs: 500,
      error: null,
    });
    const outcomeFast = (): ProbeOutcome => ({
      ok: true,
      statusCode: 200,
      latencyMs: 10,
      error: null,
    });

    const run = (
      prev: TargetState | null,
      outcome: ProbeOutcome,
      now: Date,
    ) => {
      const result = evaluateOutcome(degradedTarget, outcome);
      const next = computeNextState(prev, result);
      const decision = shouldNotify(degradedTarget, prev, next, now, TZ);
      const state =
        decision.should && decision.kind === 'DEGRADED'
          ? { ...next, lastDownAlertDate: dateKeyInTz(now, TZ) }
          : next;
      return { result, decision, state };
    };

    // Healthy baseline.
    let { state } = run(null, outcomeFast(), day1);
    expect(state.lastStatus).toBe('UP');

    // Latency crosses the threshold: evaluateOutcome reports DEGRADED, and
    // the policy alerts it (same per-day rule as DOWN).
    let out = run(state, outcomeSlow(), day1);
    expect(out.result.status).toBe('DEGRADED');
    expect(out.decision).toEqual({
      should: true,
      kind: 'DEGRADED',
      transition: 'UP → DEGRADED',
    });
    state = out.state;

    // Still slow later the same day: suppressed.
    out = run(state, outcomeSlow(), day1);
    expect(out.decision).toEqual({ should: false });

    // Back under the threshold: recovers immediately.
    out = run(out.state, outcomeFast(), day1);
    expect(out.result.status).toBe('UP');
    expect(out.decision).toEqual({
      should: true,
      kind: 'RECOVERY',
      transition: 'DEGRADED → UP',
    });
  });
});
