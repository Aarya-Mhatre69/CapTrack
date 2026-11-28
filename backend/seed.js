// Demo data for local development. It ERASES the database it points at.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('./src/models/User');
const Team = require('./src/models/Team');
const Milestone = require('./src/models/Milestone');
const Submission = require('./src/models/Submission');
const Feedback = require('./src/models/Feedback');
const Announcement = require('./src/models/Announcement');
const Rubric = require('./src/models/Rubric');
const LogEntry = require('./src/models/LogEntry');
const Task = require('./src/models/Task');
const { endOfDay, weekStart, DAY } = require('./src/utils/dates');

const h = p => bcrypt.hash(p, 10);
const fromNow = days => endOfDay(new Date(Date.now() + days * DAY));

function assertSafeTarget(uri = '') {
  const local = /^mongodb:\/\/([^@/]*@)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|\?|$)/.test(uri);
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed: NODE_ENV is production.');
  if (!local && !process.argv.includes('--wipe-remote-database')) {
    throw new Error('Refusing to seed: MONGODB_URI is not a local database, and seeding deletes every record.\n'
      + 'If this really is a disposable database, run: npm run seed -- --wipe-remote-database');
  }
}

async function main() {
  assertSafeTarget(process.env.MONGODB_URI);
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map(m => m.syncIndexes()));

  const [coordinator, chetana, nupur] = await User.create([
    { name: 'Dr. Smitha Dange', email: 'smitha.dange@capstone.edu', password: await h('password123'), role: 'coordinator' },
    { name: 'Mrs. Chetana', email: 'chetana@capstone.edu', password: await h('password123'), role: 'mentor', department: 'Computer Engineering', expertise: 'IoT, Embedded Systems' },
    { name: 'Mrs. Nupur', email: 'nupur@capstone.edu', password: await h('password123'), role: 'mentor', department: 'Computer Engineering', expertise: 'AI, Data Science' },
  ]);

  const demoTeam = async (code, password, leader, members, mentor, extra) => Team.create({
    teamUniqueId: code,
    teamPassword: await h(password),
    rollNumber: leader.rollNumber,
    leader: { department: 'Computer Engineering', division: 'B', ...leader },
    members: members.map(m => ({ division: 'B', ...m })),
    mentorId: mentor._id,
    requestedMentorId: mentor._id,
    status: 'ACTIVE',
    coordinatorActivatedAt: new Date(Date.now() - 60 * DAY),
    ...extra,
  });

  const team1 = await demoTeam('2026001', 'Pass1234', { name: 'Allen', rollNumber: '1023214', cgpi: 8.5 },
    [{ name: 'Aarya', rollNumber: '1023221', cgpi: 8.1 }, { name: 'Melissa', rollNumber: '1023235', cgpi: 7.9 }], chetana,
    { projectTitle: 'Smart Greenhouse Monitor', projectDescription: 'Sensor network that tracks soil moisture, temperature and light, and controls irrigation.' });
  const team2 = await demoTeam('2026002', 'Pass5678', { name: 'Riya', rollNumber: '1023271', cgpi: 9.0 },
    [{ name: 'Pratiksha', rollNumber: '1023282', cgpi: 8.7 }, { name: 'Sandra', rollNumber: '1023295', cgpi: 7.5 }], nupur,
    { projectTitle: 'Crop Disease Detection', projectDescription: 'Image classifier that flags leaf diseases from phone photos.' });

  const [design1, , review2] = await Milestone.create([
    { title: 'Requirements & System Design', deadline: fromNow(-45), teamId: team1._id, setBy: coordinator._id, status: 'APPROVED' },
    { title: 'Prototype Development', deadline: fromNow(14), teamId: team1._id, setBy: coordinator._id },
    { title: 'Literature Review & Planning', deadline: fromNow(-30), teamId: team2._id, setBy: coordinator._id, status: 'APPROVED' },
    { title: 'Core Algorithm Implementation', deadline: fromNow(21), teamId: team2._id, setBy: coordinator._id },
  ]);

  const [sub1, sub2] = await Submission.create([
    { teamId: team1._id, milestoneId: design1._id, title: 'System Design Document', description: 'Architecture, data flow and component selection.' },
    { teamId: team2._id, milestoneId: review2._id, title: 'Literature Review Report', description: 'Summary of 23 papers with datasets and metrics.' },
  ]);

  await Feedback.create([
    { mentorId: chetana._id, teamId: team1._id, submissionId: sub1._id, milestoneId: design1._id, approved: true, comment: 'The architecture is well thought out and the data flow is clear. Approved for the prototype phase.' },
    { mentorId: nupur._id, teamId: team2._id, submissionId: sub2._id, milestoneId: review2._id, approved: true, comment: 'Good coverage of current approaches. Add more detail on evaluation metrics.' },
  ]);

  const week = n => new Date(weekStart().getTime() - n * 7 * DAY);
  await LogEntry.create([
    { teamId: team1._id, weekStart: week(2), workDone: 'Calibrated the soil moisture sensors and logged a baseline.', nextPlan: 'Connect the relay board.', status: 'SIGNED', mentorRemark: 'Record the calibration table in the report.', signedBy: chetana._id, signedByName: chetana.name, signedAt: week(1) },
    { teamId: team1._id, weekStart: week(1), workDone: 'Wired the relay board and tested pump switching.', nextPlan: 'Publish readings over MQTT.', blockers: 'Waiting for a second ESP32.' },
  ]);

  await Task.create([
    ['Order second ESP32 board', 'DONE', 'Allen'], ['Publish readings over MQTT', 'IN_PROGRESS', 'Aarya'],
    ['Design dashboard wireframes', 'TODO', 'Melissa'], ['Review relay safety checklist', 'REVIEW', 'Allen'],
  ].map(([title, status, assignedTo], order) => ({ teamId: team1._id, title, status, assignedTo, order, createdByName: 'Allen' })));

  await Rubric.create({
    name: 'Review 1 – Synopsis',
    criteria: [
      { name: 'Problem definition', maxMarks: 5 }, { name: 'Literature survey', maxMarks: 5 },
      { name: 'Design & methodology', maxMarks: 10 }, { name: 'Presentation & viva', maxMarks: 5 },
    ],
  });

  await Announcement.create([
    { title: 'Review 1 schedule released', content: 'Review 1 presentations will be held in the second week of December. Each team has 15 minutes plus questions.', postedBy: coordinator._id, priority: 'HIGH' },
    { title: 'Keep your weekly logbook current', content: 'Submit one logbook entry every week. Your mentor signs it, and it prints on your interaction sheet.', postedBy: coordinator._id },
  ]);

  console.log('\nSeed complete. Demo accounts (local development only):');
  console.log('  Coordinator  smitha.dange@capstone.edu / password123');
  console.log('  Mentors      chetana@capstone.edu, nupur@capstone.edu / password123');
  console.log('  Teams        2026001 / Pass1234, 2026002 / Pass5678\n');
}

main()
  .catch(err => { console.error(err.message || err); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
