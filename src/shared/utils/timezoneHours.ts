export interface LocationTimezoneOption {
  label: string;
  value: string;
}

export const LOCATION_TIMEZONES: LocationTimezoneOption[] = [
  { label: 'New York, USA (America/New_York)', value: 'America/New_York' },
  { label: 'Los Angeles, USA (America/Los_Angeles)', value: 'America/Los_Angeles' },
  { label: 'London, UK (Europe/London)', value: 'Europe/London' },
  { label: 'Berlin, Germany (Europe/Berlin)', value: 'Europe/Berlin' },
  { label: 'Dubai, UAE (Asia/Dubai)', value: 'Asia/Dubai' },
  { label: 'Mumbai / Delhi, India (Asia/Kolkata)', value: 'Asia/Kolkata' },
  { label: 'Tokyo, Japan (Asia/Tokyo)', value: 'Asia/Tokyo' },
  { label: 'Sydney, Australia (Australia/Sydney)', value: 'Australia/Sydney' },
  { label: 'UTC', value: 'UTC' },
];

/**
 * Converts base 9:00 AM - 6:00 PM America/New_York business hours
 * into the selected target IANA timezone.
 */
export function formatBusinessHoursForTimezone(targetTimeZone: string): string {
  try {
    // Base hours: 09:00 to 18:00 America/New_York (UTC-5 in Dec -> 14:00 UTC to 23:00 UTC)
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const d = now.getUTCDate();

    const startUtc = new Date(Date.UTC(y, m, d, 14, 0, 0));
    const endUtc = new Date(Date.UTC(y, m, d, 23, 0, 0));

    const timeFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: targetTimeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    const tzNameFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: targetTimeZone,
      timeZoneName: 'short',
    });

    const tzShort =
      tzNameFmt.formatToParts(startUtc).find((p) => p.type === 'timeZoneName')?.value ??
      targetTimeZone;

    return `Mon–Fri ${timeFmt.format(startUtc)} – ${timeFmt.format(endUtc)} ${tzShort}`;
  } catch {
    return 'Mon–Fri 9:00 AM – 6:00 PM';
  }
}

export function formatCurrentTimeInTimezone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    }).format(new Date());
  } catch {
    return '';
  }
}
