import { dateKeyInTz } from './dateKeyToTz.logic';

describe('dateKeyInTz', () => {
  it('formats a UTC instant as a YYYY-MM-DD key in UTC', () => {
    const d = new Date('2024-03-15T12:00:00.000Z');

    expect(dateKeyInTz(d, 'UTC')).toBe('2024-03-15');
  });

  it('defaults to the America/Panama timezone when none is given', () => {
    // America/Panama is UTC-5 with no DST, so this stays on the same
    // calendar day as UTC for a midday instant.
    const d = new Date('2024-03-15T12:00:00.000Z');

    expect(dateKeyInTz(d)).toBe('2024-03-15');
  });

  it('rolls over to the next calendar day in a timezone further east', () => {
    // 23:30 UTC is already 08:30 the next day in Asia/Tokyo (UTC+9).
    const d = new Date('2024-03-15T23:30:00.000Z');

    expect(dateKeyInTz(d, 'Asia/Tokyo')).toBe('2024-03-16');
  });

  it('stays on the previous calendar day in a timezone further west', () => {
    // 02:00 UTC on Mar 15 is 19:00 on Mar 14 in America/Los_Angeles
    // (UTC-7 under DST, which is already in effect by this date).
    const d = new Date('2024-03-15T02:00:00.000Z');

    expect(dateKeyInTz(d, 'America/Los_Angeles')).toBe('2024-03-14');
  });

  it('pads single-digit months and days with a leading zero', () => {
    const d = new Date('2024-01-05T00:00:00.000Z');

    expect(dateKeyInTz(d, 'UTC')).toBe('2024-01-05');
  });
});
