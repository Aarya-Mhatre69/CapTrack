const Team = require('../models/Team');
const User = require('../models/User');
const Milestone = require('../models/Milestone');
const Submission = require('../models/Submission');
const Feedback = require('../models/Feedback');
const Announcement = require('../models/Announcement');
const AuditLog = require('../models/AuditLog');
const Rubric = require('../models/Rubric');
const Evaluation = require('../models/Evaluation');
const logAction = require('../utils/auditLog');
const notify = require('../utils/notify');
const s = require('../utils/serialize');
const analytics = require('../utils/analytics');
const { safeRouter, fail } = require('../utils/http');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const { generatePassword, setPassword } = require('../utils/accounts');
const { loadConfig, phaseResponse } = require('../utils/phase');
const { endOfDay } = require('../utils/dates');

const router = safeRouter();
router.use(authenticate, requireRole('COORDINATOR'));

const record = (req, action, targetType, target, targetName, details) => logAction({
  action, performedByName: req.auth.name, performedBy: req.auth.id,
  targetType, targetId: target?._id, targetName, details,
});

async function findTeam(id) {
  const team = await Team.findById(id);
  if (!team) fail(404, 'Team not found');
  return team;
}

router.get('/overview', async (req, res) => res.json(await analytics()));

// ─── Teams and the approval state machine ────────────────────────────────────
router.get('/teams', async (req, res) => {
  const teams = await Team.find().populate('mentorId requestedMentorId', 'name email department').sort({ createdAt: 1 });
  const milestones = await Milestone.find().select('teamId status');
  const counts = milestones.reduce((map, m) => {
    const c = map[m.teamId] || (map[m.teamId] = { total: 0, approved: 0 });
    c.total += 1;
    if (m.status === 'APPROVED') c.approved += 1;
    return map;
  }, {});
  res.json(teams.map(t => ({ ...s.team(t), milestoneCounts: counts[t._id] || { total: 0, approved: 0 } })));
});

router.get('/pending-teams', async (req, res) => {
  const teams = await Team.find({ status: 'MENTOR_APPROVED' }).populate('mentorId', 'name email department').sort({ mentorApprovedAt: 1 });
  res.json(teams.map(s.team));
});

router.post('/teams/:id/activate', async (req, res) => {
  const team = await Team.findOneAndUpdate(
    { _id: req.params.id, status: 'MENTOR_APPROVED', mentorId: { $ne: null } },
    { status: 'ACTIVE', coordinatorActivatedAt: new Date() },
    { new: true },
  );
  if (!team) fail(409, 'This team is not waiting for activation');
  await record(req, 'TEAM_COORDINATOR_ACTIVATED', 'team', team, team.teamUniqueId);
  await notify(team._id, { title: 'Your team is active', body: 'The full workspace is now open.', link: '/student' });
  await notify(team.mentorId, { title: `Team ${team.teamUniqueId} is now active`, link: '/mentor/teams' });
  res.json(s.team(team));
});

router.post('/teams/:id/reject', validate(schemas.reason), async (req, res) => {
  const reason = req.body.reason || 'Rejected by coordinator';
  const team = await Team.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ['PENDING', 'MENTOR_APPROVED'] } },
    { status: 'REJECTED', rejectionReason: reason, mentorId: null, mentorApprovedAt: null },
    { new: true },
  );
  if (!team) fail(409, 'Only a team that is still being approved can be rejected. Revoke an active team instead.');
  await record(req, 'TEAM_COORDINATOR_REJECTED', 'team', team, team.teamUniqueId, reason);
  await notify(team._id, { title: 'Your registration needs changes', body: reason, link: '/student' });
  res.json(s.team(team));
});

// Sends an active team back through approval. Its work is kept.
router.post('/teams/:id/revoke', validate(schemas.reason), async (req, res) => {
  const team = await findTeam(req.params.id);
  if (team.status !== 'ACTIVE') fail(409, 'Only an active team can be revoked');
  const reason = req.body.reason || 'Revoked by coordinator';
  const mentorId = team.mentorId;
  Object.assign(team, {
    status: 'PENDING', requestedMentorId: mentorId, mentorId: null,
    rejectionReason: reason, mentorApprovedAt: null, coordinatorActivatedAt: null,
  });
  await team.save();
  await record(req, 'TEAM_STATUS_REVOKED', 'team', team, team.teamUniqueId, reason);
  await notify(team._id, { title: 'Your team was sent back for approval', body: reason, link: '/student' });
  await notify(mentorId, { title: `Team ${team.teamUniqueId} needs your approval again`, body: reason, link: '/mentor/approvals' });
  res.json(s.team(team));
});

router.post('/teams/:id/force-assign', validate(schemas.assign), async (req, res) => {
  const team = await findTeam(req.params.id);
  const mentorId = req.body.mentorId || null;
  if (team.status === 'REJECTED') fail(409, 'A rejected team must resubmit before it can be assigned');
  if (team.status === 'ACTIVE' && !mentorId) fail(409, 'An active team must keep a mentor. Choose another one, or revoke the team.');

  let mentor = null;
  if (mentorId) {
    mentor = await User.findOne({ _id: mentorId, role: 'mentor', approved: { $ne: false }, disabled: { $ne: true } });
    if (!mentor) fail(400, 'That mentor is not available');
  }
  const previous = team.mentorId ? await User.findById(team.mentorId).select('name') : null;

  team.requestedMentorId = mentorId;
  if (team.status === 'PENDING') {
    team.mentorId = null; // the new mentor still has to accept
  } else {
    team.mentorId = mentorId;
    if (!mentorId) { team.status = 'PENDING'; team.mentorApprovedAt = null; }
  }
  await team.save();

  await record(req, 'MENTOR_FORCE_REASSIGNED', 'team', team, team.teamUniqueId,
    `From ${previous?.name || 'none'} to ${mentor?.name || 'none'}`);
  await notify(mentorId, {
    title: `Team ${team.teamUniqueId} was assigned to you`,
    link: team.status === 'PENDING' ? '/mentor/approvals' : '/mentor/teams',
  });
  await notify(team._id, { title: mentor ? `${mentor.name} is now your mentor` : 'Your mentor was unassigned', link: '/student' });
  await team.populate('mentorId requestedMentorId', 'name email department');
  res.json(s.team(team));
});

router.post('/teams/:id/reset-password', async (req, res) => {
  const team = await findTeam(req.params.id);
  const password = generatePassword();
  await setPassword(team, 'teamPassword', password);
  await record(req, 'TEAM_PASSWORD_RESET', 'team', team, team.teamUniqueId);
  res.json({ teamCode: team.teamUniqueId, password });
});

// ─── Mentors ─────────────────────────────────────────────────────────────────
router.get('/mentors', async (req, res) => {
  const [mentors, teams] = await Promise.all([
    User.find({ role: 'mentor' }).select('-password').sort({ name: 1 }),
    Team.find({ mentorId: { $ne: null }, status: { $in: ['ACTIVE', 'MENTOR_APPROVED'] } }).select('mentorId'),
  ]);
  const load = teams.reduce((map, t) => ({ ...map, [t.mentorId]: (map[t.mentorId] || 0) + 1 }), {});
  res.json(mentors.map(m => ({
    ...s.user(m), approved: m.approved !== false, disabled: !!m.disabled,
    maxTeams: m.maxTeams, assignedTeams: load[m._id] || 0,
  })));
});

async function findMentor(id) {
  const mentor = await User.findOne({ _id: id, role: 'mentor' });
  if (!mentor) fail(404, 'Mentor not found');
  return mentor;
}

router.put('/mentors/:id', validate(schemas.mentorSettings), async (req, res) => {
  const mentor = await findMentor(req.params.id);
  Object.assign(mentor, req.body);
  if (req.body.disabled) mentor.tokenVersion += 1;
  await mentor.save();
  await record(req, 'MENTOR_UPDATED', 'user', mentor, mentor.name, JSON.stringify(req.body));
  res.json({ ok: true });
});

router.post('/mentors/:id/reset-password', async (req, res) => {
  const mentor = await findMentor(req.params.id);
  const password = generatePassword();
  await setPassword(mentor, 'password', password);
  await record(req, 'MENTOR_PASSWORD_RESET', 'user', mentor, mentor.name);
  res.json({ email: mentor.email, password });
});

// ─── Milestones ──────────────────────────────────────────────────────────────
router.get('/milestones', async (req, res) => {
  const milestones = await Milestone.find()
    .populate({ path: 'teamId', select: 'teamUniqueId leader mentorId', populate: { path: 'mentorId', select: 'name' } })
    .sort({ deadline: 1 });
  res.json(milestones.map(m => ({
    ...s.milestone(m),
    team: m.teamId ? { id: m.teamId._id, teamCode: m.teamId.teamUniqueId, leaderName: m.teamId.leader.name, mentorName: m.teamId.mentorId?.name || null } : null,
  })));
});

const longDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function parseDeadline(value) {
  const d = new Date(`${value}T12:00:00+05:30`);
  if (Number.isNaN(d.getTime())) fail(422, 'That deadline is not a valid date');
  return endOfDay(d);
}

router.post('/milestones', validate(schemas.milestoneCreate), async (req, res) => {
  const { title, description, deadline, teamIds } = req.body;
  const due = parseDeadline(deadline);
  const valid = await Team.countDocuments({ _id: { $in: teamIds }, status: 'ACTIVE' });
  if (valid !== teamIds.length) fail(422, 'Milestones can only be set for active teams');

  const created = await Milestone.insertMany(teamIds.map(teamId => ({ title, description, deadline: due, teamId, setBy: req.auth.id })));
  await record(req, 'MILESTONE_CREATED', 'milestone', created[0], title, `For ${teamIds.length} team(s), due ${deadline}`);
  await notify(teamIds, { title: `New milestone: ${title}`, body: `Due ${longDate(due)}`, link: '/student/calendar' });
  res.status(201).json(created.map(m => s.milestone(m)));
});

router.put('/milestones/:id', validate(schemas.milestoneUpdate), async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) fail(404, 'Milestone not found');
  const { deadline, ...rest } = req.body;
  Object.assign(milestone, rest);
  if (deadline) milestone.deadline = parseDeadline(deadline);
  await milestone.save();
  await record(req, deadline ? 'DEADLINE_CHANGED' : 'MILESTONE_UPDATED', 'milestone', milestone, milestone.title, JSON.stringify(req.body));
  if (deadline) {
    await notify(milestone.teamId, { title: `Deadline changed: ${milestone.title}`, body: `Now due ${longDate(milestone.deadline)}`, link: '/student/calendar' });
  }
  res.json(s.milestone(milestone));
});

router.delete('/milestones/:id', async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) fail(404, 'Milestone not found');
  // Work already recorded against a milestone is part of the academic record.
  const hasWork = await Submission.exists({ milestoneId: milestone._id }) || await Feedback.exists({ milestoneId: milestone._id });
  if (hasWork) fail(409, 'This milestone has submissions or feedback, so it cannot be deleted');
  await milestone.deleteOne();
  await record(req, 'MILESTONE_DELETED', 'milestone', milestone, milestone.title);
  res.json({ ok: true });
});

// ─── Announcements and phase ─────────────────────────────────────────────────
router.post('/announcements', validate(schemas.announcement), async (req, res) => {
  const a = await Announcement.create({ ...req.body, postedBy: req.auth.id });
  await a.populate('postedBy', 'name');
  await record(req, 'ANNOUNCEMENT_CREATED', 'announcement', a, a.title, `Priority: ${a.priority}`);
  res.status(201).json(s.announcement(a));
});

router.delete('/announcements/:id', async (req, res) => {
  const a = await Announcement.findByIdAndDelete(req.params.id);
  if (!a) fail(404, 'Announcement not found');
  await record(req, 'ANNOUNCEMENT_DELETED', 'announcement', a, a.title);
  res.json({ ok: true });
});

router.put('/phase', validate(schemas.phase), async (req, res) => {
  const config = await loadConfig();
  const previous = config.currentPhase;
  config.currentPhase = req.body.currentPhase;
  config.updatedBy = req.auth.id;
  await config.save();
  await record(req, 'PHASE_CHANGED', 'phase', null, null, `From ${previous} to ${config.currentPhase}`);
  res.json(phaseResponse(config));
});

// ─── Review rubrics and marks ────────────────────────────────────────────────
router.post('/rubrics', validate(schemas.rubric), async (req, res) => {
  const rubric = await Rubric.create(req.body);
  await record(req, 'RUBRIC_CREATED', 'rubric', rubric, rubric.name);
  res.status(201).json(s.rubric(rubric));
});

router.put('/rubrics/:id', validate(schemas.rubric), async (req, res) => {
  const rubric = await Rubric.findById(req.params.id);
  if (!rubric) fail(404, 'Rubric not found');
  // Existing evaluations keep their own snapshot of the criteria.
  Object.assign(rubric, req.body);
  await rubric.save();
  await record(req, 'RUBRIC_UPDATED', 'rubric', rubric, rubric.name, rubric.open ? 'Marking open' : 'Marking closed');
  res.json(s.rubric(rubric));
});

router.delete('/rubrics/:id', async (req, res) => {
  if (await Evaluation.exists({ rubricId: req.params.id })) fail(409, 'Marks exist for this review. Close marking instead of deleting it.');
  const rubric = await Rubric.findByIdAndDelete(req.params.id);
  if (!rubric) fail(404, 'Rubric not found');
  await record(req, 'RUBRIC_DELETED', 'rubric', rubric, rubric.name);
  res.json({ ok: true });
});

router.get('/evaluations', async (req, res) => {
  const list = await Evaluation.find().populate('teamId', 'teamUniqueId leader').sort({ updatedAt: -1 });
  res.json(list.filter(e => e.teamId).map(e => ({
    ...s.evaluation(e), teamId: e.teamId._id, teamCode: e.teamId.teamUniqueId, leaderName: e.teamId.leader.name,
  })));
});

router.post('/evaluations/:id/reopen', async (req, res) => {
  const evaluation = await Evaluation.findById(req.params.id);
  if (!evaluation) fail(404, 'Evaluation not found');
  evaluation.published = false;
  await evaluation.save();
  const team = await findTeam(evaluation.teamId);
  await record(req, 'MARKS_REOPENED', 'evaluation', evaluation, team.teamUniqueId, evaluation.rubricName);
  await notify(team.mentorId, { title: `Marks reopened: ${evaluation.rubricName}`, body: `Team ${team.teamUniqueId}`, link: '/mentor/marks' });
  res.json(s.evaluation(evaluation));
});

// ─── Audit log ───────────────────────────────────────────────────────────────
router.get('/audit-log', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const q = String(req.query.q || '').trim().slice(0, 100);
  const pattern = q && new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const filter = pattern ? { $or: ['action', 'performedByName', 'targetName', 'details'].map(f => ({ [f]: pattern })) } : {};

  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(filter),
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
  ]);
  res.json({
    data: logs.map(l => ({
      id: l._id, action: l.action, performedByName: l.performedByName, targetType: l.targetType,
      targetName: l.targetName, details: l.details, createdAt: l.createdAt,
    })),
    total, page, totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

module.exports = router;
