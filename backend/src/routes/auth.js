const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Team = require('../models/Team');
const User = require('../models/User');
const Counter = require('../models/Counter');
const logAction = require('../utils/auditLog');
const notify = require('../utils/notify');
const s = require('../utils/serialize');
const { safeRouter, fail } = require('../utils/http');
const { validate, schemas } = require('../middleware/validate');
const { signToken } = require('../middleware/auth');
const { generatePassword, hashPassword } = require('../utils/accounts');
const { assertMembersFree, assertMentorAvailable, cleanMembers } = require('../utils/registration');
const { istDay } = require('../utils/dates');

const router = safeRouter();

// Atomic per-year counter: two teams registering at the same moment can never get the same ID.
async function nextTeamId() {
  const year = istDay(new Date()).slice(0, 4);
  const key = `team-${year}`;
  if (!(await Counter.exists({ _id: key }))) {
    const existing = await Team.find({ teamUniqueId: { $regex: `^${year}` } }).select('teamUniqueId');
    const max = existing.reduce((m, t) => Math.max(m, parseInt(t.teamUniqueId.slice(4), 10) || 0), 0);
    await Counter.updateOne({ _id: key }, { $setOnInsert: { seq: max } }, { upsert: true })
      .catch(err => { if (err.code !== 11000) throw err; });
  }
  const counter = await Counter.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { new: true });
  return `${year}${String(counter.seq).padStart(3, '0')}`;
}

router.post('/register/team', validate(schemas.teamRegister), async (req, res) => {
  const b = req.body;
  if (await Team.exists({ rollNumber: b.leaderRollNumber })) {
    fail(409, 'This leader roll number already has a team. Sign in to it, or ask your coordinator to reset its password.');
  }
  const members = cleanMembers(b.members);
  await assertMembersFree([b.leaderRollNumber, ...members.map(m => m.rollNumber)]);
  if (b.requestedMentorId) await assertMentorAvailable(b.requestedMentorId);

  const teamUniqueId = await nextTeamId();
  const password = generatePassword();
  const team = await Team.create({
    teamUniqueId,
    teamPassword: await hashPassword(password),
    rollNumber: b.leaderRollNumber,
    leader: {
      name: b.leaderName, rollNumber: b.leaderRollNumber, cgpi: b.leaderCgpi,
      department: b.leaderDepartment, division: b.leaderDivision.toUpperCase(),
    },
    members,
    type: b.type,
    remark: b.type,
    requestedMentorId: b.requestedMentorId || null,
    status: 'PENDING',
  });

  await logAction({
    action: 'TEAM_REGISTERED', performedByName: b.leaderName, performedByTeam: team._id,
    targetType: 'team', targetId: team._id, targetName: teamUniqueId, details: `Type: ${b.type}`,
  });
  await notify(b.requestedMentorId, {
    title: 'New team request', body: `Team ${teamUniqueId} (${b.leaderName}) is awaiting your approval.`, link: '/mentor/approvals',
  });

  res.status(201).json({ teamCode: teamUniqueId, password });
});

// Staff accounts see student records, so a mentor stays locked until a coordinator approves them.
router.post('/register/mentor', validate(schemas.mentorRegister), async (req, res) => {
  const { name, email, password, department, expertise } = req.body;
  if (await User.exists({ email })) fail(409, 'Email already registered');
  const user = await User.create({
    name, email, password: await hashPassword(password), role: 'mentor', department, expertise, approved: false,
  });
  await logAction({
    action: 'MENTOR_REGISTERED', performedByName: name, performedBy: user._id,
    targetType: 'user', targetId: user._id, targetName: name,
  });
  const coordinators = await User.find({ role: 'coordinator' }).select('_id');
  await notify(coordinators.map(c => c._id), {
    title: 'Mentor awaiting approval', body: `${name} (${email}) registered as a mentor.`, link: '/coordinator/mentors',
  });
  res.status(201).json({ message: 'Account requested. You can sign in once a coordinator approves it.' });
});

const digest = v => crypto.createHash('sha256').update(String(v)).digest();

router.post('/register/coordinator', validate(schemas.coordinatorRegister), async (req, res) => {
  const { name, email, password, department, institutionKey } = req.body;
  const expected = process.env.INSTITUTION_MASTER_KEY;
  if (!expected || !crypto.timingSafeEqual(digest(institutionKey), digest(expected))) {
    fail(403, 'Invalid Institution Master Key');
  }
  if (await User.exists({ email })) fail(409, 'Email already registered');
  const user = await User.create({ name, email, password: await hashPassword(password), role: 'coordinator', department });
  await logAction({
    action: 'COORDINATOR_REGISTERED', performedByName: name, performedBy: user._id,
    targetType: 'user', targetId: user._id, targetName: name, details: 'Registered with the Institution Master Key',
  });
  res.status(201).json({ message: 'Coordinator account created. You can now sign in.' });
});

router.post('/login/team', validate(schemas.teamLogin), async (req, res) => {
  const team = await Team.findOne({ teamUniqueId: req.body.teamCode })
    .populate('mentorId', 'name email department')
    .populate('requestedMentorId', 'name email department');
  if (!team || !(await bcrypt.compare(req.body.password, team.teamPassword))) fail(401, 'Wrong Team ID or password');
  res.json({ token: signToken('team', team), user: { ...s.team(team), role: 'STUDENT' } });
});

router.post('/login/user', validate(schemas.userLogin), async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) fail(401, 'Wrong email or password');
  if (user.disabled) fail(403, 'This account has been disabled. Contact your coordinator.');
  if (user.approved === false) fail(403, 'Your account is awaiting coordinator approval.');
  res.json({ token: signToken('user', user), user: s.user(user) });
});

// Public, for the registration form's mentor dropdown: names and expertise only.
router.get('/mentors', async (req, res) => {
  const mentors = await User.find({ role: 'mentor', approved: { $ne: false }, disabled: { $ne: true } })
    .select('name department expertise').sort({ name: 1 });
  res.json(mentors.map(m => ({ id: m._id, name: m.name, department: m.department, expertise: m.expertise })));
});

module.exports = router;
