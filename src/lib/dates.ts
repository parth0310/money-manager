/** Calendar dates are plain "YYYY-MM-DD" text, so time zones cannot shift them. */
export type IsoDate = string;

export interface Month {
  year: number;
  /** 1 to 12 */
  month: number;
}

const berlinDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function formatter(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
}

const monthName = formatter({ month: 'long' });
const shortMonthName = formatter({ month: 'short' });
const mediumDate = formatter({
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const weekday = formatter({ weekday: 'long' });
const shortDate = formatter({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const longDate = formatter({ weekday: 'long', day: 'numeric', month: 'long' });

/** Midnight in UTC, so that no time zone can move it to another day. */
export const toUtc = (date: IsoDate) => new Date(`${date}T00:00:00Z`);

export function todayInBerlin(now = new Date()): IsoDate {
  const parts = berlinDate.formatToParts(now);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function toIsoDate({ year, month }: Month, day: number): IsoDate {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const monthOf = (date: IsoDate): Month => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
});

export const dayOf = (date: IsoDate) => Number(date.slice(8, 10));

export function addMonths({ year, month }: Month, count: number): Month {
  const index = year * 12 + (month - 1) + count;
  return {
    year: Math.floor(index / 12),
    month: (((index % 12) + 12) % 12) + 1,
  };
}

export const daysInMonth = ({ year, month }: Month) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

export function addDays(date: IsoDate, count: number): IsoDate {
  const result = toUtc(date);
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
}

/** Moves by whole months. 31 January plus one month is the last of February. */
export function shiftMonths(date: IsoDate, count: number): IsoDate {
  const month = addMonths(monthOf(date), count);
  return toIsoDate(month, Math.min(dayOf(date), daysInMonth(month)));
}

/** Monday is 0 and Sunday is 6. */
export const weekdayIndex = (date: IsoDate) =>
  (toUtc(date).getUTCDay() + 6) % 7;

export const formatMonthName = (month: Month) =>
  monthName.format(toUtc(toIsoDate(month, 1)));
export const formatWeekday = (date: IsoDate) => weekday.format(toUtc(date));
export const formatShortDate = (date: IsoDate) => shortDate.format(toUtc(date));
export const formatLongDate = (date: IsoDate) => longDate.format(toUtc(date));
export const formatShortMonth = (month: Month) =>
  shortMonthName.format(toUtc(toIsoDate(month, 1)));
export const formatMediumDate = (date: IsoDate) =>
  mediumDate.format(toUtc(date));

const berlinTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  minute: '2-digit',
});

/** "29 Dec 2026, 13:05" in German time, the same in every browser. */
export function formatMoment(time: number | string): string {
  const moment = new Date(time);
  return `${formatMediumDate(todayInBerlin(moment))}, ${berlinTime.format(moment)}`;
}

/** "21 – 27 Dec 2026" within one month, otherwise both dates in full. */
export function formatRange(from: IsoDate, to: IsoDate): string {
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${dayOf(from)} – ${formatMediumDate(to)}`
    : `${formatMediumDate(from)} – ${formatMediumDate(to)}`;
}
