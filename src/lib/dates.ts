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
const weekday = formatter({ weekday: 'long' });
const longDate = formatter({ weekday: 'long', day: 'numeric', month: 'long' });

const toUtc = (date: IsoDate) => new Date(`${date}T00:00:00Z`);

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

/** Monday is 0 and Sunday is 6. */
export const weekdayIndex = (date: IsoDate) =>
  (toUtc(date).getUTCDay() + 6) % 7;

export const formatMonthName = (month: Month) =>
  monthName.format(toUtc(toIsoDate(month, 1)));
export const formatWeekday = (date: IsoDate) => weekday.format(toUtc(date));
export const formatLongDate = (date: IsoDate) => longDate.format(toUtc(date));
