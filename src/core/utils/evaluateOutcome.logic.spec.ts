import { evaluateOutcome } from './evaluateOutcome.logic';
import { buildTarget } from './testFixtures';
import { ProbeOutcome } from '../types';

const buildOutcome = (overrides: Partial<ProbeOutcome> = {}): ProbeOutcome => ({
  ok: true,
  statusCode: 200,
  latencyMs: 50,
  error: null,
  ...overrides,
});

describe('evaluateOutcome', () => {
  it('is UP when the probe succeeded with the expected status', () => {
    const target = buildTarget({ expectedStatus: 200 });
    const outcome = buildOutcome({ ok: true, statusCode: 200 });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('UP');
    expect(result.targetId).toBe(target.id);
    expect(result.statusCode).toBe(200);
  });

  it('is DOWN when the probe failed outright', () => {
    const target = buildTarget();
    const outcome = buildOutcome({ ok: false, statusCode: 500 });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('DOWN');
  });

  it('is DOWN when the status code does not match expectedStatus', () => {
    const target = buildTarget({ expectedStatus: 200 });
    const outcome = buildOutcome({ ok: true, statusCode: 500 });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('DOWN');
  });

  it('is STALE when there is no status code at all, even if the probe reported ok:false', () => {
    // Current behaviour: the `statusCode === null` check runs after the
    // `!ok` check and unconditionally overwrites it, so a failed probe
    // with no status code is reported as STALE rather than DOWN.
    const target = buildTarget();
    const outcome = buildOutcome({ ok: false, statusCode: null });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('STALE');
  });

  it('is DEGRADED when UP but the response body is missing the required substring', () => {
    const target = buildTarget({ bodyContains: 'ok' });
    const outcome = buildOutcome({
      ok: true,
      statusCode: 200,
      bodySnippet: 'something else',
    });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('DEGRADED');
  });

  it('stays UP when the response body contains the required substring', () => {
    const target = buildTarget({ bodyContains: 'ok' });
    const outcome = buildOutcome({
      ok: true,
      statusCode: 200,
      bodySnippet: 'all ok here',
    });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('UP');
  });

  it('is DEGRADED when latency exceeds latencyDegradedMs', () => {
    const target = buildTarget({ latencyDegradedMs: 100 });
    const outcome = buildOutcome({ ok: true, statusCode: 200, latencyMs: 250 });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('DEGRADED');
  });

  it('stays UP when latency is within latencyDegradedMs', () => {
    const target = buildTarget({ latencyDegradedMs: 100 });
    const outcome = buildOutcome({ ok: true, statusCode: 200, latencyMs: 50 });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('UP');
  });

  it('is DOWN when the error mentions a timeout and a status code is present', () => {
    const target = buildTarget();
    const outcome = buildOutcome({
      ok: true,
      statusCode: 200,
      error: 'Request Timeout',
    });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('DOWN');
  });

  it('does not apply the timeout override when there is no status code', () => {
    // The timeout check is explicitly gated on `statusCode !== null`, so a
    // timeout error with no status code leaves the earlier STALE verdict.
    const target = buildTarget();
    const outcome = buildOutcome({
      ok: false,
      statusCode: null,
      error: 'connect ETIMEDOUT',
    });

    const result = evaluateOutcome(target, outcome);

    expect(result.status).toBe('STALE');
  });

  it('falls back to the configured timeout when the probe reports no latency', () => {
    const target = buildTarget({ timeoutMs: 7000 });
    const outcome = buildOutcome({ latencyMs: undefined as unknown as number });

    const result = evaluateOutcome(target, outcome);

    expect(result.latencyMs).toBe(7000);
  });

  it('keeps a latency of 0 instead of falling back to the timeout', () => {
    const target = buildTarget({ timeoutMs: 7000 });
    const outcome = buildOutcome({ latencyMs: 0 });

    const result = evaluateOutcome(target, outcome);

    expect(result.latencyMs).toBe(0);
  });

  it('carries the error message and body snippet through to the result meta', () => {
    const target = buildTarget();
    const outcome = buildOutcome({
      ok: false,
      statusCode: 503,
      error: 'service unavailable',
      bodySnippet: 'oops',
    });

    const result = evaluateOutcome(target, outcome);

    expect(result.errorMessage).toBe('service unavailable');
    expect(result.meta).toEqual({ bodySnippet: 'oops' });
  });
});
