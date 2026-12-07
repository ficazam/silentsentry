import { shouldNotify } from './shouldNotify.logic';
import { buildState, buildTarget } from './testFixtures';

const TZ = 'UTC';
const TODAY = new Date('2024-01-02T12:00:00.000Z'); // dateKeyInTz(TODAY, 'UTC') === '2024-01-02'
const TODAY_KEY = '2024-01-02';
const YESTERDAY_KEY = '2024-01-01';

describe('shouldNotify', () => {
  describe('with no previous state (first observation ever)', () => {
    it('alerts immediately if the very first check is already DOWN', () => {
      const target = buildTarget();
      const next = buildState({ lastStatus: 'DOWN' });

      const decision = shouldNotify(target, null, next, TODAY, TZ);

      expect(decision).toEqual({
        should: true,
        kind: 'DOWN',
        transition: 'UNKNOWN → DOWN',
      });
    });

    it('does not alert if the very first check is UP', () => {
      const target = buildTarget();
      const next = buildState({ lastStatus: 'UP' });

      const decision = shouldNotify(target, null, next, TODAY, TZ);

      expect(decision).toEqual({ should: false });
    });
  });

  it('does not alert when the status has not changed', () => {
    const target = buildTarget();
    const prev = buildState({ lastStatus: 'UP' });
    const next = buildState({ lastStatus: 'UP' });

    const decision = shouldNotify(target, prev, next, TODAY, TZ);

    expect(decision).toEqual({ should: false });
  });

  describe('UP -> DOWN', () => {
    it('alerts once per target per day', () => {
      const target = buildTarget();
      const prev = buildState({ lastStatus: 'UP', lastDownAlertDate: null });
      const next = buildState({ lastStatus: 'DOWN' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({
        should: true,
        kind: 'DOWN',
        transition: 'UP → DOWN',
      });
    });

    it('suppresses a further DOWN alert the same day', () => {
      const target = buildTarget();
      const prev = buildState({
        lastStatus: 'UP',
        lastDownAlertDate: TODAY_KEY,
      });
      const next = buildState({ lastStatus: 'DOWN' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({ should: false });
    });

    it('alerts again once the day rolls over, resetting the suppression', () => {
      const target = buildTarget();
      const prev = buildState({
        lastStatus: 'UP',
        lastDownAlertDate: YESTERDAY_KEY,
      });
      const next = buildState({ lastStatus: 'DOWN' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({
        should: true,
        kind: 'DOWN',
        transition: 'UP → DOWN',
      });
    });
  });

  describe('DOWN -> UP (recovery)', () => {
    it('alerts immediately, even if a DOWN alert already fired today', () => {
      const target = buildTarget();
      const prev = buildState({
        lastStatus: 'DOWN',
        lastDownAlertDate: TODAY_KEY,
      });
      const next = buildState({ lastStatus: 'UP' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({
        should: true,
        kind: 'RECOVERY',
        transition: 'DOWN → UP',
      });
    });

    it('alerts immediately from DEGRADED -> UP too', () => {
      const target = buildTarget();
      const prev = buildState({ lastStatus: 'DEGRADED' });
      const next = buildState({ lastStatus: 'UP' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({
        should: true,
        kind: 'RECOVERY',
        transition: 'DEGRADED → UP',
      });
    });

    it('BUG: ignores target.notifyOnRecovery and alerts even when it is disabled', () => {
      // MonitoredTarget.notifyOnRecovery exists (and defaults to true on
      // creation) but shouldNotify never reads it, so recovery alerts
      // cannot currently be turned off.
      const target = buildTarget({ notifyOnRecovery: false });
      const prev = buildState({ lastStatus: 'DOWN' });
      const next = buildState({ lastStatus: 'UP' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision.should).toBe(true);
    });
  });

  describe('-> DEGRADED', () => {
    it('alerts once per target per day', () => {
      const target = buildTarget();
      const prev = buildState({ lastStatus: 'UP', lastDownAlertDate: null });
      const next = buildState({ lastStatus: 'DEGRADED' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({
        should: true,
        kind: 'DEGRADED',
        transition: 'UP → DEGRADED',
      });
    });

    it('suppresses further DEGRADED alerts the same day', () => {
      const target = buildTarget();
      const prev = buildState({
        lastStatus: 'UP',
        lastDownAlertDate: TODAY_KEY,
      });
      const next = buildState({ lastStatus: 'DEGRADED' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({ should: false });
    });

    it('shares the per-day suppression window with DOWN alerts', () => {
      // A DOWN alert earlier today also suppresses a later DEGRADED
      // transition, since both kinds key off the same lastDownAlertDate.
      const target = buildTarget();
      const prev = buildState({
        lastStatus: 'DOWN',
        lastDownAlertDate: TODAY_KEY,
      });
      const next = buildState({ lastStatus: 'DEGRADED' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({ should: false });
    });

    it('BUG: ignores target.notifyOnDegraded and alerts even when it is disabled', () => {
      // MonitoredTarget.notifyOnDegraded exists (and defaults to true on
      // creation) but shouldNotify never reads it, so DEGRADED alerts
      // cannot currently be turned off per target.
      const target = buildTarget({ notifyOnDegraded: false });
      const prev = buildState({ lastStatus: 'UP', lastDownAlertDate: null });
      const next = buildState({ lastStatus: 'DEGRADED' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision.should).toBe(true);
    });
  });

  describe('transitions into STALE', () => {
    it('does not alert on STALE, since only UP/DOWN/DEGRADED are handled', () => {
      const target = buildTarget();
      const prev = buildState({ lastStatus: 'UP', lastDownAlertDate: null });
      const next = buildState({ lastStatus: 'STALE' });

      const decision = shouldNotify(target, prev, next, TODAY, TZ);

      expect(decision).toEqual({ should: false });
    });
  });
});
