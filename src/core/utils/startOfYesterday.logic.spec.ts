import { startOfYesterdayInTz } from './startOfYesterday.logic';

describe('startOfYesterdayInTz', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns UTC midnight of the previous calendar day in the given timezone', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-03-15T10:00:00.000Z'));

    const result = startOfYesterdayInTz('UTC');

    expect(result).toEqual(new Date('2024-03-14T00:00:00.000Z'));
  });

  it('uses the timezone-local calendar day, not the UTC one, as "today"', () => {
    // At 01:00 UTC, it is still 21:00 the previous day in
    // America/New_York (UTC-4 under DST), so "yesterday" there is two
    // days before the UTC date.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-03-15T01:00:00.000Z'));

    const result = startOfYesterdayInTz('America/New_York');

    expect(result).toEqual(new Date('2024-03-13T00:00:00.000Z'));
  });

  it('handles a timezone ahead of UTC that has already rolled into tomorrow', () => {
    // At 23:00 UTC on Mar 15, it is already 08:00 Mar 16 in Asia/Tokyo
    // (UTC+9), so "yesterday" there is Mar 15.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-03-15T23:00:00.000Z'));

    const result = startOfYesterdayInTz('Asia/Tokyo');

    expect(result).toEqual(new Date('2024-03-15T00:00:00.000Z'));
  });

  it('steps back across a month boundary', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-03-01T10:00:00.000Z'));

    const result = startOfYesterdayInTz('UTC');

    expect(result).toEqual(new Date('2024-02-29T00:00:00.000Z'));
  });
});
