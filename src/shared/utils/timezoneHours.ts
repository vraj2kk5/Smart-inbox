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
 * Formats standard 9:00 AM - 6:00 PM local business hours
 * with the short timezone label for the selected location.
 */
export function formatBusinessHoursForTimezone(targetTimeZone: string): string {
  try {
    const now = new Date();
    const tzNameFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: targetTimeZone,
      timeZoneName: 'short',
    });

    const tzShort =
      tzNameFmt.formatToParts(now).find((p) => p.type === 'timeZoneName')?.value ??
      targetTimeZone;

    return `Mon–Fri 9:00 AM – 6:00 PM ${tzShort}`;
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
