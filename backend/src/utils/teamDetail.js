const LogEntry = require('../models/LogEntry');
const Evaluation = require('../models/Evaluation');
const { workFor, groupBy } = require('./queries');
const s = require('./serialize');

// Each team with everything recorded against it. `publishedOnly` hides draft marks from students.
async function teamDetails(teams, { publishedOnly = false } = {}) {
  const ids = teams.map(t => t._id);
  const [work, logs, evals] = await Promise.all([
    workFor(ids),
    LogEntry.find({ teamId: { $in: ids } }).sort({ weekStart: -1 }),
    Evaluation.find({ teamId: { $in: ids }, ...(publishedOnly && { published: true }) }).sort({ createdAt: 1 }),
  ]);
  const maps = [work.milestones, work.submissions, logs.map(s.logEntry), evals.map(s.evaluation)]
    .map(list => groupBy(list, x => x.teamId));
  return teams.map(t => {
    const [milestones, submissions, logbook, evaluations] = maps.map(m => m.get(String(t._id)) || []);
    return { ...s.team(t), milestones, submissions, logbook, evaluations };
  });
}

module.exports = teamDetails;
