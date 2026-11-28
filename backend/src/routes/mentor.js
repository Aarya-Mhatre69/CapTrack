const Team = require('../models/Team');
const LogEntry = require('../models/LogEntry');
const Rubric = require('../models/Rubric');
const Evaluation = require('../models/Evaluation');
const Milestone = require('../models/Milestone');
const Submission = require('../models/Submission');
const Feedback = require('../models/Feedback');
const logAction = require('../utils/auditLog');
const notify = require('../utils/notify');
const s = require('../utils/serialize');
const teamDetails = require('../utils/teamDetail');
const loadTeam = require('../utils/access');
const saveEvaluation = require('../utils/evaluations');
const { safeRouter, fail } = require('../utils/http');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');

const router = safeRouter();
router.use(authenticate, requireRole('MENTOR'));

const SUPERVISING = ['ACTIVE', 'MENTOR_APPROVED'];
const supervisedCount = mentorId => Team.countDocuments({ mentorId, status: { $in: SUPERVISING } });

router.get('/pending-teams', async (req, res) => {
  const teams = await Team.find({ requestedMentorId: req.auth.id, status: 'PENDING' }).sort({ createdAt: 1 });
  res.json(teams.map(s.team));
});

router.get('/capacity', async (req, res) => {
  res.json({ used: await supervisedCount(req.auth.id), max: req.auth.doc.maxTeams });
});

const record = (req, team, action, details) => logAction({
  action, performedByName: req.auth.name, performedBy: req.auth.id,
  targetType: 'team', targetId: team._id, targetName: team.teamUniqueId, details,
});

router.post('/approve-team/:id', async (req, res) => {
  if (await supervisedCount(req.auth.id) >= req.auth.doc.maxTeams) {
    fail(409, `You are at your limit of ${req.auth.doc.maxTeams} teams. Ask the coordinator to raise it.`);
  }
  // The status filter makes this atomic: a double click cannot approve twice.
  const team = await Team.findOneAndUpdate(
    { _id: req.params.id, requestedMentorId: req.auth.id, status: 'PENDING' },
    { status: 'MENTOR_APPROVED', mentorId: req.auth.id, mentorApprovedAt: new Date(), rejectionReason: null },
    { new: true },
  );
  if (!team) fail(404, 'This request has already been handled');
  await record(req, team, 'TEAM_MENTOR_APPROVED', 'Forwarded to the coordinator');
  await notify(team._id, { title: 'Your mentor approved your team', body: 'Waiting for coordinator activation.', link: '/student' });
  res.json(s.team(team));
});

router.post('/reject-team/:id', validate(schemas.reason), async (req, res) => {
  const reason = req.body.reason || 'Rejected by mentor';
  const team = await Team.findOneAndUpdate(
    { _id: req.params.id, requestedMentorId: req.auth.id, status: 'PENDING' },
    { status: 'REJECTED', rejectionReason: reason },
    { new: true },
  );
  if (!team) fail(404, 'This request has already been handled');
  await record(req, team, 'TEAM_MENTOR_REJECTED', reason);
  await notify(team._id, { title: 'Your registration needs changes', body: reason, link: '/student' });
  res.json(s.team(team));
});

router.get('/teams', async (req, res) => {
  const teams = await Team.find({ mentorId: req.auth.id, status: { $in: SUPERVISING } }).sort({ teamUniqueId: 1 });
  res.json(await teamDetails(teams));
});

const outcome = approved => (approved === true ? 'approved' : approved === false ? 'asked for changes on' : 'commented on');

// Reviews are append-only: a correction is a new review, so the history stays intact.
router.post('/reviews', validate(schemas.review), async (req, res) => {
  const { comment, approved, submissionId, milestoneId } = req.body;
  const submission = submissionId ? await Submission.findById(submissionId) : null;
  if (submissionId && !submission) fail(404, 'Submission not found');
  const targetId = submission ? submission.milestoneId : milestoneId;
  const milestone = targetId ? await Milestone.findById(targetId) : null;
  if (!submission && !milestone) fail(404, 'Milestone not found');

  const team = await loadTeam(req.auth, submission ? submission.teamId : milestone.teamId);
  if (team.status !== 'ACTIVE') fail(409, 'This team is not active yet');

  // A decision on a submission decides its milestone, so it must be about the newest version.
  if (submission && milestone && approved !== null) {
    const newer = await Submission.exists({
      teamId: submission.teamId, milestoneId: submission.milestoneId, version: { $gt: submission.version || 1 },
    });
    if (newer) fail(409, 'The team has uploaded a newer version. Review that one instead.');
  }

  const feedback = await Feedback.create({
    comment, approved, mentorId: req.auth.id, teamId: team._id,
    submissionId: submission?._id || null, milestoneId: milestone?._id || null,
  });
  if (milestone && approved !== null) {
    milestone.status = approved ? 'APPROVED' : 'REJECTED';
    await milestone.save();
  }

  const subject = submission?.title || milestone.title;
  await logAction({
    action: 'FEEDBACK_POSTED', performedByName: req.auth.name, performedBy: req.auth.id,
    targetType: submission ? 'submission' : 'milestone', targetId: submission?._id || milestone._id, targetName: subject,
    details: `Team ${team.teamUniqueId}: ${outcome(approved)}. “${comment.slice(0, 80)}”`,
  });
  await notify(team._id, { title: `${req.auth.name} ${outcome(approved)} “${subject}”`, body: comment, link: '/student/submissions' });

  await feedback.populate('mentorId', 'name');
  res.status(201).json(s.review(feedback));
});

router.post('/logbook/:id/sign', validate(schemas.logSign), async (req, res) => {
  const entry = await LogEntry.findById(req.params.id);
  if (!entry) fail(404, 'Logbook entry not found');
  const team = await loadTeam(req.auth, entry.teamId);
  if (entry.status !== 'SUBMITTED') fail(409, 'This entry has already been handled');
  const { action, remark } = req.body;
  if (action === 'RETURN' && !remark) fail(422, 'Say what needs to change when returning an entry');

  Object.assign(entry, {
    status: action === 'SIGN' ? 'SIGNED' : 'RETURNED', mentorRemark: remark,
    signedBy: req.auth.id, signedByName: req.auth.name, signedAt: new Date(),
  });
  await entry.save();
  await logAction({
    action: action === 'SIGN' ? 'LOGBOOK_SIGNED' : 'LOGBOOK_RETURNED', performedByName: req.auth.name,
    performedBy: req.auth.id, targetType: 'logbook', targetId: entry._id, targetName: team.teamUniqueId, details: remark || null,
  });
  await notify(team._id, { title: action === 'SIGN' ? 'Logbook week signed' : 'Logbook week returned', body: remark, link: '/student/logbook' });
  res.json(s.logEntry(entry));
});

router.put('/evaluations', validate(schemas.evaluation), async (req, res) => {
  const team = await loadTeam(req.auth, req.body.teamId);
  if (team.status !== 'ACTIVE') fail(409, 'This team is not active yet');
  const rubric = await Rubric.findById(req.body.rubricId);
  if (!rubric) fail(404, 'Rubric not found');
  const existing = await Evaluation.findOne({ rubricId: rubric._id, teamId: team._id });
  if (existing?.published) fail(409, 'These marks are published. Ask the coordinator to reopen them.');
  if (!rubric.open) fail(409, 'Marking is closed for this review');
  const saved = await saveEvaluation({ auth: req.auth, input: req.body, team, rubric, existing });
  res.json(s.evaluation(saved));
});

module.exports = router;
