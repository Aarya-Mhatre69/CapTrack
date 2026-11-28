const Team = require('../models/Team');
const User = require('../models/User');
const { fail } = require('./http');

const cleanMembers = members => members.map(m => ({ ...m, division: m.division.toUpperCase() }));

// A student can belong to only one team that has not been rejected.
async function assertMembersFree(rolls, ownTeamId = null) {
  const wanted = rolls.filter(Boolean);
  if (new Set(wanted).size !== wanted.length) fail(422, 'The same roll number appears more than once in this team');
  const clash = await Team.findOne({
    _id: { $ne: ownTeamId },
    status: { $ne: 'REJECTED' },
    $or: [{ 'leader.rollNumber': { $in: wanted } }, { 'members.rollNumber': { $in: wanted } }],
  }).select('teamUniqueId leader members');
  if (!clash) return;
  const taken = [clash.leader, ...clash.members].map(m => m.rollNumber).find(r => wanted.includes(r));
  fail(409, `Roll number ${taken} is already on team ${clash.teamUniqueId}`);
}

async function assertMentorAvailable(mentorId) {
  const mentor = await User.findOne({ _id: mentorId, role: 'mentor', approved: { $ne: false }, disabled: { $ne: true } });
  if (!mentor) fail(400, 'The selected mentor is not available');
  return mentor;
}

module.exports = { cleanMembers, assertMembersFree, assertMentorAvailable };
