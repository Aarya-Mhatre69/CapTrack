const Team = require('../models/Team');
const { fail } = require('./http');

// Single source of truth for "may this person see this team's records?"
async function loadTeam(auth, teamId) {
  const team = await Team.findById(teamId);
  if (!team) fail(404, 'Team not found');
  const allowed =
    auth.role === 'COORDINATOR' ||
    (auth.role === 'STUDENT' && String(team._id) === String(auth.id) && team.status === 'ACTIVE') ||
    (auth.role === 'MENTOR' && String(team.mentorId) === String(auth.id) && ['ACTIVE', 'MENTOR_APPROVED'].includes(team.status));
  if (!allowed) fail(403, 'You do not have access to this team');
  return team;
}

module.exports = loadTeam;
