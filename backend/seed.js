// Demo data for local development or a throwaway public demo. It ERASES the database it points at.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const PDFDocument = require('pdfkit');

const User = require('./src/models/User');
const Team = require('./src/models/Team');
const Milestone = require('./src/models/Milestone');
const Submission = require('./src/models/Submission');
const Feedback = require('./src/models/Feedback');
const Comment = require('./src/models/Comment');
const Announcement = require('./src/models/Announcement');
const Rubric = require('./src/models/Rubric');
const Evaluation = require('./src/models/Evaluation');
const LogEntry = require('./src/models/LogEntry');
const Task = require('./src/models/Task');
const Notification = require('./src/models/Notification');
const AuditLog = require('./src/models/AuditLog');
const storage = require('./src/utils/storage');
const { loadConfig } = require('./src/utils/phase');
const { endOfDay, weekStart, DAY } = require('./src/utils/dates');
const data = require('./seed-data');

const PASSWORD = 'Demo@1234'; // public on purpose: demo data only
const NOW = Date.now();
const deadlineIn = days => endOfDay(new Date(NOW + days * DAY));
const ago = (days, hours = 0) => new Date(NOW - days * DAY - hours * 3600000);
const past = date => new Date(Math.min(date.getTime(), NOW - 3600000));
const stamp = date => ({ createdAt: date, updatedAt: date });
const oid = () => new mongoose.Types.ObjectId();
const pick = (list, i) => list[i % list.length];

function assertSafeTarget(uri = '') {
  const local = /^mongodb:\/\/([^@/]*@)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|\?|$)/.test(uri);
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed: NODE_ENV is production.');
  if (!local && !process.argv.includes('--wipe-remote-database')) {
    throw new Error('Refusing to seed: MONGODB_URI is not a local database, and seeding deletes every record.\n'
      + 'If this really is a disposable database, run: npm run seed -- --wipe-remote-database');
  }
  return local;
}

// Even when forced, a remote database must be named as a demo. An address without a database name
// points at the default one, which is where real records usually are.
function assertDemoName(local, name) {
  if (!local && !/demo/i.test(name)) {
    throw new Error(`Refusing to erase the remote database "${name}": its name must contain "demo".\n`
      + 'Add a name to MONGODB_URI, for example ...mongodb.net/captrack_demo?...');
  }
}

const samplePdf = (title, team) => new Promise(resolve => {
  const doc = new PDFDocument({ size: 'A4', margin: 60 });
  const chunks = [];
  doc.on('data', c => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks)));
  doc.fontSize(20).text(title).moveDown()
    .fontSize(12).text(`Team ${team.teamUniqueId}: ${team.projectTitle}`).moveDown()
    .text('This is a sample document generated for the CapTrack demo.');
  doc.end();
});

// Days until each of the four deadlines, and each milestone's state, for a team's progress level.
const PLANS = {
  showcase: [[-49, -28, 6, 52], ['APPROVED', 'APPROVED', 'REJECTED', 'PENDING']],
  strong: [[-45, -21, 4, 55], ['APPROVED', 'APPROVED', 'SUBMITTED', 'PENDING']],
  steady: [[-40, -3, 18, 58], ['APPROVED', 'SUBMITTED', 'PENDING', 'PENDING']],
  changes: [[-42, -9, 20, 60], ['APPROVED', 'REJECTED', 'PENDING', 'PENDING']],
  behind: [[-38, -11, 16, 56], ['APPROVED', 'PENDING', 'PENDING', 'PENDING']],
  new: [[8, 26, 45, 80], ['PENDING', 'PENDING', 'PENDING', 'PENDING']],
};

async function main() {
  const local = assertSafeTarget(process.env.MONGODB_URI);
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');
  assertDemoName(local, mongoose.connection.name);
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map(m => m.syncIndexes()));

  const hash = await bcrypt.hash(PASSWORD, 10);
  const coordinator = await User.create({ name: 'Dr. Priya Sharma', email: 'coordinator@demo.edu', password: hash, role: 'coordinator', department: 'Computer Engineering' });
  const toUser = ([name, email, department, expertise], approved) => ({ name, email, department, expertise, approved, password: hash, role: 'mentor' });
  const mentors = await User.insertMany(data.mentors.map(m => toUser(m, true)));
  await User.insertMany(data.newMentors.map(m => toUser(m, false)));

  const rows = { milestones: [], submissions: [], feedback: [], comments: [], logs: [], tasks: [], evaluations: [], audit: [] };
  const audit = (when, action, by, targetType, targetName, details = null) => rows.audit.push({
    action, performedByName: by, targetType, targetName, details, ...stamp(past(when)),
  });

  let roll = 1023214;
  let code = 0;
  const makeTeam = async (names, fields) => {
    code += 1;
    const people = names.map((name, i) => ({ name, rollNumber: String(roll++), cgpi: Number((7.2 + ((code * 3 + i * 5) % 24) / 10).toFixed(1)), division: pick(['A', 'B', 'C'], code) }));
    const registered = ago(75 - code);
    const [team] = await Team.insertMany([{
      teamUniqueId: `2026${String(code).padStart(3, '0')}`,
      teamPassword: hash,
      rollNumber: people[0].rollNumber,
      leader: { ...people[0], department: 'Computer Engineering' },
      members: people.slice(1),
      type: code % 7 === 0 ? 'External' : 'Internal',
      ...fields,
      ...stamp(registered),
    }], { timestamps: false });
    audit(registered, 'TEAM_REGISTERED', people[0].name, 'team', team.teamUniqueId);
    return team;
  };

  const active = [];
  for (const [mentorIndex, progress, projectTitle, projectDescription, names] of data.activeTeams) {
    const mentor = mentors[mentorIndex];
    const team = await makeTeam(names, {
      projectTitle, projectDescription, status: 'ACTIVE', mentorId: mentor._id, requestedMentorId: mentor._id,
      mentorApprovedAt: ago(64), coordinatorActivatedAt: ago(62),
    });
    active.push({ team, mentor, progress });
  }
  for (const [status, mentorIndex, projectTitle, names] of data.otherTeams) {
    const mentor = mentors[mentorIndex];
    await makeTeam(names, {
      projectTitle, status, requestedMentorId: mentor._id,
      mentorId: status === 'MENTOR_APPROVED' ? mentor._id : null,
      mentorApprovedAt: status === 'MENTOR_APPROVED' ? ago(2) : null,
      rejectionReason: status === 'REJECTED' ? 'The scope reads like a club website. Add an engineering problem and apply again.' : null,
    });
  }

  for (const [t, { team, mentor, progress }] of active.entries()) {
    const [offsets, states] = PLANS[progress];
    audit(ago(62 - (t % 5)), 'TEAM_COORDINATOR_ACTIVATED', coordinator.name, 'team', team.teamUniqueId);

    for (const [m, [title, description]] of data.milestones.entries()) {
      const milestone = { _id: oid(), title, description, teamId: team._id, setBy: coordinator._id, deadline: deadlineIn(offsets[m]), status: states[m], ...stamp(ago(60)) };
      rows.milestones.push(milestone);
      if (states[m] === 'PENDING') continue;

      // Approved work sometimes needed a second attempt, which gives the version history something to show.
      const revised = states[m] === 'APPROVED' && (t + m) % 4 === 0;
      const attempts = revised ? [false, true] : [states[m] === 'APPROVED' ? true : states[m] === 'REJECTED' ? false : null];
      for (const [v, outcome] of attempts.entries()) {
        const isLate = (t + m) % 6 === 5;
        const dueBased = offsets[m] > 0 ? ago((t % 4) + 1, t) : ago(-offsets[m] + (isLate ? -1 : 3 - v * 2), t);
        const submitted = past(dueBased);
        const storedName = `demo-${team.teamUniqueId}-${m + 1}-v${v + 1}.pdf`;
        const buffer = await samplePdf(title, team);
        await storage.remove(storedName);
        await storage.put(storedName, buffer);
        const submission = {
          _id: oid(), teamId: team._id, milestoneId: milestone._id, title: `${title}${v ? ' (revised)' : ''}`,
          description: v ? 'Updated after the last review.' : description, version: v + 1, isLate,
          files: [{ filename: `${title.split(' ')[0].toLowerCase()}_${team.teamUniqueId}_v${v + 1}.pdf`, storedName, mimetype: 'application/pdf', size: buffer.length }],
          ...stamp(submitted),
        };
        rows.submissions.push(submission);
        audit(submitted, 'SUBMISSION_UPLOADED', team.teamUniqueId, 'submission', submission.title, `v${v + 1}${isLate ? ' (late)' : ''}`);

        if (outcome !== null) {
          const reviewed = past(new Date(submitted.getTime() + DAY));
          const comment = pick(outcome ? data.feedback.approved : data.feedback.changes, t + m);
          rows.feedback.push({ mentorId: mentor._id, teamId: team._id, submissionId: submission._id, milestoneId: milestone._id, approved: outcome, comment, ...stamp(reviewed) });
          audit(reviewed, 'FEEDBACK_POSTED', mentor.name, 'submission', submission.title, `Team ${team.teamUniqueId}: ${outcome ? 'approved' : 'asked for changes'}`);
        }
        if ((t + m) % 3 === 0 || (t === 0 && m === 2)) {
          const [question, answer] = pick(data.threads, t + m);
          rows.comments.push(
            { submissionId: submission._id, authorId: team._id, authorType: 'team', authorName: team.leader.name, body: question, ...stamp(past(new Date(submitted.getTime() + 3600000))) },
            { submissionId: submission._id, authorId: mentor._id, authorType: 'mentor', authorName: mentor.name, body: answer, ...stamp(past(new Date(submitted.getTime() + 7200000))) },
          );
        }
      }
    }

    // Weekly logbook: weeks ago that each progress level has filled in. Teams that are behind went quiet.
    const weeks = { showcase: [1, 2, 3, 4, 5, 6], strong: [0, 1, 2, 3, 4, 5], steady: [t % 2, 1 + (t % 2), 3, 4], changes: [1, 2, 4], behind: [4, 5, 6], new: [0, 1] }[progress];
    [...new Set(weeks)].forEach(n => {
      const start = new Date(weekStart().getTime() - n * 7 * DAY);
      const [workDone, nextPlan] = data.logbook[(6 - n + data.logbook.length) % data.logbook.length];
      const signed = n >= 2;
      const filed = past(new Date(start.getTime() + 4 * DAY));
      rows.logs.push({
        teamId: team._id, weekStart: start, workDone, nextPlan,
        blockers: n === 1 && t % 3 === 0 ? 'Waiting for hardware to arrive.' : '',
        status: signed ? 'SIGNED' : 'SUBMITTED',
        ...(signed && { mentorRemark: pick(data.remarks, t + n), signedBy: mentor._id, signedByName: mentor.name, signedAt: past(new Date(start.getTime() + 6 * DAY)) }),
        ...stamp(filed),
      });
      if (signed && n < 4) audit(new Date(start.getTime() + 6 * DAY), 'LOGBOOK_SIGNED', mentor.name, 'logbook', team.teamUniqueId);
    });

    const taskCount = t === 0 ? data.tasks.length : 3 + (t % 4);
    const names = [team.leader.name, ...team.members.map(x => x.name)];
    for (let i = 0; i < taskCount; i += 1) {
      const status = ['DONE', 'DONE', 'IN_PROGRESS', 'REVIEW', 'TODO', 'TODO', 'IN_PROGRESS', 'TODO'][i % 8];
      rows.tasks.push({
        teamId: team._id, title: pick(data.tasks, i + t), status, order: i, priority: pick(['HIGH', 'MEDIUM', 'LOW', 'MEDIUM'], i + t),
        assignedTo: pick(names, i), createdByName: team.leader.name, dueDate: i % 2 === 0 ? new Date(NOW + (i + 2) * DAY) : null,
      });
    }
  }

  const rubrics = await Rubric.insertMany(data.rubrics.map(r => ({ name: r.name, open: r.open, criteria: r.criteria.map(([name, maxMarks]) => ({ name, maxMarks })) })));
  for (const [t, { team, mentor, progress }] of active.entries()) {
    if (progress === 'new') continue;
    rubrics.forEach((rubric, r) => {
      if (r === 1 && !(progress === 'strong')) return;
      const published = r === 0 || t % 2 === 0;
      rows.evaluations.push({
        rubricId: rubric._id, teamId: team._id, rubricName: rubric.name, criteria: rubric.criteria,
        scores: [team.leader, ...team.members].map((person, s) => ({
          name: person.name, rollNumber: person.rollNumber,
          marks: rubric.criteria.map((c, i) => Math.max(1, c.maxMarks - ((t + s * 2 + i * 3 + r) % (c.maxMarks > 5 ? 4 : 2)))),
        })),
        remarks: published ? 'Well presented. Work on answering design questions in your own words.' : '',
        published, evaluatorId: mentor._id, evaluatorName: mentor.name, ...stamp(ago(r === 0 ? 30 : 3, t)),
      });
      if (published) audit(ago(r === 0 ? 30 : 3, t), 'MARKS_PUBLISHED', mentor.name, 'evaluation', team.teamUniqueId, rubric.name);
    });
  }

  const raw = { timestamps: false };
  await Milestone.insertMany(rows.milestones, raw);
  await Submission.insertMany(rows.submissions, raw);
  await Feedback.insertMany(rows.feedback, raw);
  await Comment.insertMany(rows.comments, raw);
  await LogEntry.insertMany(rows.logs, raw);
  await Evaluation.insertMany(rows.evaluations, raw);
  await Task.insertMany(rows.tasks);

  await Announcement.insertMany(data.announcements.map(([priority, days, title, content]) => ({ priority, title, content, postedBy: coordinator._id, ...stamp(ago(days)) })), raw);
  data.announcements.forEach(([priority, days, title]) => audit(ago(days), 'ANNOUNCEMENT_CREATED', coordinator.name, 'announcement', title, `Priority: ${priority}`));
  await AuditLog.insertMany(rows.audit, raw);

  const note = (recipient, hours, title, body, link, read = false) => ({ recipient: recipient._id, title, body, link, readAt: read ? ago(0) : null, ...stamp(ago(0, hours)) });
  const [first] = active;
  await Notification.insertMany([
    note(first.team, 2, 'Prof. Rajesh Iyer asked for changes', 'Test the prototype with readings you collected yourselves.', '/student/submissions'),
    note(first.team, 20, 'Marks published: Review 1 – Synopsis', '', '/student/marks'),
    note(first.team, 50, 'Logbook week signed', 'Bring the test log to our meeting.', '/student/logbook', true),
    note(first.mentor, 1, 'New team request', 'Air Quality Mapper is awaiting your approval.', '/mentor/approvals'),
    note(first.mentor, 5, 'Logbook entry waiting', 'Smart Greenhouse Monitor sent a weekly entry.', '/mentor/logbook'),
    note(first.mentor, 30, 'Team 2026013 submitted v1', 'Prototype demonstration', '/mentor/reviews', true),
    note(coordinator, 3, 'Mentor awaiting approval', 'Prof. Ishita Banerjee registered as a mentor.', '/coordinator/mentors'),
    note(coordinator, 26, 'Two teams are ready for activation', '', '/coordinator/pending'),
  ], raw);

  const phase = await loadConfig();
  phase.currentPhase = 2;
  await phase.save();

  console.log(`\nSeed complete: ${code} teams, ${mentors.length + data.newMentors.length} mentors, ${rows.submissions.length} submissions, ${rows.logs.length} logbook entries.`);
  console.log(`  Password for every demo account: ${PASSWORD}`);
  console.log('  Coordinator  coordinator@demo.edu    Dr. Priya Sharma');
  console.log('  Mentors      mentor@demo.edu         Prof. Rajesh Iyer');
  console.log('               mentor2@demo.edu        Prof. Anjali Deshmukh');
  console.log('  Teams        2026001                 Aarav Patel (leader)');
  console.log('               2026002                 Ananya Reddy (leader)\n');
}

main()
  .catch(err => { console.error(err.message || err); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
