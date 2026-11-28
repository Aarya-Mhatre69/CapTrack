// All academic dates are interpreted in IST, whatever timezone the server runs in.
const OFFSET_MIN = 330;
const OFFSET = '+05:30';
const DAY = 86400000;

const istDay = d => new Date(new Date(d).getTime() + OFFSET_MIN * 60000).toISOString().slice(0, 10);

// A deadline means "any time on that day". Also normalises old records stored as 00:00 UTC.
const endOfDay = d => new Date(`${istDay(d)}T23:59:59.999${OFFSET}`);

// Monday 00:00 IST of the week containing d.
function weekStart(d = new Date()) {
  const day = istDay(d);
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return new Date(new Date(`${day}T00:00:00${OFFSET}`).getTime() - ((dow + 6) % 7) * DAY);
}

// The academic year rolls over in June.
function academicYear(d = new Date()) {
  const [y, m] = istDay(d).split('-').map(Number);
  const start = m >= 6 ? y : y - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

module.exports = { DAY, istDay, endOfDay, weekStart, academicYear };
