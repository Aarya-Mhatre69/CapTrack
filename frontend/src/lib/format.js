const TZ = 'Asia/Kolkata';

export const fmtDate = (d, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  (d ? new Date(d).toLocaleDateString('en-IN', { ...options, timeZone: TZ }) : '—');

export const fmtDateTime = d =>
  (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '—');

// YYYY-MM-DD of an instant, as a calendar day in India.
export const istDay = (d = new Date()) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });

export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export const mondayOf = (day = istDay()) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export const daysUntil = d => Math.round((Date.parse(istDay(d)) - Date.parse(istDay())) / 86400000);

export const isOverdue = m => ['PENDING', 'REJECTED'].includes(m.status) && daysUntil(m.deadline) < 0;

export function dueLabel(deadline) {
  const days = daysUntil(deadline);
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days > 1) return `Due in ${days} days`;
  return days === -1 ? '1 day overdue' : `${-days} days overdue`;
}

export function timeAgo(d) {
  const minutes = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return fmtDate(d, { day: 'numeric', month: 'short' });
}

export const total = marks => marks.reduce((a, b) => a + (Number(b) || 0), 0);
export const maxMarks = criteria => criteria.reduce((a, c) => a + c.maxMarks, 0);
export const initials = name => (name || '?').split(/\s+/).filter(w => !/^(dr|mr|mrs|ms|prof)\.?$/i.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// Consecutive weeks with a logbook entry, ending this week or last week.
export function logStreak(entries) {
  const weeks = new Set(entries.map(e => istDay(e.weekStart)));
  let week = mondayOf();
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week)) { streak += 1; week = addDays(week, -7); }
  return streak;
}
