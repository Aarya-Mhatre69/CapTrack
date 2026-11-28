const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const Team = require('../models/Team');
const Task = require('../models/Task');
const LogEntry = require('../models/LogEntry');
const Milestone = require('../models/Milestone');
const Submission = require('../models/Submission');
const logAction = require('../utils/auditLog');
const notify = require('../utils/notify');
const s = require('../utils/serialize');
const teamDetails = require('../utils/teamDetail');
const { safeRouter, wrap, fail } = require('../utils/http');
const { authenticate, requireTeam, requireActiveTeam } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const { assertMembersFree, assertMentorAvailable, cleanMembers } = require('../utils/registration');
const { DAY, endOfDay, weekStart } = require('../utils/dates');
const { UPLOAD_DIR } = require('../config');
const storage = require('../utils/storage');

const router = safeRouter();
router.use(authenticate, requireTeam);

// ─── Registration: a rejected team can fix its details and apply again ───────
router.put('/registration', validate(schemas.teamResubmit), async (req, res) => {
  const team = req.auth.doc;
  if (team.status !== 'REJECTED') fail(409, 'Only a rejected registration can be resubmitted');
  const b = req.body;
  const members = cleanMembers(b.members);
  await assertMembersFree([team.rollNumber, ...members.map(m => m.rollNumber)], team._id);
  if (!b.requestedMentorId) fail(422, 'Choose a mentor to send your request to');
  await assertMentorAvailable(b.requestedMentorId);

  Object.assign(team.leader, {
    name: b.leaderName, cgpi: b.leaderCgpi, department: b.leaderDepartment, division: b.leaderDivision.toUpperCase(),
  });
  Object.assign(team, {
    members, type: b.type, remark: b.type, requestedMentorId: b.requestedMentorId,
    mentorId: null, status: 'PENDING', rejectionReason: null, mentorApprovedAt: null,
  });
  await team.save();
  await logAction({
    action: 'TEAM_RESUBMITTED', performedByName: b.leaderName, performedByTeam: team._id,
    targetType: 'team', targetId: team._id, targetName: team.teamUniqueId,
  });
  await notify(b.requestedMentorId, {
    title: 'Team request resubmitted', body: `Team ${team.teamUniqueId} has applied again.`, link: '/mentor/approvals',
  });
  res.json(s.team(team));
});

// Everything below needs an activated team.
router.use(requireActiveTeam);

// One call for the whole workspace: milestones, submissions, logbook and published marks.
router.get('/workspace', async (req, res) => {
  const team = await Team.findById(req.auth.id).populate('mentorId', 'name email department');
  res.json((await teamDetails([team], { publishedOnly: true }))[0]);
});

router.put('/project', validate(schemas.project), async (req, res) => {
  const team = req.auth.doc;
  team.projectTitle = req.body.title;
  team.projectDescription = req.body.description;
  await team.save();
  await logAction({
    action: 'PROJECT_UPDATED', performedByName: req.auth.teamCode, performedByTeam: team._id,
    targetType: 'team', targetId: team._id, targetName: team.teamUniqueId, details: req.body.title,
  });
  res.json({ projectTitle: team.projectTitle, projectDescription: team.projectDescription });
});

// ─── Submissions ─────────────────────────────────────────────────────────────
// Never reuse the uploader's file name or extension.
const newStoredName = () => `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.pdf`;
// Serverless hosts cap the request body at about 4.5 MB.
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || (process.env.VERCEL ? 4 : 10);

const upload = multer({
  storage: storage.useGridFs() ? multer.memoryStorage() : multer.diskStorage({
    destination: (req, file, cb) => fs.mkdir(UPLOAD_DIR, { recursive: true }, err => cb(err, UPLOAD_DIR)),
    filename: (req, file, cb) => cb(null, newStoredName()),
  }),
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'application/pdf' && path.extname(file.originalname).toLowerCase() === '.pdf';
    cb(ok ? null : new Error('Only PDF files are allowed'), ok);
  },
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 5, fields: 10 },
});

const receiveFiles = (req, res, next) => upload.array('files', 5)(req, res, err => {
  if (!err) return next();
  const message = err.code === 'LIMIT_FILE_SIZE' ? `Each file must be ${MAX_UPLOAD_MB} MB or smaller` : err.message;
  return res.status(400).json({ error: message });
});

// The browser-supplied MIME type can be faked, so check the file's own signature.
async function isPdf(file) {
  if (file.buffer) return file.buffer.subarray(0, 5).toString('latin1') === '%PDF-';
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const { buffer } = await handle.read(Buffer.alloc(5), 0, 5, 0);
    return buffer.toString('latin1') === '%PDF-';
  } finally { await handle.close(); }
}

const discard = files => Promise.all((files || []).map(f => (f.filename ? storage.remove(f.filename).catch(() => {}) : null)));

async function createSubmission(req, res) {
  const title = String(req.body.title || '').trim().slice(0, 200);
  const description = String(req.body.description || '').trim().slice(0, 3000);
  const milestoneId = String(req.body.milestoneId || '');
  if (!title) fail(422, 'Title is required');
  if (!/^[a-f\d]{24}$/i.test(milestoneId)) fail(422, 'Select a milestone for this submission');
  if (!req.files?.length) fail(422, 'Attach at least one PDF');

  const milestone = await Milestone.findOne({ _id: milestoneId, teamId: req.auth.id });
  if (!milestone) fail(404, 'Milestone not found for your team');
  if (milestone.status === 'APPROVED') fail(409, 'This milestone is already approved');
  for (const f of req.files) {
    if (!(await isPdf(f))) fail(422, `“${f.originalname}” is not a valid PDF`);
  }
  // Memory uploads are written only after every check has passed.
  for (const f of req.files.filter(x => x.buffer)) {
    f.filename = newStoredName();
    await storage.put(f.filename, f.buffer);
  }

  const latest = await Submission.findOne({ teamId: req.auth.id, milestoneId }).sort({ version: -1 }).select('version');
  const submission = await Submission.create({
    teamId: req.auth.id, milestoneId, title, description,
    version: (latest?.version || 0) + 1,
    isLate: new Date() > endOfDay(milestone.deadline),
    files: req.files.map(f => ({
      // Multer reads names as latin1; restore non-English characters.
      filename: Buffer.from(f.originalname, 'latin1').toString('utf8'),
      storedName: f.filename, mimetype: 'application/pdf', size: f.size,
    })),
  });
  milestone.status = 'SUBMITTED';
  await milestone.save();

  await logAction({
    action: 'SUBMISSION_UPLOADED', performedByName: req.auth.teamCode, performedByTeam: req.auth.id,
    targetType: 'submission', targetId: submission._id, targetName: title,
    details: `Milestone: ${milestone.title}. v${submission.version}${submission.isLate ? ' (late)' : ''}`,
  });
  await notify(req.auth.doc.mentorId, {
    title: `Team ${req.auth.teamCode} submitted v${submission.version}`, body: `${title} for ${milestone.title}`, link: '/mentor/reviews',
  });

  res.status(201).json(s.submission(submission));
}

router.post('/submissions', receiveFiles, wrap(async (req, res) => {
  try {
    await createSubmission(req, res);
  } catch (err) {
    await discard(req.files); // a rejected upload must not stay on disk
    throw err;
  }
}));

// ─── Weekly logbook ──────────────────────────────────────────────────────────
router.put('/logbook', validate(schemas.logEntry), async (req, res) => {
  const { weekOf, workDone, nextPlan, blockers } = req.body;
  const week = weekStart(new Date(`${weekOf}T12:00:00+05:30`));
  const current = weekStart();
  if (Number.isNaN(week.getTime())) fail(422, 'That date is not valid');
  if (week > current) fail(422, 'You cannot log a future week');
  const existing = await LogEntry.findOne({ teamId: req.auth.id, weekStart: week });
  if (existing?.status === 'SIGNED') fail(409, 'Your mentor has signed this week, so it can no longer be edited');
  // Older weeks can only be corrected if the mentor sent them back, so the record is not back-filled later.
  if (current - week > 21 * DAY && existing?.status !== 'RETURNED') fail(422, 'Entries can be added up to three weeks back');

  const entry = existing || new LogEntry({ teamId: req.auth.id, weekStart: week });
  Object.assign(entry, { workDone, nextPlan, blockers, status: 'SUBMITTED' });
  await entry.save();
  await notify(req.auth.doc.mentorId, { title: `Logbook entry from team ${req.auth.teamCode}`, body: workDone, link: '/mentor/logbook' });
  res.json(s.logEntry(entry));
});

// ─── Task board ──────────────────────────────────────────────────────────────
const toDate = v => (v ? new Date(`${v}T12:00:00+05:30`) : null);

router.get('/kanban', async (req, res) => {
  const tasks = await Task.find({ teamId: req.auth.id }).sort({ order: 1, createdAt: 1 });
  res.json(tasks.map(s.task));
});

router.post('/kanban', validate(schemas.taskCreate), async (req, res) => {
  const status = req.body.status || 'TODO';
  const last = await Task.findOne({ teamId: req.auth.id, status }).sort({ order: -1 }).select('order');
  const created = await Task.create({
    ...req.body, status, dueDate: toDate(req.body.dueDate), order: (last?.order ?? -1) + 1,
    teamId: req.auth.id, createdByName: req.auth.name,
  });
  res.status(201).json(s.task(created));
});

// Sets a column's full order in one step; used both to reorder and to move between columns.
router.put('/kanban/reorder', validate(schemas.taskReorder), async (req, res) => {
  const { status, ids } = req.body;
  await Task.bulkWrite(ids.map((id, order) => ({
    updateOne: { filter: { _id: id, teamId: req.auth.id }, update: { $set: { status, order } } },
  })));
  res.json({ ok: true });
});

router.put('/kanban/:id', validate(schemas.taskUpdate), async (req, res) => {
  const update = { ...req.body };
  if ('dueDate' in update) update.dueDate = toDate(update.dueDate);
  const updated = await Task.findOneAndUpdate({ _id: req.params.id, teamId: req.auth.id }, update, { new: true, runValidators: true });
  if (!updated) fail(404, 'Task not found');
  res.json(s.task(updated));
});

router.delete('/kanban/:id', async (req, res) => {
  const removed = await Task.findOneAndDelete({ _id: req.params.id, teamId: req.auth.id });
  if (!removed) fail(404, 'Task not found');
  res.json({ ok: true });
});

module.exports = router;
