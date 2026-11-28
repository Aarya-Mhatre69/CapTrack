// Routes used by more than one role. Access to a team's records is decided in one place: loadTeam().
// Authentication is applied per route, so unknown /api paths still fall through to a 404.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const Team = require('../models/Team');
const User = require('../models/User');
const Task = require('../models/Task');
const Rubric = require('../models/Rubric');
const Comment = require('../models/Comment');
const Submission = require('../models/Submission');
const Announcement = require('../models/Announcement');
const Notification = require('../models/Notification');
const logAction = require('../utils/auditLog');
const notify = require('../utils/notify');
const s = require('../utils/serialize');
const teamDetails = require('../utils/teamDetail');
const loadTeam = require('../utils/access');
const { safeRouter, fail } = require('../utils/http');
const { authenticate, signToken, requireRole } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const { setPassword } = require('../utils/accounts');
const { loadConfig, phaseResponse } = require('../utils/phase');
const { academicYear } = require('../utils/dates');
const { UPLOAD_DIR } = require('../config');

const router = safeRouter();

// Current account, read fresh: approval and revocation show up without signing in again.
router.get('/me', authenticate, async (req, res) => {
  if (req.auth.type === 'user') return res.json({ ...s.user(req.auth.doc), academicYear: academicYear() });
  const team = await Team.findById(req.auth.id)
    .populate('mentorId', 'name email department')
    .populate('requestedMentorId', 'name email department');
  return res.json({ ...s.team(team), role: 'STUDENT', academicYear: academicYear() });
});

router.put('/me/password', authenticate, validate(schemas.changePassword), async (req, res) => {
  const { doc, type } = req.auth;
  const field = type === 'team' ? 'teamPassword' : 'password';
  if (!(await bcrypt.compare(req.body.currentPassword, doc[field]))) fail(400, 'Current password is wrong');
  await setPassword(doc, field, req.body.newPassword);
  await logAction({
    action: 'PASSWORD_CHANGED', performedByName: req.auth.name,
    ...(type === 'team' ? { performedByTeam: doc._id, targetType: 'team' } : { performedBy: doc._id, targetType: 'user' }),
    targetId: doc._id,
  });
  res.json({ token: signToken(type, doc) });
});

router.get('/announcements', authenticate, async (req, res) => {
  const list = await Announcement.find().populate('postedBy', 'name').sort({ createdAt: -1 }).limit(100);
  res.json(list.map(s.announcement));
});

router.get('/phase', authenticate, async (req, res) => res.json(phaseResponse(await loadConfig())));

router.get('/rubrics', authenticate, async (req, res) => {
  const list = await Rubric.find().sort({ createdAt: 1 });
  res.json(list.map(s.rubric));
});

router.get('/notifications', authenticate, async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ recipient: req.auth.id }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ recipient: req.auth.id, readAt: null }),
  ]);
  res.json({
    unread,
    items: items.map(n => ({ id: n._id, title: n.title, body: n.body, link: n.link, read: !!n.readAt, createdAt: n.createdAt })),
  });
});

router.post('/notifications/read', authenticate, async (req, res) => {
  await Notification.updateMany({ recipient: req.auth.id, readAt: null }, { readAt: new Date() });
  res.json({ unread: 0 });
});

router.get('/teams/:teamId', authenticate, requireRole('MENTOR', 'COORDINATOR'), async (req, res) => {
  const team = await loadTeam(req.auth, req.params.teamId);
  await team.populate('mentorId', 'name email department');
  res.json((await teamDetails([team]))[0]);
});

router.get('/teams/:teamId/kanban', authenticate, async (req, res) => {
  await loadTeam(req.auth, req.params.teamId);
  const tasks = await Task.find({ teamId: req.params.teamId }).sort({ order: 1, createdAt: 1 });
  res.json(tasks.map(s.task));
});

async function loadSubmission(auth, id) {
  const submission = await Submission.findById(id);
  if (!submission) fail(404, 'Submission not found');
  const team = await loadTeam(auth, submission.teamId);
  return { submission, team };
}

// Reports are private: only the team, its mentor and coordinators can fetch them, always as a download.
router.get('/submissions/:id/files/:index', authenticate, async (req, res) => {
  const { submission } = await loadSubmission(req.auth, req.params.id);
  const file = submission.files[Number(req.params.index)];
  if (!file?.storedName) fail(404, 'File not found');
  const fullPath = path.join(UPLOAD_DIR, path.basename(file.storedName));
  if (!fs.existsSync(fullPath)) fail(404, 'This file is no longer on the server');
  res.attachment(file.filename);
  res.set({ 'Content-Type': 'application/pdf', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(fullPath).on('error', () => res.destroy()).pipe(res);
});

router.get('/submissions/:id/comments', authenticate, async (req, res) => {
  await loadSubmission(req.auth, req.params.id);
  const comments = await Comment.find({ submissionId: req.params.id }).sort({ createdAt: 1 });
  res.json(comments.map(s.comment));
});

router.post('/submissions/:id/comments', authenticate, validate(schemas.comment), async (req, res) => {
  const { submission, team } = await loadSubmission(req.auth, req.params.id);
  const authorType = req.auth.role === 'STUDENT' ? 'team' : req.auth.role.toLowerCase();
  const created = await Comment.create({
    submissionId: submission._id, authorId: req.auth.id, authorType, authorName: req.auth.name, body: req.body.body,
  });

  const message = { title: `${req.auth.name} commented on “${submission.title}”`, body: req.body.body };
  if (authorType !== 'team') await notify(team._id, { ...message, link: '/student/submissions' });
  if (authorType !== 'mentor') await notify(team.mentorId, { ...message, link: '/mentor/reviews' });
  if (authorType !== 'coordinator') {
    // Coordinators are only notified about threads they have already joined.
    const joined = await Comment.distinct('authorId', { submissionId: submission._id, authorType: 'coordinator' });
    const stillStaff = await User.find({ _id: { $in: joined }, role: 'coordinator' }).select('_id');
    await notify(stillStaff.map(u => u._id), { ...message, link: `/coordinator/teams/${team._id}` });
  }
  res.status(201).json(s.comment(created));
});

module.exports = router;
