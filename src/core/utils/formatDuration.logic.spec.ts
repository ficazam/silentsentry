import { formatDuration } from './formatDuration.logic';

describe('formatDuration', () => {
  it('formats sub-minute durations as seconds', () => {
    expect(formatDuration(45_000)).toBe('45s');
  });

  it('formats zero as 0s', () => {
    expect(formatDuration(0)).toBe('0s');
  });

  it('clamps negative durations to 0s', () => {
    expect(formatDuration(-5_000)).toBe('0s');
  });

  it('floors partial seconds', () => {
    expect(formatDuration(59_999)).toBe('59s');
  });

  it('formats minutes and seconds once a full minute has passed', () => {
    expect(formatDuration(90_000)).toBe('1m 30s');
  });

  it('formats an exact minute with 0 seconds', () => {
    expect(formatDuration(60_000)).toBe('1m 0s');
  });

  it('formats hours and minutes once a full hour has passed, dropping seconds', () => {
    expect(formatDuration(3_661_000)).toBe('1h 1m');
  });

  it('formats an exact hour with 0 minutes', () => {
    expect(formatDuration(3_600_000)).toBe('1h 0m');
  });

  it('handles multi-hour durations', () => {
    expect(formatDuration(2 * 3_600_000 + 15 * 60_000)).toBe('2h 15m');
  });
});
