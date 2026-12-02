const DAY = 86_400_000;

/** Local calendar date as YYYY-MM-DD (not UTC, so "today" is your today). */
export function toISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const todayISO = () => toISODate(new Date());

export function addDays(iso, n) {
  const d = parseISO(iso) ?? new Date();
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function addMonths(iso, n) {
  const d = parseISO(iso) ?? new Date();
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return toISODate(d);
}

export function parseISO(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

/** Whole days from `iso` to today (positive = in the past). */
export function daysSince(iso) {
  const d = parseISO(iso);
  if (!d) return null;
  const t = parseISO(todayISO());
  return Math.round((t - d) / DAY);
}

/** Whole days until `iso` (negative = overdue). */
export function daysUntil(iso) {
  const n = daysSince(iso);
  return n === null ? null : -n;
}

const fmtShort = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const fmtLong = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function formatDate(iso, { year = false } = {}) {
  const d = parseISO(iso);
  if (!d) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return (year || !sameYear ? fmtLong : fmtShort).format(d);
}

export function formatTimestamp(ts) {
  if (!ts) return '';
  return fmtTime.format(new Date(ts));
}

export function ageLabel(iso) {
  const n = daysSince(iso);
  if (n === null) return '';
  if (n < 0) return `in ${-n}d`;
  if (n === 0) return 'today';
  if (n === 1) return '1 day';
  return `${n} days`;
}

export function dueLabel(iso) {
  const n = daysUntil(iso);
  if (n === null) return '';
  if (n < -1) return `${-n} days overdue`;
  if (n === -1) return 'Overdue since yesterday';
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  return `Due ${formatDate(iso)}`;
}

/** Monday-based start of week for an ISO date. */
export function weekStart(iso) {
  const d = parseISO(iso);
  if (!d) return null;
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISODate(d);
}
