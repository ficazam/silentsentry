import { hasItBeenADay } from './day.logic';

describe('hasItBeenADay', () => {
  it('returns the instant exactly 24h before the given date', () => {
    const now = new Date('2024-03-15T10:30:00.000Z');

    const result = hasItBeenADay(now);

    expect(result).toEqual(new Date('2024-03-14T10:30:00.000Z'));
  });

  it('defaults to 24h before the current time when called with no arguments', () => {
    const fixedNow = new Date('2024-06-01T00:00:00.000Z');
    jest.useFakeTimers();
    jest.setSystemTime(fixedNow);

    const result = hasItBeenADay();

    expect(result).toEqual(new Date('2024-05-31T00:00:00.000Z'));

    jest.useRealTimers();
  });

  it('correctly steps back across a month boundary', () => {
    const now = new Date('2024-03-01T00:00:00.000Z');

    const result = hasItBeenADay(now);

    expect(result).toEqual(new Date('2024-02-29T00:00:00.000Z')); // 2024 is a leap year
  });
});
