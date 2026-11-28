const Feedback = require('../models/Feedback');
const Submission = require('../models/Submission');
const Milestone = require('../models/Milestone');
const s = require('./serialize');

const groupBy = (items, key) => items.reduce((map, item) => {
  const k = String(key(item));
  if (!map.has(k)) map.set(k, []);
  map.get(k).push(item);
  return map;
}, new Map());

// Milestones and submissions (each with its reviews) for a set of teams.
async function workFor(teamIds) {
  const [milestones, submissions] = await Promise.all([
    Milestone.find({ teamId: { $in: teamIds } }).sort({ deadline: 1 }),
    Submission.find({ teamId: { $in: teamIds } }).populate('milestoneId', 'title').sort({ createdAt: -1 }),
  ]);
  // Match through the submission and milestone too: older feedback records may lack teamId.
  const feedback = await Feedback.find({
    $or: [
      { teamId: { $in: teamIds } },
      { submissionId: { $in: submissions.map(x => x._id) } },
      { milestoneId: { $in: milestones.map(x => x._id) } },
    ],
  }).populate('mentorId', 'name').sort({ createdAt: -1 });

  const bySubmission = groupBy(feedback.filter(f => f.submissionId), f => f.submissionId);
  // A review of a submission is listed once, under the submission.
  const byMilestone = groupBy(feedback.filter(f => f.milestoneId && !f.submissionId), f => f.milestoneId);

  return {
    milestones: milestones.map(m => s.milestone(m, (byMilestone.get(String(m._id)) || []).map(s.review))),
    submissions: submissions.map(x => s.submission(x, (bySubmission.get(String(x._id)) || []).map(s.review))),
  };
}

module.exports = { workFor, groupBy };
