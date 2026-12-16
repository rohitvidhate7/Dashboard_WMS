import { IST_TIMEZONE } from '../config/constants.js';

export function toIstDateParts(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));
  const istYear = parts.year;
  const istMonth = `${parts.year}-${parts.month}`;
  const istDate = `${parts.year}-${parts.month}-${parts.day}`;
  const istTime = `${parts.hour}:${parts.minute}`;
  return { istDate, istMonth, istYear, istTime, fullIst: `${istDate} ${parts.hour}:${parts.minute}:${parts.second} IST` };
}

export function formatIstTimestamp(dateInput) {
  if (!dateInput) return null;
  return toIstDateParts(dateInput).fullIst;
}
