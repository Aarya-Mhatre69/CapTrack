const Evaluation = require('../models/Evaluation');
const logAction = require('./auditLog');
const notify = require('./notify');
const { fail } = require('./http');

// Marks are checked against the rubric snapshot, never against what the client says the maximum is.
function checkScores(scores, criteria, team) {
  const roster = new Set([team.leader, ...team.members].map(m => `${m.rollNumber}|${m.name}`));
  const seen = new Set();
  for (const row of scores) {
    const key = `${row.rollNumber}|${row.name}`;
    if (!roster.has(key) || seen.has(key)) fail(422, `${row.name} is not a unique member of this team`);
    seen.add(key);
    if (row.marks.length !== criteria.length) fail(422, `Enter all marks for ${row.name}`);
    row.marks.forEach((mark, i) => {
      if (mark > criteria[i].maxMarks) fail(422, `${criteria[i].name} is out of ${criteria[i].maxMarks} (${row.name})`);
    });
  }
  if (seen.size !== roster.size) fail(422, 'Enter marks for every team member');
}

async function saveEvaluation({ auth, input, team, rubric, existing }) {
  const criteria = existing?.criteria?.length ? existing.criteria : rubric.criteria;
  const { scores, remarks, published } = input;
  checkScores(scores, criteria, team);

  const evaluation = existing || new Evaluation({ rubricId: rubric._id, teamId: team._id });
  Object.assign(evaluation, {
    rubricName: rubric.name, criteria, scores, remarks, published,
    evaluatorId: auth.id, evaluatorName: auth.name,
  });
  await evaluation.save();

  const totals = scores.map(r => `${r.name}: ${r.marks.reduce((a, b) => a + b, 0)}`).join(', ');
  await logAction({
    action: published ? 'MARKS_PUBLISHED' : 'MARKS_SAVED', performedByName: auth.name, performedBy: auth.id,
    targetType: 'evaluation', targetId: evaluation._id, targetName: team.teamUniqueId, details: `${rubric.name}. ${totals}`,
  });
  if (published) await notify(team._id, { title: `Marks published: ${rubric.name}`, link: '/student/marks' });
  return evaluation;
}

module.exports = saveEvaluation;
