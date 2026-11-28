const Team = require('../models/Team');
const User = require('../models/User');
const Milestone = require('../models/Milestone');
const Submission = require('../models/Submission');
const Feedback = require('../models/Feedback');
const LogEntry = require('../models/LogEntry');
const { DAY, endOfDay, weekStart, istDay } = require('./dates');

const countBy = (items, key, keys) => items.reduce(
  (acc, item) => { acc[key(item)] = (acc[key(item)] || 0) + 1; return acc; },
  Object.fromEntries(keys.map(k => [k, 0])),
);

// A milestone is overdue when the team still owes work and the deadline day has ended.
const isOverdue = (m, now) => ['PENDING', 'REJECTED'].includes(m.status) && endOfDay(m.deadline) < now;

async function analytics() {
  const now = new Date();
  const thisWeek = weekStart(now);
  const since = new Date(thisWeek.getTime() - 7 * 7 * DAY);

  const [teams, mentors, milestones, submissions, reviewedIds, logs] = await Promise.all([
    Team.find().select('teamUniqueId leader status mentorId coordinatorActivatedAt createdAt'),
    User.find({ role: 'mentor' }).select('name maxTeams approved disabled'),
    Milestone.find().select('teamId status deadline'),
    Submission.find().select('teamId milestoneId version createdAt'),
    Feedback.distinct('submissionId', { submissionId: { $ne: null } }),
    LogEntry.find({ weekStart: { $gte: since } }).select('teamId weekStart status'),
  ]);

  // Only the newest version of each submission can be waiting for a review.
  const latest = new Map();
  submissions.forEach(x => {
    const key = `${x.teamId}:${x.milestoneId}`;
    if (!latest.has(key) || (x.version || 1) > (latest.get(key).version || 1)) latest.set(key, x);
  });
  const reviewed = new Set(reviewedIds.map(String));
  const pendingReviews = [...latest.values()].filter(x => !reviewed.has(String(x._id))).length;

  const active = teams.filter(t => t.status === 'ACTIVE');
  const loggedThisWeek = new Set(logs.filter(l => l.weekStart >= thisWeek).map(l => String(l.teamId)));
  const recentLogs = new Set(logs.filter(l => l.weekStart >= new Date(thisWeek.getTime() - 14 * DAY)).map(l => String(l.teamId)));

  const needsAttention = active.map(t => {
    const id = String(t._id);
    const overdue = milestones.filter(m => String(m.teamId) === id && isOverdue(m, now)).length;
    const reasons = [];
    if (overdue) reasons.push(`${overdue} overdue milestone${overdue > 1 ? 's' : ''}`);
    // New teams get two weeks before a quiet logbook counts against them.
    if (!recentLogs.has(id) && now - (t.coordinatorActivatedAt || t.createdAt) > 14 * DAY) reasons.push('no logbook entry for 2+ weeks');
    if (!t.mentorId) reasons.push('no mentor');
    return { id: t._id, teamCode: t.teamUniqueId, leaderName: t.leader.name, reasons, score: overdue * 2 + reasons.length };
  }).filter(t => t.reasons.length).sort((a, b) => b.score - a.score).slice(0, 10);

  const weeklyActivity = Array.from({ length: 8 }, (_, i) => {
    const from = new Date(since.getTime() + i * 7 * DAY);
    const to = new Date(from.getTime() + 7 * DAY);
    return {
      week: istDay(from),
      submissions: submissions.filter(x => x.createdAt >= from && x.createdAt < to).length,
      logbook: logs.filter(l => l.weekStart >= from && l.weekStart < to).length,
    };
  });

  return {
    teams: { total: teams.length, ...countBy(teams, t => t.status, ['PENDING', 'MENTOR_APPROVED', 'ACTIVE', 'REJECTED']) },
    milestones: {
      total: milestones.length,
      overdue: milestones.filter(m => isOverdue(m, now)).length,
      ...countBy(milestones, m => m.status, ['PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED']),
    },
    pendingReviews,
    mentorsAwaitingApproval: mentors.filter(m => m.approved === false).length,
    logbook: { loggedThisWeek: active.filter(t => loggedThisWeek.has(String(t._id))).length, activeTeams: active.length },
    mentorLoad: mentors.filter(m => m.approved !== false && !m.disabled).map(m => ({
      id: m._id, name: m.name, max: m.maxTeams,
      count: teams.filter(t => String(t.mentorId) === String(m._id) && ['ACTIVE', 'MENTOR_APPROVED'].includes(t.status)).length,
    })).sort((a, b) => b.count - a.count),
    weeklyActivity,
    needsAttention,
  };
}

module.exports = analytics;
