export const IST_TIMEZONE = 'Asia/Kolkata';

export function formatIstDateTime(utcInput) {
  if (!utcInput) return 'NO DATA AVAILABLE';
  const d = new Date(utcInput);
  if (Number.isNaN(d.getTime())) return 'INVALID TIMESTAMP';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(d)} IST`;
}

export function formatIstTimeOnly(utcInput) {
  if (!utcInput) return '--:--:--';
  const d = new Date(utcInput);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(d);
}

export function formatNumber(val, decimals = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return null;
  }
  return Number(val).toFixed(decimals);
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) {
    return 'NO DATA AVAILABLE';
  }
  const s = Math.max(0, Math.floor(Number(seconds)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${h}h ${m}m ${rem}s`;
}
