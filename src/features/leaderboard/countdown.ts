const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** What is left of the week, for "Ends in …": days and hours, then hours and minutes, then minutes. */
export type Countdown =
  | { unit: "daysHours"; days: number; hours: number }
  | { unit: "hoursMinutes"; hours: number; minutes: number }
  | { unit: "minutes"; minutes: number };

/** The time left until endsAt, in whole minutes rounded up (so it reads "1m" until the very end). */
export function countdown(endsAt: number, now: number): Countdown {
  const minutesLeft = Math.max(0, Math.ceil((endsAt - now) / MINUTE));
  const days = Math.floor(minutesLeft / (DAY / MINUTE));
  const hours = Math.floor((minutesLeft % (DAY / MINUTE)) / 60);
  const minutes = minutesLeft % 60;
  if (days > 0) return { unit: "daysHours", days, hours };
  if (hours > 0) return { unit: "hoursMinutes", hours, minutes };
  return { unit: "minutes", minutes };
}
