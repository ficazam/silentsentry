import { computeNextState } from './computeNextState.logic';
import { buildState } from './testFixtures';
import { CheckResult } from '../types';

const buildResult = (overrides: Partial<CheckResult> = {}): CheckResult => ({
  targetId: 't1',
  timestamp: new Date('2024-01-02T00:00:00.000Z'),
  status: 'UP',
  statusCode: 200,
  latencyMs: 120,
  errorMessage: null,
  ...overrides,
});

describe('computeNextState', () => {
  const NOW = new Date('2024-01-02T12:00:00.000Z');

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('when there is no previous state', () => {
    it('seeds a fresh state from the result and marks the change time as now', () => {
      const result = buildResult({ status: 'UP' });

      const next = computeNextState(null, result);

      expect(next).toEqual({
        targetId: 't1',
        lastStatus: 'UP',
        lastChangedAt: NOW,
        lastCheckedAt: NOW,
        lastLatencyMs: 120,
        lastStatusCode: 200,
        lastError: null,
        consecutiveFailures: 0,
        lastAlertAt: null,
        updatedAt: NOW,
      });
    });

    it('starts consecutiveFailures at 1 when the first observation is DOWN', () => {
      const result = buildResult({ status: 'DOWN', statusCode: 500 });

      const next = computeNextState(null, result);

      expect(next.consecutiveFailures).toBe(1);
      expect(next.lastStatus).toBe('DOWN');
    });
  });

  describe('when a previous state exists', () => {
    it('keeps lastChangedAt untouched when the status is unchanged', () => {
      const prev = buildState({
        lastStatus: 'UP',
        lastChangedAt: new Date('2024-01-01T00:00:00.000Z'),
        consecutiveFailures: 0,
      });
      const result = buildResult({ status: 'UP' });

      const next = computeNextState(prev, result);

      expect(next.lastChangedAt).toEqual(new Date('2024-01-01T00:00:00.000Z'));
      expect(next.lastCheckedAt).toEqual(NOW);
      expect(next.consecutiveFailures).toBe(0);
    });

    it('bumps lastChangedAt to now when the status transitions', () => {
      const prev = buildState({
        lastStatus: 'UP',
        lastChangedAt: new Date('2024-01-01T00:00:00.000Z'),
        consecutiveFailures: 0,
      });
      const result = buildResult({ status: 'DOWN', statusCode: 500 });

      const next = computeNextState(prev, result);

      expect(next.lastStatus).toBe('DOWN');
      expect(next.lastChangedAt).toEqual(NOW);
      expect(next.consecutiveFailures).toBe(1);
    });

    it('keeps incrementing consecutiveFailures across repeated DOWN checks', () => {
      const prev = buildState({ lastStatus: 'DOWN', consecutiveFailures: 2 });
      const result = buildResult({ status: 'DOWN', statusCode: 500 });

      const next = computeNextState(prev, result);

      expect(next.consecutiveFailures).toBe(3);
      // same status, so the change timestamp is not updated
      expect(next.lastChangedAt).toEqual(prev.lastChangedAt);
    });

    it('resets consecutiveFailures to 0 on recovery', () => {
      const prev = buildState({ lastStatus: 'DOWN', consecutiveFailures: 5 });
      const result = buildResult({ status: 'UP', statusCode: 200 });

      const next = computeNextState(prev, result);

      expect(next.lastStatus).toBe('UP');
      expect(next.consecutiveFailures).toBe(0);
      expect(next.lastChangedAt).toEqual(NOW);
    });

    it('preserves fields the result does not know about, like lastDownAlertDate', () => {
      const prev = buildState({
        lastStatus: 'DOWN',
        lastDownAlertDate: '2024-01-01',
        lastAlertAt: new Date('2024-01-01T00:05:00.000Z'),
      });
      const result = buildResult({ status: 'DOWN', statusCode: 500 });

      const next = computeNextState(prev, result);

      expect(next.lastDownAlertDate).toBe('2024-01-01');
      expect(next.lastAlertAt).toEqual(new Date('2024-01-01T00:05:00.000Z'));
    });

    it('carries over the latest latency, status code and error', () => {
      const prev = buildState({ lastLatencyMs: 10, lastStatusCode: 200 });
      const result = buildResult({
        status: 'DOWN',
        statusCode: 503,
        latencyMs: 999,
        errorMessage: 'boom',
      });

      const next = computeNextState(prev, result);

      expect(next.lastLatencyMs).toBe(999);
      expect(next.lastStatusCode).toBe(503);
      expect(next.lastError).toBe('boom');
    });
  });
});
