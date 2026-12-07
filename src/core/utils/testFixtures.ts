import { MonitoredTarget, TargetState } from '../types';

/**
 * Shared test builders for the alert-policy unit tests.
 *
 * NOT a test suite itself (no `.spec.ts` suffix), so Jest's
 * `testRegex` will not collect this file as a suite.
 */

export const buildTarget = (
  overrides: Partial<MonitoredTarget> = {},
): MonitoredTarget => ({
  id: 't1',
  name: 'Target 1',
  type: 'HTTP',
  url: 'https://example.com/health',
  interval: 60,
  method: 'GET',
  timeoutMs: 5000,
  expectedStatus: 200,
  enabled: true,
  ...overrides,
});

export const buildState = (
  overrides: Partial<TargetState> = {},
): TargetState => ({
  targetId: 't1',
  lastStatus: 'UP',
  lastChangedAt: new Date('2024-01-01T00:00:00.000Z'),
  lastCheckedAt: new Date('2024-01-01T00:00:00.000Z'),
  lastLatencyMs: 100,
  lastStatusCode: 200,
  lastError: null,
  lastDownAlertDate: null,
  consecutiveFailures: 0,
  lastAlertAt: null,
  updatedAt: new Date('2024-01-01T00:00:00.000Z'),
  ...overrides,
});
